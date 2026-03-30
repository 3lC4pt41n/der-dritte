import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { getRequiredAccessToken, supabase } from '../lib/supabase';
import { getFeatureFlag } from '../lib/analytics';

export type MediationScope = 'private' | 'shared';

export class MediationHttpStatusError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = status === 402 ? 'MediationNoCreditsError' : 'MediationHttpStatusError';
    this.status = status;
    this.code = code;
  }
}

interface RequestManualEssenceParams {
  roomId: string;
  threadId: string;
  scope: MediationScope;
  language: string;
}

interface MediationRequestPayload {
  room_id: string;
  thread_id: string;
  scope: MediationScope;
  language: string;
  message?: string;
  action?: 'mediate' | 'bootstrap_private' | 'bootstrap_shared' | 'send_shared' | 'generate_essence' | 'confirm_contract' | 'get_contract';
  /** R6 A/B-Test: 'treatment' enables memory, 'control' disables it */
  memory_ab_group?: string;
}

/** Timeout for mediation requests in ms. Prevents indefinite hangs when
 *  the app returns from background with a stale connection. */
const MEDIATION_TIMEOUT_MS = 45_000;

function createTimeout(ms: number, message: string): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(() => reject(new Error(message)), ms);
  });
}

async function postMediationRequest<T>(payload: MediationRequestPayload, fallbackMessage: string): Promise<T> {
  const accessToken = await getRequiredAccessToken();

  // R6: Attach A/B group from PostHog feature flag (fail-open: defaults to undefined → server decides)
  const memoryFlag = getFeatureFlag('r6_memory_enabled');
  if (memoryFlag !== undefined) {
    payload.memory_ab_group = memoryFlag === true ? 'treatment' : 'control';
  }

  // Race the Supabase function call against a timeout to prevent
  // indefinite loading spinners when the network or connection is stale.
  const invokePromise = supabase.functions.invoke<T>('mediate', {
    body: payload,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const timeoutPromise = createTimeout(MEDIATION_TIMEOUT_MS, `${fallbackMessage}: Request timed out after ${MEDIATION_TIMEOUT_MS / 1000}s`);

  const { data, error, response } = await Promise.race([invokePromise, timeoutPromise]);

  if (error) {
    throw await parseMediationError(error, response, fallbackMessage);
  }

  return data as T;
}

async function parseMediationError(error: unknown, response: Response | undefined, fallbackMessage: string): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    const httpResponse = (error.context as Response | undefined) ?? response;
    const errorBody = httpResponse ? await httpResponse.text().catch(() => '') : '';
    let bodyCode: string | undefined;
    let bodyMessage = '';

    if (errorBody) {
      try {
        const parsed = JSON.parse(errorBody) as { error?: unknown; code?: unknown };
        if (typeof parsed.error === 'string') {
          bodyMessage = parsed.error;
        }
        if (typeof parsed.code === 'string') {
          bodyCode = parsed.code;
        }
      } catch {
        bodyMessage = '';
      }
    }

    if (httpResponse?.status === 402) {
      return new MediationHttpStatusError(bodyMessage || fallbackMessage, 402, bodyCode ?? 'no_tokens');
    }

    const suffix = errorBody ? `: ${errorBody.slice(0, 200)}` : '';
    const statusSuffix = httpResponse ? ` (HTTP ${httpResponse.status})` : '';
    return new Error(`${fallbackMessage}${statusSuffix}${suffix}`);
  }

  if (error instanceof FunctionsRelayError || error instanceof FunctionsFetchError) {
    return new Error(`${fallbackMessage}: ${error.message}`);
  }

  if (error instanceof Error) {
    return new Error(`${fallbackMessage}: ${error.message}`);
  }

  return new Error(fallbackMessage);
}

export async function invokeMediationRequest(payload: {
  roomId: string;
  threadId: string;
  message: string;
  scope: MediationScope;
  language: string;
}): Promise<unknown> {
  return postMediationRequest(
    {
      room_id: payload.roomId,
      thread_id: payload.threadId,
      message: payload.message,
      scope: payload.scope,
      language: payload.language,
      action: 'mediate',
    },
    'Mediation API failed',
  );
}

export async function bootstrapPrivateGreetingRequest(payload: { roomId: string; threadId: string; language: string }): Promise<void> {
  await postMediationRequest(
    {
      room_id: payload.roomId,
      thread_id: payload.threadId,
      message: '',
      scope: 'private',
      action: 'bootstrap_private',
      language: payload.language,
    },
    'Private bootstrap failed',
  );
}

export async function bootstrapSharedGreetingRequest(payload: { roomId: string; threadId: string; language: string }): Promise<void> {
  await postMediationRequest(
    {
      room_id: payload.roomId,
      thread_id: payload.threadId,
      message: '',
      scope: 'shared',
      action: 'bootstrap_shared',
      language: payload.language,
    },
    'Shared bootstrap failed',
  );
}

// ---- Shared Room v2: Per-Message Gate ----

export interface SendSharedResponse {
  message_id: string;
  visibility: 'direct' | 'mediated';
  gate_result: string;
  shared_mode?: 'sync' | 'async';
  mediator_reframe?: boolean;
  reframe_error?: boolean;
}

export async function sendSharedMessage(payload: {
  roomId: string;
  threadId: string;
  message: string;
  language: string;
}): Promise<SendSharedResponse> {
  return postMediationRequest<SendSharedResponse>(
    {
      room_id: payload.roomId,
      thread_id: payload.threadId,
      message: payload.message,
      scope: 'shared',
      action: 'send_shared',
      language: payload.language,
    },
    'Send shared message failed',
  );
}

export async function requestManualEssence({ roomId, threadId, scope, language }: RequestManualEssenceParams): Promise<void> {
  await postMediationRequest(
    {
      room_id: roomId,
      thread_id: threadId,
      message: '',
      scope,
      action: 'generate_essence',
      language,
    },
    'Manual essence request failed',
  );
}

// ---- DR S4: Process Contract API ----

export interface ProcessContractResponse {
  contract: {
    id?: string;
    rules: string[];
    confirmed_a: boolean;
    confirmed_b: boolean;
  } | null;
  confirmed?: boolean;
  both_confirmed?: boolean;
  my_role?: 'participant_a' | 'participant_b';
}

export async function getProcessContract(params: { roomId: string; threadId: string; language: string }): Promise<ProcessContractResponse> {
  return postMediationRequest<ProcessContractResponse>(
    {
      room_id: params.roomId,
      thread_id: params.threadId,
      message: '',
      scope: 'shared',
      action: 'get_contract',
      language: params.language,
    },
    'Get process contract failed',
  );
}

export async function confirmProcessContract(params: {
  roomId: string;
  threadId: string;
  language: string;
}): Promise<ProcessContractResponse> {
  return postMediationRequest<ProcessContractResponse>(
    {
      room_id: params.roomId,
      thread_id: params.threadId,
      message: '',
      scope: 'shared',
      action: 'confirm_contract',
      language: params.language,
    },
    'Confirm process contract failed',
  );
}

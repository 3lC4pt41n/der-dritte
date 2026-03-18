import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { getRequiredAccessToken, supabase } from '../lib/supabase';

export type MediationScope = 'private' | 'shared';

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
  action?: 'mediate' | 'bootstrap_private' | 'generate_essence';
}

async function postMediationRequest<T>(payload: MediationRequestPayload, fallbackMessage: string): Promise<T> {
  const accessToken = await getRequiredAccessToken();
  const { data, error, response } = await supabase.functions.invoke<T>('mediate', {
    body: payload,
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) {
    throw await parseMediationError(error, response, fallbackMessage);
  }

  return data as T;
}

async function parseMediationError(error: unknown, response: Response | undefined, fallbackMessage: string): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    const httpResponse = (error.context as Response | undefined) ?? response;
    const errorBody = httpResponse ? await httpResponse.text().catch(() => '') : '';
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

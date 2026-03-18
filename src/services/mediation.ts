import { functionsBaseUrl, getAuthenticatedFunctionHeaders } from '../lib/supabase';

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

async function postMediationRequest(payload: MediationRequestPayload): Promise<Response> {
  const headers = await getAuthenticatedFunctionHeaders();

  return fetch(`${functionsBaseUrl}/mediate`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

async function parseMediationError(response: Response, fallbackMessage: string): Promise<Error> {
  const errorBody = await response.text().catch(() => '');
  const suffix = errorBody ? `: ${errorBody.slice(0, 200)}` : '';
  return new Error(`${fallbackMessage} (HTTP ${response.status})${suffix}`);
}

export async function invokeMediationRequest(payload: {
  roomId: string;
  threadId: string;
  message: string;
  scope: MediationScope;
  language: string;
}): Promise<unknown> {
  const response = await postMediationRequest({
    room_id: payload.roomId,
    thread_id: payload.threadId,
    message: payload.message,
    scope: payload.scope,
    language: payload.language,
    action: 'mediate',
  });

  if (!response.ok) {
    throw await parseMediationError(response, 'Mediation API failed');
  }

  return response.json();
}

export async function bootstrapPrivateGreetingRequest(payload: { roomId: string; threadId: string; language: string }): Promise<void> {
  const response = await postMediationRequest({
    room_id: payload.roomId,
    thread_id: payload.threadId,
    message: '',
    scope: 'private',
    action: 'bootstrap_private',
    language: payload.language,
  });

  if (!response.ok) {
    throw await parseMediationError(response, 'Private bootstrap failed');
  }

  await response.json().catch(() => ({}));
}

export async function requestManualEssence({ roomId, threadId, scope, language }: RequestManualEssenceParams): Promise<void> {
  const response = await postMediationRequest({
    room_id: roomId,
    thread_id: threadId,
    message: '',
    scope,
    action: 'generate_essence',
    language,
  });

  if (!response.ok) {
    throw await parseMediationError(response, 'Manual essence request failed');
  }
}

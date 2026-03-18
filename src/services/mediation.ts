import { supabase } from '../lib/supabase';

export type MediationScope = 'private' | 'shared';

interface RequestManualEssenceParams {
  roomId: string;
  threadId: string;
  scope: MediationScope;
  language: string;
}

export async function requestManualEssence({ roomId, threadId, scope, language }: RequestManualEssenceParams): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/mediate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify({
      room_id: roomId,
      thread_id: threadId,
      message: '',
      scope,
      action: 'generate_essence',
      language,
    }),
  });

  if (!response.ok) {
    throw new Error(`Manual essence request failed (HTTP ${response.status})`);
  }
}

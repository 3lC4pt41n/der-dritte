// ============================================================
// DER DRITTE – Message Database Queries
// ============================================================

import { supabase } from '../supabase';
import type { Message, SenderType } from '../../types';

// ---- Nachrichten eines Threads laden ----

export async function getMessages(threadId: string, limit = 50, before?: string): Promise<Message[]> {
  let query = supabase.from('messages').select('*').eq('thread_id', threadId).order('created_at', { ascending: true }).limit(limit);

  if (before) {
    query = query.lt('created_at', before);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// ---- Nachricht senden ----

export async function sendMessage(
  threadId: string,
  content: string,
  senderType: SenderType = 'user',
  senderUserId?: string,
): Promise<Message> {
  const payload: Record<string, unknown> = {
    thread_id: threadId,
    content,
    sender_type: senderType,
  };

  if (senderUserId) {
    payload.sender_user_id = senderUserId;
  }

  const { data, error } = await supabase.from('messages').insert(payload).select().single();

  if (error) throw error;
  return data;
}

// ---- Mediator-Nachricht speichern (via Service-Key auf dem Server) ----
// Im Client wird das ueber die API-Route gemacht

export async function saveMediatorMessage(threadId: string, content: string, metadata?: Record<string, unknown>): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      thread_id: threadId,
      content,
      sender_type: 'mediator' as SenderType,
      metadata: metadata || {},
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ---- Realtime Subscription fuer neue Nachrichten ----

export function subscribeToMessages(
  threadId: string,
  onMessage: (message: Message) => void,
  onSubscribed?: () => void,
) {
  const channel = supabase
    .channel(`messages:${threadId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `thread_id=eq.${threadId}`,
      },
      (payload) => {
        onMessage(payload.new as Message);
      },
    )
    .subscribe((status) => {
      // Once the subscription is confirmed active, notify the caller so it can
      // re-fetch messages to close any gap between the initial load and the
      // moment the realtime channel became live.
      if (status === 'SUBSCRIBED' && onSubscribed) {
        onSubscribed();
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

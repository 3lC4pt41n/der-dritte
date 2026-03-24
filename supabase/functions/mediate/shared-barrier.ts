// ============================================================
// DER DRITTE – Shared Bridge Barrier Gate
// ============================================================
// In shared bridge mode, the mediator MUST wait until both
// participants have responded since the last substantive
// mediator message before generating a new response.
//
// This prevents race conditions where the LLM sees only one
// side's input and hallucinates the other side's position.
// ============================================================

import type { EdgeSupabaseClient } from './types.ts';

export interface BarrierCheckResult {
  /** true → send ACK only, do NOT call the LLM */
  shouldWait: boolean;
  /** How many distinct users have spoken since the last mediator turn */
  distinctSenderCount: number;
  /** The user_id of the participant who hasn't responded yet (for logging) */
  waitingForUserId?: string;
}

/**
 * Checks whether both participants have sent at least one message
 * since the last substantive (non-ACK) mediator message in the
 * shared thread.
 *
 * Core rule: In shared bridge, the mediator never responds
 * substantively to just one side.
 */
export async function checkSharedBarrier(adminClient: EdgeSupabaseClient, threadId: string, roomId: string): Promise<BarrierCheckResult> {
  // 1. Find the last "real" mediator message (skip barrier_ack messages).
  //    We filter by sender_type = 'mediator' and exclude phase = 'barrier_ack'.
  const { data: lastMediatorRows } = await adminClient
    .from('messages')
    .select('created_at, metadata')
    .eq('thread_id', threadId)
    .eq('sender_type', 'mediator')
    .order('created_at', { ascending: false })
    .limit(5);

  // Find the first mediator message that is NOT a barrier_ack
  const lastSubstantiveMediator = (lastMediatorRows ?? []).find(
    (row) => (row.metadata as Record<string, unknown>)?.phase !== 'barrier_ack',
  );

  const cutoff = lastSubstantiveMediator?.created_at ?? '1970-01-01T00:00:00Z';

  // 2. Get all user messages since that cutoff
  const { data: userMessages } = await adminClient
    .from('messages')
    .select('sender_user_id')
    .eq('thread_id', threadId)
    .eq('sender_type', 'user')
    .gt('created_at', cutoff);

  const distinctSenders = new Set((userMessages ?? []).map((m) => m.sender_user_id as string).filter(Boolean));

  // 3. Get both participant user_ids for the room
  const { data: participants } = await adminClient.from('room_participants').select('user_id').eq('room_id', roomId);

  const participantIds = (participants ?? []).map((p) => p.user_id as string);
  const missingParticipant = participantIds.find((id) => !distinctSenders.has(id));

  return {
    shouldWait: distinctSenders.size < 2,
    distinctSenderCount: distinctSenders.size,
    waitingForUserId: missingParticipant,
  };
}

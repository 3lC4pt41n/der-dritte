// ============================================================
// DR S2: Mediator Turn Lock — Atomic Claim for Shared Room
// ============================================================
// Ensures only ONE mediator LLM call per barrier cycle (turn_epoch).
// When two /mediate requests arrive near-simultaneously after both
// participants have spoken, only the first INSERT succeeds. The second
// gets a unique constraint violation (23505) and returns 202.
// ============================================================

import type { EdgeSupabaseClient } from './types.ts';

export interface TurnClaimResult {
  /** Whether this request won the claim and should proceed with the LLM call. */
  claimed: boolean;
  /** The turn record ID (only set when claimed = true). */
  turnId?: string;
  /** The turn_epoch that was claimed or attempted. */
  turnEpoch: number;
}

/**
 * DR S2: Get the next turn_epoch for a thread.
 * Looks at the highest existing committed or pending turn and increments.
 */
async function getNextTurnEpoch(adminClient: EdgeSupabaseClient, threadId: string): Promise<number> {
  const { data } = await adminClient
    .from('mediator_turns')
    .select('turn_epoch')
    .eq('thread_id', threadId)
    .in('status', ['pending', 'committed'])
    .order('turn_epoch', { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data?.turn_epoch ?? 0) + 1;
}

/**
 * DR S2: Attempt to claim the next mediator turn for a thread.
 *
 * Returns { claimed: true } if this request won the lock and should
 * proceed to call the LLM. Returns { claimed: false } if another
 * request already claimed this turn.
 */
export async function claimMediatorTurn(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  threadId: string,
): Promise<TurnClaimResult> {
  const turnEpoch = await getNextTurnEpoch(adminClient, threadId);

  const { data: claim, error: claimError } = await adminClient
    .from('mediator_turns')
    .insert({
      room_id: roomId,
      thread_id: threadId,
      turn_epoch: turnEpoch,
      status: 'pending',
    })
    .select('id')
    .single();

  if (claimError) {
    // 23505 = unique_violation — another request already claimed this turn
    if (claimError.code === '23505') {
      // eslint-disable-next-line no-console
      console.info(`DR S2: Turn epoch ${turnEpoch} already claimed for thread ${threadId}. Returning 202.`);
      return { claimed: false, turnEpoch };
    }

    // Unexpected DB error — log and fail-safe (don't proceed with LLM call)
    console.error('DR S2: Unexpected error claiming mediator turn:', claimError);
    return { claimed: false, turnEpoch };
  }

  // eslint-disable-next-line no-console
  console.info(`DR S2: Claimed turn epoch ${turnEpoch} for thread ${threadId} (id=${claim.id})`);
  return { claimed: true, turnId: claim.id, turnEpoch };
}

/**
 * DR S2: Mark a claimed turn as committed (LLM call succeeded).
 */
export async function commitMediatorTurn(adminClient: EdgeSupabaseClient, turnId: string): Promise<void> {
  const { error } = await adminClient
    .from('mediator_turns')
    .update({ status: 'committed', committed_at: new Date().toISOString() })
    .eq('id', turnId);

  if (error) {
    console.error('DR S2: Failed to commit mediator turn:', error);
  }
}

/**
 * DR S2: Mark a claimed turn as failed (LLM call errored).
 * This frees the turn_epoch for a retry on the next request.
 * We delete the row instead of updating to 'failed' so the unique
 * constraint allows a fresh claim attempt.
 */
export async function failMediatorTurn(adminClient: EdgeSupabaseClient, turnId: string): Promise<void> {
  const { error } = await adminClient
    .from('mediator_turns')
    .delete()
    .eq('id', turnId);

  if (error) {
    console.error('DR S2: Failed to mark mediator turn as failed:', error);
  }
}

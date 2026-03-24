// ============================================================
// DER DRITTE – R6: Memory Loader
// ============================================================
// Loads cross-session memory for the current user + dyad.
// Called AFTER safety check, BEFORE context builder.
// Fail-Open: returns null on any error → mediation continues
// without memory, exactly as before R6.
// ============================================================

import type { EdgeSupabaseClient, MemoryContext, SupportedLanguage, UserMemoryRow, DyadMemoryRow } from './types.ts';

/** Maximum user memories to load (most recent, non-safety) */
const MAX_USER_MEMORIES = 5;

/** Maximum dyad memories to load (most recent) */
const MAX_DYAD_MEMORIES = 3;

/**
 * Loads session memory for the current user in the context of a room.
 *
 * Memory is loaded via service_role (adminClient) so that
 * 'mediator_only' dyad memories (asymmetry cases) are included
 * in the LLM context even though clients cannot read them.
 *
 * @returns MemoryContext if memory exists, null otherwise (or on error)
 */
export async function loadSessionMemory(
  adminClient: EdgeSupabaseClient,
  userId: string,
  roomId: string,
  _language: SupportedLanguage,
): Promise<MemoryContext | null> {
  try {
    // 1. Check consent
    const { data: profile } = await adminClient
      .from('profiles')
      .select('memory_consent, safety_memory_objection')
      .eq('id', userId)
      .maybeSingle();

    // No consent → no memory (except possibly safety profile)
    const hasConsent = profile?.memory_consent === true;
    const hasSafetyObjection = profile?.safety_memory_objection === true;

    if (!hasConsent && hasSafetyObjection) {
      // No consent AND safety objection → nothing to load
      return null;
    }

    // 2. Load user memories (only if consent)
    let userMemories: UserMemoryRow[] = [];
    if (hasConsent) {
      const { data, error } = await adminClient
        .from('user_memory')
        .select('*')
        .eq('user_id', userId)
        .in('kind', ['conflict_pattern', 'emotional_signature', 'growth_moment', 'communication_style'])
        .order('updated_at', { ascending: false })
        .limit(MAX_USER_MEMORIES);

      if (error) {
        console.error('R6: Failed to load user memories:', error);
      } else {
        userMemories = (data ?? []) as UserMemoryRow[];
      }
    }

    // 3. Load safety profile (unless objection filed)
    let safetyProfile: UserMemoryRow | null = null;
    if (!hasSafetyObjection) {
      const { data, error } = await adminClient
        .from('user_memory')
        .select('*')
        .eq('user_id', userId)
        .eq('kind', 'safety_profile')
        .maybeSingle();

      if (error) {
        console.error('R6: Failed to load safety profile:', error);
      } else {
        safetyProfile = data as UserMemoryRow | null;
      }
    }

    // 4. Load dyad memories (only if consent)
    let dyadMemories: DyadMemoryRow[] = [];
    if (hasConsent) {
      // Find the other participant in this room
      const { data: participants } = await adminClient
        .from('room_participants')
        .select('user_id')
        .eq('room_id', roomId)
        .neq('user_id', userId)
        .limit(1);

      const otherUserId = participants?.[0]?.user_id as string | undefined;

      if (otherUserId) {
        // Normalize pair ordering (user_a_id < user_b_id)
        const [a, b] = [userId, otherUserId].sort();

        // Via adminClient (service_role) → includes 'mediator_only' entries
        const { data, error } = await adminClient
          .from('dyad_memory')
          .select('*')
          .eq('user_a_id', a)
          .eq('user_b_id', b)
          .order('updated_at', { ascending: false })
          .limit(MAX_DYAD_MEMORIES);

        if (error) {
          console.error('R6: Failed to load dyad memories:', error);
        } else {
          dyadMemories = (data ?? []) as DyadMemoryRow[];
        }
      }
    }

    // 5. Return null if nothing was loaded
    if (userMemories.length === 0 && dyadMemories.length === 0 && !safetyProfile) {
      return null;
    }

    return {
      userMemories,
      dyadMemories,
      safetyProfile,
      // formatted is populated by prompts/memory.ts → buildMemoryOverlay()
      // We leave it empty here; the caller composes the final string.
      formatted: '',
    };
  } catch (err) {
    // Fail-Open: log and return null → mediation continues without memory
    console.error('R6: Memory loading failed (fail-open):', err);
    return null;
  }
}

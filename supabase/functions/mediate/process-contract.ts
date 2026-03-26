// ============================================================
// DR S4: Process Contract — Shared Room Agreement
// ============================================================
// Generates and manages the process contract that both participants
// must confirm before shared mediation can begin.
//
// The contract contains frame- and mode-dependent rules. Both
// participants must confirm before the mediator opens the shared room.
// ============================================================

import type { EdgeSupabaseClient, TransitionMode, ConflictFrame, RelationshipType, SupportedLanguage } from './types.ts';

export interface ProcessRule {
  key: string;
  text_de: string;
  text_en: string;
}

export interface ProcessContract {
  id: string;
  room_id: string;
  rules: ProcessRule[];
  confirmed_a: boolean;
  confirmed_b: boolean;
  confirmed_a_at: string | null;
  confirmed_b_at: string | null;
}

// ---- Rule Generation ----

export function generateProcessRules(
  transitionMode: TransitionMode | null,
  conflictFrame: ConflictFrame | null,
  relationshipType: RelationshipType | null,
): ProcessRule[] {
  const rules: ProcessRule[] = [
    // Always present: voluntariness
    {
      key: 'voluntary',
      text_de: 'Dieses Gespräch ist freiwillig. Jede:r kann jederzeit pausieren oder aufhören.',
      text_en: 'This conversation is voluntary. Anyone can pause or stop at any time.',
    },
    // Always present: no direct quotes from private rooms
    {
      key: 'no_quotes',
      text_de: 'Der Mediator zitiert nie wörtlich, was im privaten Raum gesagt wurde.',
      text_en: 'The mediator never directly quotes what was said in the private room.',
    },
    // Always present: respect
    {
      key: 'respect',
      text_de: 'Wir sprechen respektvoll miteinander — auch wenn es schwierig wird.',
      text_en: 'We speak to each other respectfully — even when it gets difficult.',
    },
  ];

  // Mode-specific rules
  if (transitionMode === 'ASYNC_SHARED') {
    rules.push({
      key: 'async',
      text_de: 'Wir schreiben abwechselnd. Nimm dir Zeit — es gibt keinen Zeitdruck.',
      text_en: 'We take turns writing. Take your time — there is no time pressure.',
    });
  } else if (transitionMode === 'LIVE_SHARED') {
    rules.push({
      key: 'live_turns',
      text_de: 'Wir lassen einander ausreden. Der Mediator moderiert die Reihenfolge.',
      text_en: 'We let each other finish. The mediator manages the order.',
    });
  }

  // Frame-specific rules
  if (conflictFrame === 'B') {
    // Frame B: power asymmetry / structural abuse indicators
    rules.push({
      key: 'safety',
      text_de: 'Wenn sich jemand nicht sicher fühlt, kann das Gespräch sofort unterbrochen werden. Kein Erklären nötig.',
      text_en: 'If anyone feels unsafe, the conversation can be stopped immediately. No explanation needed.',
    });
  } else if (conflictFrame === 'C') {
    // Frame C: deep systemic conflict
    rules.push({
      key: 'one_topic',
      text_de: 'Wir besprechen ein Thema nach dem anderen. Nicht alles auf einmal.',
      text_en: 'We discuss one topic at a time. Not everything at once.',
    });
  }

  // Relationship-specific nuance
  if (relationshipType === 'partner') {
    rules.push({
      key: 'no_winning',
      text_de: 'Es geht nicht darum, Recht zu haben — sondern darum, einander zu verstehen.',
      text_en: "It's not about being right — it's about understanding each other.",
    });
  } else if (relationshipType === 'work') {
    rules.push({
      key: 'professional',
      text_de: 'Wir trennen sachliche Themen von persönlichen Verletzungen, soweit möglich.',
      text_en: 'We separate factual topics from personal hurt, as much as possible.',
    });
  } else if (relationshipType === 'family') {
    rules.push({
      key: 'no_history_weapons',
      text_de: 'Vergangene Fehler werden nicht als Waffe benutzt.',
      text_en: 'Past mistakes are not used as weapons.',
    });
  }

  return rules;
}

// ---- DB Operations ----

/**
 * DR S4: Create a process contract for a room. Called when the shared room
 * is activated (transition from private to shared phase).
 * Upserts: if a contract already exists for the room, it replaces it.
 */
export async function createProcessContract(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  transitionMode: TransitionMode | null,
  conflictFrame: ConflictFrame | null,
  relationshipType: RelationshipType | null,
): Promise<ProcessContract | null> {
  const rules = generateProcessRules(transitionMode, conflictFrame, relationshipType);

  const { data, error } = await adminClient
    .from('process_contracts')
    .upsert(
      {
        room_id: roomId,
        rules,
        confirmed_a: false,
        confirmed_b: false,
        confirmed_a_at: null,
        confirmed_b_at: null,
        transition_mode: transitionMode,
        conflict_frame: conflictFrame,
        relationship_type: relationshipType,
      },
      { onConflict: 'room_id' },
    )
    .select()
    .single();

  if (error) {
    console.error('DR S4: Failed to create process contract:', error);
    return null;
  }

  return data as ProcessContract;
}

/**
 * DR S4: Confirm the process contract for a participant.
 * Returns the updated contract, or null on error.
 */
export async function confirmProcessContract(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  participantRole: 'participant_a' | 'participant_b',
): Promise<ProcessContract | null> {
  const confirmField = participantRole === 'participant_a' ? 'confirmed_a' : 'confirmed_b';
  const confirmAtField = participantRole === 'participant_a' ? 'confirmed_a_at' : 'confirmed_b_at';

  const { data, error } = await adminClient
    .from('process_contracts')
    .update({
      [confirmField]: true,
      [confirmAtField]: new Date().toISOString(),
    })
    .eq('room_id', roomId)
    .select()
    .single();

  if (error) {
    console.error(`DR S4: Failed to confirm process contract for ${participantRole}:`, error);
    return null;
  }

  return data as ProcessContract;
}

/**
 * DR S4: Check whether both participants have confirmed the contract.
 * Returns true if the shared room can proceed.
 */
export async function isContractFullyConfirmed(
  adminClient: EdgeSupabaseClient,
  roomId: string,
): Promise<boolean> {
  const { data, error } = await adminClient
    .from('process_contracts')
    .select('confirmed_a, confirmed_b')
    .eq('room_id', roomId)
    .maybeSingle();

  if (error || !data) return false;

  return data.confirmed_a === true && data.confirmed_b === true;
}

/**
 * DR S4: Get the process contract for a room (if it exists).
 */
export async function getProcessContract(
  adminClient: EdgeSupabaseClient,
  roomId: string,
): Promise<ProcessContract | null> {
  const { data, error } = await adminClient
    .from('process_contracts')
    .select('*')
    .eq('room_id', roomId)
    .maybeSingle();

  if (error || !data) return null;
  return data as ProcessContract;
}

/**
 * DR S4: Get localized rules text for a language.
 */
export function getLocalizedRules(rules: ProcessRule[], language: SupportedLanguage): string[] {
  return rules.map((r) => (language === 'de' ? r.text_de : r.text_en));
}

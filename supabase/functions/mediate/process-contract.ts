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
  text_el?: string;
  text_sq?: string;
  text_ro?: string;
  text_bg?: string;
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
      text_el: 'Αυτή η συζήτηση είναι εθελοντική. Ο καθένας και η καθεμία μπορεί να κάνει παύση ή να σταματήσει οποιαδήποτε στιγμή.',
      text_sq: 'Kjo bisedë është vullnetare. Secili dhe secila mund të bëjë pauzë ose të ndalojë në çdo moment.',
      text_ro: 'Această conversație este voluntară. Oricine poate pune pauză sau se poate opri în orice moment.',
      text_bg: 'Този разговор е доброволен. Всеки може да направи пауза или да спре по всяко време.',
    },
    // Always present: no direct quotes from private rooms
    {
      key: 'no_quotes',
      text_de: 'Der Mediator zitiert nie wörtlich, was im privaten Raum gesagt wurde.',
      text_en: 'The mediator never directly quotes what was said in the private room.',
      text_el: 'Ο διαμεσολαβητής δεν παραθέτει ποτέ αυτούσιο αυτό που ειπώθηκε στον ιδιωτικό χώρο.',
      text_sq: 'Ndërmjetësi nuk citon kurrë fjalë për fjalë atë që është thënë në hapësirën private.',
      text_ro: 'Mediatorul nu citează niciodată literal ceea ce s-a spus în spațiul privat.',
      text_bg: 'Посредникът никога не цитира буквално казаното в личното пространство.',
    },
    // Always present: respect
    {
      key: 'respect',
      text_de: 'Wir sprechen respektvoll miteinander — auch wenn es schwierig wird.',
      text_en: 'We speak to each other respectfully — even when it gets difficult.',
      text_el: 'Μιλάμε με σεβασμό ο ένας στον άλλον - ακόμη κι όταν γίνεται δύσκολο.',
      text_sq: 'Flasim me respekt me njëri-tjetrin - edhe kur bëhet e vështirë.',
      text_ro: 'Vorbim unul cu celălalt cu respect - chiar și când devine dificil.',
      text_bg: 'Говорим си с уважение - дори когато стане трудно.',
    },
  ];

  // Mode-specific rules
  if (transitionMode === 'ASYNC_SHARED') {
    rules.push({
      key: 'async',
      text_de: 'Wir schreiben abwechselnd. Nimm dir Zeit — es gibt keinen Zeitdruck.',
      text_en: 'We take turns writing. Take your time — there is no time pressure.',
      text_el: 'Γράφουμε εναλλάξ. Πάρε τον χρόνο σου - δεν υπάρχει πίεση χρόνου.',
      text_sq: 'Shkruajmë me radhë. Merr kohën tënde - nuk ka presion kohe.',
      text_ro: 'Scriem pe rând. Ia-ți timpul necesar - nu există presiune de timp.',
      text_bg: 'Пишем на редуване. Отдели си време - няма натиск за бързина.',
    });
  } else if (transitionMode === 'LIVE_SHARED') {
    rules.push({
      key: 'live_turns',
      text_de: 'Wir lassen einander ausreden. Der Mediator moderiert die Reihenfolge.',
      text_en: 'We let each other finish. The mediator manages the order.',
      text_el: 'Αφήνουμε ο ένας τον άλλον να ολοκληρώσει. Ο διαμεσολαβητής συντονίζει τη σειρά.',
      text_sq: 'E lëmë njëri-tjetrin të mbarojë. Ndërmjetësi menaxhon radhën.',
      text_ro: 'Ne lăsăm unul pe celălalt să termine. Mediatorul gestionează ordinea.',
      text_bg: 'Оставяме другия да довърши. Посредникът управлява реда.',
    });
  }

  // Frame-specific rules
  if (conflictFrame === 'B') {
    // Frame B: power asymmetry / structural abuse indicators
    rules.push({
      key: 'safety',
      text_de: 'Wenn sich jemand nicht sicher fühlt, kann das Gespräch sofort unterbrochen werden. Kein Erklären nötig.',
      text_en: 'If anyone feels unsafe, the conversation can be stopped immediately. No explanation needed.',
      text_el: 'Αν κάποιος δεν νιώθει ασφαλής, η συζήτηση μπορεί να διακοπεί αμέσως. Δεν χρειάζεται εξήγηση.',
      text_sq: 'Nëse dikush nuk ndihet i sigurt, biseda mund të ndërpritet menjëherë. Nuk nevojitet shpjegim.',
      text_ro: 'Dacă cineva nu se simte în siguranță, conversația poate fi oprită imediat. Nu este nevoie de explicații.',
      text_bg: 'Ако някой не се чувства в безопасност, разговорът може да бъде прекъснат веднага. Не е нужно обяснение.',
    });
  } else if (conflictFrame === 'C') {
    // Frame C: deep systemic conflict
    rules.push({
      key: 'one_topic',
      text_de: 'Wir besprechen ein Thema nach dem anderen. Nicht alles auf einmal.',
      text_en: 'We discuss one topic at a time. Not everything at once.',
      text_el: 'Συζητάμε ένα θέμα τη φορά. Όχι τα πάντα μαζί.',
      text_sq: 'Diskutojmë një temë pas tjetrës. Jo gjithçka njëherësh.',
      text_ro: 'Discutăm câte un subiect pe rând. Nu totul deodată.',
      text_bg: 'Обсъждаме по една тема наведнъж. Не всичко едновременно.',
    });
  }

  // Relationship-specific nuance
  if (relationshipType === 'cofounder') {
    rules.push(
      {
        key: 'no_contract_here',
        text_de: 'Hier wird kein Vertrag geschlossen. Alles im Chat ist nur Klaerung, Entwurf oder Prozessvorschlag.',
        text_en: 'No contract is formed here. Everything in this chat is only clarification, draft, or process proposal.',
      },
      {
        key: 'business_terms_safe_frame',
        text_de:
          'Bei Equity, Funding, Vertrag, IP, Marke oder Ausstieg klaeren wir nur Fragen und den naechsten professionellen Rahmen. Keine Rechts-, Steuer- oder Finanzberatung.',
        text_en:
          'For equity, funding, contracts, IP, brand, or founder exit, we only clarify questions and the next professional frame. No legal, tax, or financial advice.',
      },
    );
  } else if (relationshipType === 'partner') {
    rules.push({
      key: 'no_winning',
      text_de: 'Es geht nicht darum, Recht zu haben — sondern darum, einander zu verstehen.',
      text_en: "It's not about being right — it's about understanding each other.",
      text_el: 'Δεν έχει να κάνει με το ποιος έχει δίκιο - αλλά με το να καταλάβουμε ο ένας τον άλλον.',
      text_sq: 'Nuk bëhet fjalë për të pasur të drejtë - por për ta kuptuar njëri-tjetrin.',
      text_ro: 'Nu este vorba despre a avea dreptate - ci despre a vă înțelege unul pe celălalt.',
      text_bg: 'Не става дума за това кой е прав - а за това да се разберете един друг.',
    });
  } else if (relationshipType === 'work') {
    rules.push({
      key: 'professional',
      text_de: 'Wir trennen sachliche Themen von persönlichen Verletzungen, soweit möglich.',
      text_en: 'We separate factual topics from personal hurt, as much as possible.',
      text_el: 'Ξεχωρίζουμε τα πραγματικά ζητήματα από τις προσωπικές πληγές, όσο είναι δυνατό.',
      text_sq: 'Ndajmë temat faktike nga lëndimet personale, sa të jetë e mundur.',
      text_ro: 'Separăm subiectele concrete de rănile personale, pe cât posibil.',
      text_bg: 'Разделяме фактите от личните наранявания, доколкото е възможно.',
    });
  } else if (relationshipType === 'family') {
    rules.push({
      key: 'no_history_weapons',
      text_de: 'Vergangene Fehler werden nicht als Waffe benutzt.',
      text_en: 'Past mistakes are not used as weapons.',
      text_el: 'Τα λάθη του παρελθόντος δεν χρησιμοποιούνται ως όπλα.',
      text_sq: 'Gabimet e së kaluarës nuk përdoren si armë.',
      text_ro: 'Greșelile din trecut nu sunt folosite ca arme.',
      text_bg: 'Минали грешки не се използват като оръжия.',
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

interface RoomContractContextRow {
  intensity_assessment?: {
    conflict_classification?: {
      frame?: string | null;
    } | null;
  } | null;
  relationship_type?: string | null;
  transition_mode?: string | null;
}

/**
 * DR S4: Ensure a room has a process contract before the UI tries to render
 * or confirm it. This is required because the modal can open before the first
 * shared mediation turn runs, so the late gate in index.ts would be too late.
 */
export async function ensureProcessContractExists(adminClient: EdgeSupabaseClient, roomId: string): Promise<ProcessContract | null> {
  const existing = await getProcessContract(adminClient, roomId);
  if (existing) {
    return existing;
  }

  const { data: roomMeta, error: roomMetaError } = await adminClient
    .from('rooms')
    .select('intensity_assessment, relationship_type, transition_mode')
    .eq('id', roomId)
    .maybeSingle();

  if (roomMetaError) {
    console.error('DR S4: Failed to load room metadata for process contract:', roomMetaError);
    return null;
  }

  const typedRoomMeta = (roomMeta ?? null) as RoomContractContextRow | null;
  const conflictFrame = typedRoomMeta?.intensity_assessment?.conflict_classification?.frame ?? null;
  const transitionMode = typedRoomMeta?.transition_mode ?? null;
  const relationshipType = typedRoomMeta?.relationship_type ?? null;

  return await createProcessContract(
    adminClient,
    roomId,
    transitionMode as TransitionMode | null,
    conflictFrame as ConflictFrame | null,
    relationshipType as RelationshipType | null,
  );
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
export async function isContractFullyConfirmed(adminClient: EdgeSupabaseClient, roomId: string): Promise<boolean> {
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
export async function getProcessContract(adminClient: EdgeSupabaseClient, roomId: string): Promise<ProcessContract | null> {
  const { data, error } = await adminClient.from('process_contracts').select('*').eq('room_id', roomId).maybeSingle();

  if (error || !data) return null;
  return data as ProcessContract;
}

/**
 * DR S4: Get localized rules text for a language.
 */
export function getLocalizedRules(rules: ProcessRule[], language: SupportedLanguage): string[] {
  return rules.map((r) => {
    if (language === 'de') return r.text_de;
    if (language === 'el' && r.text_el) return r.text_el;
    if (language === 'sq' && r.text_sq) return r.text_sq;
    if (language === 'ro' && r.text_ro) return r.text_ro;
    if (language === 'bg' && r.text_bg) return r.text_bg;
    return r.text_en;
  });
}

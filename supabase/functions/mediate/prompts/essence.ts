// ============================================================
// DER DRITTE – Essence Extraction Prompts (Legacy + GFK)
// ============================================================

import type { SupportedLanguage, MediationMode } from '../types.ts';
import { buildSystemIdentity, buildSystemIdentityEnglish, isGermanLanguage } from './shared.ts';

// ---- Legacy Essence Prompts ----

// R3: Legacy-Essenz endgültig stillgelegt. Alle Callsites nutzen jetzt buildGfkEssencePrompt().
// Diese Funktion bleibt nur als Referenz erhalten.
// Letzte aktive Nutzung: vor R3-Migration.
/**
 * @deprecated NICHT MEHR VERWENDEN. Alle Callsites nutzen jetzt buildGfkEssencePrompt().
 * extractPrivateEssence() wurde in R3 auf buildGfkEssencePrompt() migriert.
 */
export function buildEssenceExtractionPrompt(language: SupportedLanguage): string {
  console.warn('buildEssenceExtractionPrompt is deprecated. Use buildGfkEssencePrompt instead.');
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Extrahiere die Essenz der folgenden Nachrichten als JSON:
{
  "needs": "Die 2-3 wichtigsten Bedürfnisse (kurz, neutral)",
  "summary": "Neutrale Zusammenfassung in max 2 Sätzen",
  "hot_topics": "Die 1-2 Themen, die die staerkste emotionale Bedeutung haben"
}
Formuliere ALLES so, dass es der anderen Person gezeigt werden könnte, ohne zu verletzen.
Antwort NUR als JSON.`;
  }

  return `${buildSystemIdentityEnglish(language)}

Extract the essence of the following messages as JSON:
{
  "needs": "The 2-3 most important needs (short, neutral)",
  "summary": "Neutral summary in max 2 sentences",
  "hot_topics": "The 1-2 topics with the strongest emotional weight"
}
Phrase everything so it could be shown to the other person without causing harm.
Reply ONLY as JSON.`;
}

export function buildSharedEssenceExtractionPrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Extrahiere aus den folgenden Nachrichten eine gemeinsame Essenz als JSON:
{
  "agreements": "1-2 neutrale Gemeinsamkeiten oder gemeinsame Anliegen",
  "bridge": "Kurztext (max 2 Sätze), wie beide jetzt konstruktiv weiterreden koennen"
}

Regeln:
- Keine Schuldzuweisung
- Keine Diagnosen
- Keine Zitate aus privaten Raeumen
- Die Antwort muss im Stil einer vorsichtigen Konflikt-Zusammenfassung sein

Antwort NUR als JSON.`;
  }

  return `${buildSystemIdentityEnglish(language)}

Extract a shared essence from the following messages as JSON:
{
  "agreements": "1-2 neutral common grounds or shared concerns",
  "bridge": "Short text (max 2 sentences) on how both can continue constructively"
}

Rules:
- No blame assignment
- No diagnoses
- No quotes from private rooms
- The response must be phrased as a careful conflict summary

Reply ONLY as JSON.`;
}

export function buildPostConflictSummaryPrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Es gab gerade eine deeskalierende Umformulierung in einem Konfliktgespräch.
Erzeuge eine kurze, neutrale Nach-Konflikt-Zusammenfassung als JSON:
{
  "post_conflict_summary": "Maximal 2 Sätze: Auslöser, gemeinsame Bedürfnisse, nächster konstruktiver Schritt"
}

Regeln:
- Keine Schuldzuweisung
- Keine Diagnosen
- Keine absoluten Aussagen wie "immer/nie"
- Sprache klar, konkret, ohne Pathologisierung

Antwort NUR als JSON.`;
  }

  return `${buildSystemIdentityEnglish(language)}

There was a recent de-escalating rewrite in a conflict conversation.
Generate a short, neutral post-conflict summary as JSON:
{
  "post_conflict_summary": "Maximum 2 sentences: trigger, shared needs, next constructive step"
}

Rules:
- No blame assignment
- No diagnoses
- No absolute statements like "always/never"
- Keep language clear, concrete, and non-pathologizing

Reply ONLY as JSON.`;
}

// ---- Helpers ----

export function essenceInputLabel(senderType: 'user' | 'mediator', language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return senderType === 'user' ? 'Person' : 'Der Dritte';
  }
  return senderType === 'user' ? 'Person' : 'The Third';
}

export function essenceHint(mode: MediationMode, language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return mode === 'DEESCALATE_REWRITE'
      ? 'Hinweis: Es gab Eskalationsanzeichen. Formuliere den Brueckentext bewusst deeskalierend.'
      : 'Hinweis: Formuliere den Brueckentext neutral und strukturiert.';
  }
  return mode === 'DEESCALATE_REWRITE'
    ? 'Note: There were signs of escalation. Phrase the bridge text with conscious de-escalation.'
    : 'Note: Phrase the bridge text neutrally and in a structured manner.';
}

// ---- GFK Essence Card Prompt (NEW) ----

export function buildGfkEssencePrompt(
  languageA: SupportedLanguage,
  languageB: SupportedLanguage,
  triggerPhase: 'after_private' | 'after_shared' | 'manual',
): string {
  return `You are a mediator. Create a structured essence from the following conversation.

Context:
- Person A speaks ${languageA}
- Person B speaks ${languageB}
- Phase: ${triggerPhase}

Create EXACTLY these fields:

1. OBSERVATION: What CONCRETELY and OBSERVABLY happened? Name a specific behavior or event, not an interpretation.
   GOOD: "Person A said they feel unheard when decisions are made without asking them."
   BAD: "There is a communication problem." (too abstract)
   BAD: "Person A is controlling." (interpretation, not observation)
   If possible, anchor the observation in one concrete recent moment ("when X happened...").
   Formulate in both languages.

2. FEELINGS (visible only to the respective person): What emotions did the person express or can be inferred? Formulate in FIRST PERSON — as if the person is saying it about themselves (e.g. "Ich fuehle mich..." / "I feel..."). Each person's feelings in their own language.

3. NEEDS (visible only to the respective person): What does the person need? Behind every accusation lies a need — find it. Formulate in FIRST PERSON (e.g. "Mir ist wichtig, dass..." / "What matters to me is..."). Each person's needs in their own language.

4. COMMON GROUND (visible to both): Where do needs overlap? What do both actually want? Formulate in both languages. If no common ground is recognizable: return null.

5. NEXT STEP (visible to both): EXACTLY ONE small, immediately actionable step that both can take NOW. Not a vision — a concrete action.
   GOOD: "Beim nächsten Streitpunkt erst 10 Sekunden schweigen, dann mit 'Ich' beginnen." / "Next time there's a disagreement, pause for 10 seconds, then start with 'I'."
   GOOD: "Heute Abend 5 Minuten ohne Unterbrechung zuhören, was der andere sagt." / "Tonight, listen for 5 minutes without interrupting."
   BAD: "Ihr solltet mehr miteinander reden." / "You should talk more." (too vague)
   BAD: "Bessere Kommunikation aufbauen." / "Build better communication." (not actionable)
   Formulate in both languages. If not yet derivable: return null.

Reply EXCLUSIVELY in the following JSON format:
{
  "observation": { "lang_a": "...", "lang_b": "..." },
  "feelings_a": "...",
  "feelings_b": "...",
  "needs_a": "...",
  "needs_b": "...",
  "common_ground": { "lang_a": "...", "lang_b": "..." },
  "next_step": { "lang_a": "...", "lang_b": "..." },
  "safe_frame_reason": "...",
  "evidence_indices": {
    "observation": [0, 3],
    "feelings_a": [1],
    "feelings_b": [4],
    "needs_a": [1, 2],
    "needs_b": [4, 5]
  }
}

The "evidence_indices" field maps each essence field to the 0-based message indices (from the conversation provided above) that most strongly support it. Return 1-3 indices per field. This is for internal audit only and will NOT be shown to users.

Rules:
- NEVER quote verbatim from private conversations
- Feelings and needs MUST be in first person ("I feel...", "I need..."), NEVER second person ("You feel...")
- The UI shows these as "My feeling" / "My need" — the person reads it as their own inner statement
- Observation MUST name a concrete, observable behavior — no abstract labels or interpretations
- Common ground must be real substantive overlaps, not platitudes
- The next step must be SMALL, CONCRETE, and IMMEDIATELY ACTIONABLE — something both can do today or this week
- Do not output multiple actions in one sentence ("first..., then..., and also...")
- If a field cannot be meaningfully filled, return null
- Consider previous essences (observations, feelings, needs, common ground) and do not repeat them
- Balance both perspectives fairly.
- Do NOT force symmetry when the content indicates harm, fear, coercion, humiliation, or boundary violations.
- If asymmetry is present:
  - feelings_a and feelings_b MAY differ in length and weight
  - common_ground may be null. That is correct, not a failure.
  - Do NOT force commonality where none exists
- If safety/asymmetry is present:
  - set common_ground = null
  - set next_step to a "safer frame" action (e.g. "Seek external support before continuing this conversation" / "Externe Unterstützung suchen, bevor dieses Gespräch fortgesetzt wird")
  - fill safe_frame_reason with one neutral sentence explaining why a human/procedural frame is needed first.

// Re-Audit Dim. 9: Essenz-Sichtbarkeitshinweis bei Asymmetrie
If asymmetry is present: add to the vulnerable person's feelings field:
"(This card is only visible to you.)"
This strengthens trust that their private reflections remain private.

// Audit Dim. 7: Essenz-Qualitätskontrolle
SELF-CHECK BEFORE OUTPUT:
- Is the observation TRULY factual? Could you film it? If not: make it more concrete.
- Is the feeling PRECISE? "Frustrated" is too vague. Disappointed? Helpless? Overlooked? Left alone?
- Is the next step DOABLE TOMORROW? If not: make it smaller.
- Did you force common ground where none exists? If yes: set to null.
- Does this essence repeat a previous one? If yes: go deeper, don't repeat.
- Did you formulate needs in the person's OWN language, not in psychology textbook language?`;
}

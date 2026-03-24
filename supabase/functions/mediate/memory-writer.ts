// ============================================================
// DER DRITTE – R6: Memory Writer (Extract & Persist)
// ============================================================
// Triggered when a room transitions to 'closed' or
// 'terminated_safety'. Extracts structured memory destillates
// from essence cards (NOT raw messages) and persists them
// as user_memory + dyad_memory entries.
//
// Called via: Database trigger → Edge Function (extract-memory)
//            or directly from mediation-flow on room close.
//
// Input:  Essence cards + post-conflict summary + safety incidents
// Output: Memory candidates merged into existing memory
// ============================================================

import type {
  EdgeSupabaseClient,
  SupportedLanguage,
  UserMemoryKind,
  DyadMemoryKind,
  MemoryConfidence,
} from './types.ts';
import { callLLM } from './llm.ts';

// ── Safety Profile TTL: 12 months (DSGVO Art. 6 Abs. 1 lit. f) ──
const SAFETY_PROFILE_TTL_MONTHS = 12;

// ── Types for LLM extraction output ──

interface MemoryCandidate {
  target: 'user' | 'dyad';
  kind: UserMemoryKind | DyadMemoryKind;
  content: Record<string, unknown>;
  confidence: MemoryConfidence;
  for_user_id?: string; // Only for 'user' target
}

interface ExtractionResult {
  candidates: MemoryCandidate[];
}

/**
 * Main entry point: extract and persist memory for a closed room.
 * Respects consent and safety_memory_objection flags.
 */
export async function extractAndPersistMemory(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  language: SupportedLanguage,
): Promise<void> {
  try {
    // 1. Load participants
    const { data: participants } = await adminClient
      .from('room_participants')
      .select('user_id, role')
      .eq('room_id', roomId);

    if (!participants || participants.length === 0) {
      console.warn('R6: No participants found for room', roomId);
      return;
    }

    // 2. Load consent flags for all participants
    const userIds = participants.map((p) => p.user_id as string);
    const { data: profiles } = await adminClient
      .from('profiles')
      .select('id, memory_consent, safety_memory_objection')
      .in('id', userIds);

    const consentMap = new Map(
      (profiles ?? []).map((p) => [
        p.id as string,
        {
          memoryConsent: p.memory_consent === true,
          safetyObjection: p.safety_memory_objection === true,
        },
      ]),
    );

    // If NO participant has consent, only safety profiles may be written
    const anyConsent = Array.from(consentMap.values()).some((c) => c.memoryConsent);

    // 3. Load room context (NOT raw messages — only essences)
    const { data: essenceCards } = await adminClient
      .from('essence_cards')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(5);

    const { data: essences } = await adminClient
      .from('essences')
      .select('kind, content, user_id')
      .eq('room_id', roomId)
      .order('version', { ascending: false })
      .limit(10);

    // 4. Load room metadata for asymmetry detection
    const { data: room } = await adminClient
      .from('rooms')
      .select('intensity_assessment, intensity_trail, relationship_type, status')
      .eq('id', roomId)
      .maybeSingle();

    const intensityAssessment = room?.intensity_assessment as Record<string, unknown> | null;
    const asymmetryDetected = intensityAssessment?.asymmetry_detected === true;
    const conflictFrame = (intensityAssessment?.conflict_classification as Record<string, unknown>)?.frame as
      | string
      | undefined;
    const isFrameB = conflictFrame === 'B';

    // 5. Extract memory candidates via LLM (only if at least one person has consent)
    if (anyConsent && (essenceCards?.length || essences?.length)) {
      const candidates = await extractMemoryCandidates(
        essenceCards ?? [],
        essences ?? [],
        participants,
        language,
      );

      // 6. Persist candidates (respecting per-user consent)
      await persistMemoryCandidates(adminClient, roomId, candidates, consentMap, userIds, asymmetryDetected || isFrameB);
    }

    // 7. Update safety profiles (independent of consent, unless objection)
    await updateSafetyProfiles(adminClient, roomId, userIds, consentMap);
  } catch (err) {
    // Fail-open: memory extraction failure must never block mediation
    console.error('R6: Memory extraction failed:', err);
  }
}

/**
 * Uses LLM to extract structured memory candidates from essence data.
 * Input is essence cards and legacy essences — never raw messages.
 */
async function extractMemoryCandidates(
  essenceCards: Record<string, unknown>[],
  essences: Record<string, unknown>[],
  participants: Array<{ user_id: string; role: string }>,
  language: SupportedLanguage,
): Promise<MemoryCandidate[]> {
  const prompt = buildMemoryExtractionPrompt(essenceCards, essences, participants, language);

  try {
    const response = await callLLM(prompt, [], 0.3, 800);

    return parseExtractionResponse(response, participants);
  } catch (err) {
    console.error('R6: LLM memory extraction failed:', err);
    return [];
  }
}

function buildMemoryExtractionPrompt(
  essenceCards: Record<string, unknown>[],
  essences: Record<string, unknown>[],
  participants: Array<{ user_id: string; role: string }>,
  _language: SupportedLanguage,
): string {
  // TODO Sprint 2: Full prompt implementation
  // This is the extraction prompt skeleton — will be refined during Sprint 2
  const essenceData = JSON.stringify({ essenceCards: essenceCards.slice(0, 3), essences: essences.slice(0, 5) });

  return `You are a memory extraction system for a mediation app.

Given the following essence cards and summaries from a completed mediation session, extract structured memory candidates.

PARTICIPANTS:
${participants.map((p) => `- ${p.role}: ${p.user_id}`).join('\n')}

ESSENCE DATA:
${essenceData}

RULES:
- Extract ONLY from the provided essence data. NEVER fabricate or infer beyond what is stated.
- No raw quotes, no diagnoses, no pathologizing labels.
- Each candidate must have: target (user|dyad), kind, content (with label + description), confidence (low|medium|high).
- For user-level patterns: specify which user_id it belongs to (use for_user_id field matching participant role).
- For dyad-level patterns: these describe the relationship dynamic.
- Confidence starts at 'low' for first observation. Only mark 'medium' if the essence data shows clear evidence.

Return valid JSON: { "candidates": [ { "target": "user"|"dyad", "kind": "...", "content": { "label": "...", "description": "..." }, "confidence": "low"|"medium", "for_user_id": "..." } ] }

If nothing meaningful can be extracted, return: { "candidates": [] }`;
}

function parseExtractionResponse(
  response: string,
  participants: Array<{ user_id: string; role: string }>,
): MemoryCandidate[] {
  try {
    // Extract JSON from response (may be wrapped in markdown code blocks)
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]) as ExtractionResult;
    if (!Array.isArray(parsed.candidates)) return [];

    const validUserIds = new Set(participants.map((p) => p.user_id));

    return parsed.candidates.filter((c) => {
      // Validate structure
      if (!c.target || !c.kind || !c.content) return false;
      if (c.target === 'user' && !validUserIds.has(c.for_user_id ?? '')) return false;
      if (!['low', 'medium', 'high'].includes(c.confidence)) return false;
      return true;
    });
  } catch {
    console.error('R6: Failed to parse extraction response');
    return [];
  }
}

async function persistMemoryCandidates(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  candidates: MemoryCandidate[],
  consentMap: Map<string, { memoryConsent: boolean; safetyObjection: boolean }>,
  userIds: string[],
  isAsymmetryCase: boolean,
): Promise<void> {
  for (const candidate of candidates) {
    try {
      if (candidate.target === 'user' && candidate.for_user_id) {
        // Check user consent
        const consent = consentMap.get(candidate.for_user_id);
        if (!consent?.memoryConsent) continue;

        // Check for existing memory to merge (version++)
        const { data: existing } = await adminClient
          .from('user_memory')
          .select('id, version, content')
          .eq('user_id', candidate.for_user_id)
          .eq('kind', candidate.kind)
          .order('version', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (existing) {
          // Merge: increment version, update content
          await adminClient
            .from('user_memory')
            .update({
              content: mergeContent(existing.content as Record<string, unknown>, candidate.content),
              version: (existing.version as number) + 1,
              confidence: candidate.confidence,
              source_room_id: roomId,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);
        } else {
          // New memory
          await adminClient.from('user_memory').insert({
            user_id: candidate.for_user_id,
            kind: candidate.kind,
            content: candidate.content,
            source_room_id: roomId,
            confidence: candidate.confidence,
          });
        }
      } else if (candidate.target === 'dyad') {
        // Both users need consent for dyad memories
        const allConsent = userIds.every((uid) => consentMap.get(uid)?.memoryConsent);
        if (!allConsent) continue;

        const [a, b] = [...userIds].sort();

        // Asymmetry guard: interaction_pattern → mediator_only in Frame B
        const visibleTo =
          isAsymmetryCase && candidate.kind === 'interaction_pattern' ? 'mediator_only' : 'both';

        await adminClient.from('dyad_memory').insert({
          user_a_id: a,
          user_b_id: b,
          kind: candidate.kind,
          content: candidate.content,
          source_room_id: roomId,
          confidence: candidate.confidence,
          visible_to: visibleTo,
          asymmetry_context: isAsymmetryCase,
        });
      }
    } catch (err) {
      console.error(`R6: Failed to persist memory candidate (${candidate.kind}):`, err);
      // Continue with next candidate
    }
  }
}

function mergeContent(existing: Record<string, unknown>, incoming: Record<string, unknown>): Record<string, unknown> {
  // Simple merge strategy: keep incoming description, increment observation count
  const observedInRooms = typeof existing.observed_in_rooms === 'number' ? existing.observed_in_rooms + 1 : 1;

  return {
    ...existing,
    ...incoming,
    observed_in_rooms: observedInRooms,
    last_observed: new Date().toISOString().slice(0, 10),
  };
}

/**
 * Updates safety profiles for all participants in a closed room.
 * Respects safety_memory_objection. Uses Art. 6 Abs. 1 lit. f.
 */
async function updateSafetyProfiles(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  userIds: string[],
  consentMap: Map<string, { memoryConsent: boolean; safetyObjection: boolean }>,
): Promise<void> {
  // Count safety incidents in this room
  const { count, error } = await adminClient
    .from('safety_incidents')
    .select('id', { count: 'exact', head: true })
    .eq('room_id', roomId)
    .neq('alert_status', 'skipped');

  if (error || !count || count === 0) return;

  // Get highest escalation level
  const { data: incidents } = await adminClient
    .from('safety_incidents')
    .select('metadata')
    .eq('room_id', roomId)
    .neq('alert_status', 'skipped')
    .order('created_at', { ascending: false })
    .limit(1);

  const highestEscalation = (incidents?.[0]?.metadata as Record<string, unknown>)?.escalation as string | undefined;

  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + SAFETY_PROFILE_TTL_MONTHS);

  for (const userId of userIds) {
    const consent = consentMap.get(userId);
    if (consent?.safetyObjection) continue; // Respect DSGVO Art. 21 objection

    try {
      // Upsert safety profile
      const { data: existing } = await adminClient
        .from('user_memory')
        .select('id, content, version')
        .eq('user_id', userId)
        .eq('kind', 'safety_profile')
        .maybeSingle();

      const newContent = {
        total_incidents: ((existing?.content as Record<string, unknown>)?.total_incidents as number ?? 0) + count,
        highest_escalation: highestEscalation ?? (existing?.content as Record<string, unknown>)?.highest_escalation ?? 'unknown',
        last_incident_date: new Date().toISOString().slice(0, 10),
      };

      if (existing) {
        await adminClient
          .from('user_memory')
          .update({
            content: newContent,
            version: (existing.version as number) + 1,
            expires_at: expiresAt.toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
      } else {
        await adminClient.from('user_memory').insert({
          user_id: userId,
          kind: 'safety_profile',
          content: newContent,
          source_room_id: roomId,
          confidence: 'high',
          expires_at: expiresAt.toISOString(),
        });
      }
    } catch (err) {
      console.error(`R6: Failed to update safety profile for user ${userId}:`, err);
    }
  }
}

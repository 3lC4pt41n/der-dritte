// ============================================================
// DER DRITTE – Essence Extraction & DB Upsert
// ============================================================

import type {
  EdgeSupabaseClient,
  EssenceKind,
  MediationMode,
  ParticipantWithLanguage,
  SharedEssencePayload,
  PostConflictSummaryPayload,
  SupportedLanguage,
  ThreadMessageRow,
} from './types.ts';
import { callLLM } from './llm.ts';
import { captureException } from '../_shared/sentry.ts';
import {
  // R3: buildEssenceExtractionPrompt removed — all callsites migrated to buildGfkEssencePrompt
  buildSharedEssenceExtractionPrompt,
  buildPostConflictSummaryPrompt,
  buildGfkEssencePrompt,
  essenceInputLabel,
  essenceHint,
} from './prompts/essence.ts';
import { ESSENCE_LABELS } from './prompts/shared.ts';

// ---- Parsing Utilities ----

export function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function asDisplayValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    const cleaned = value.map((entry) => asNonEmptyString(entry)).filter((entry): entry is string => Boolean(entry));
    return cleaned.length > 0 ? cleaned.join(', ') : null;
  }

  return asNonEmptyString(value);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getLatestVersion(value: unknown): number {
  if (!Array.isArray(value) || value.length === 0) {
    return 0;
  }

  const firstRow = value[0];
  if (!isObjectRecord(firstRow)) {
    return 0;
  }

  const version = firstRow.version;
  return typeof version === 'number' ? version : 0;
}

// ---- Essence Context Formatting ----

// R3: Updated to handle both legacy (needs/summary/hot_topics) and GFK (observation/feelings/needs) formats
export function formatEssenceContext(essenceJson: string, label: string, lang: SupportedLanguage = 'de'): string {
  try {
    const parsed = JSON.parse(essenceJson) as Record<string, unknown>;
    const lines: string[] = [`[${label}]`];

    // R3: Detect GFK format by presence of observation or feelings_a fields
    if (parsed.observation !== undefined || parsed.feelings_a !== undefined || parsed.needs_a !== undefined) {
      const observation = asDisplayValue(parsed.observation);
      if (observation) {
        lines.push(`${ESSENCE_LABELS[lang].observation}: ${observation}`);
      }

      const feelings = asDisplayValue(parsed.feelings_a);
      if (feelings) {
        lines.push(`${ESSENCE_LABELS[lang].feeling}: ${feelings}`);
      }

      const needs = asDisplayValue(parsed.needs_a);
      if (needs) {
        lines.push(`${ESSENCE_LABELS[lang].need}: ${needs}`);
      }

      return lines.length > 1 ? lines.join('\n') : '';
    }

    // Legacy format fallback
    const needs = asDisplayValue(parsed.needs);
    if (needs) {
      lines.push(`${ESSENCE_LABELS[lang].needs}: ${needs}`);
    }

    const summary = asDisplayValue(parsed.summary);
    if (summary) {
      lines.push(`${ESSENCE_LABELS[lang].summary}: ${summary}`);
    }

    const hotTopics = asDisplayValue(parsed.hot_topics);
    if (hotTopics) {
      lines.push(`${ESSENCE_LABELS[lang].hotTopics}: ${hotTopics}`);
    }

    return lines.join('\n');
  } catch {
    return `[${label}]\n${essenceJson}`;
  }
}

// ---- Payload Parsers ----

export function parseSharedEssencePayload(raw: string): SharedEssencePayload | null {
  try {
    const parsed = JSON.parse(raw) as { agreements?: unknown; bridge?: unknown };
    const agreements = asNonEmptyString(parsed.agreements);
    const bridge = asNonEmptyString(parsed.bridge);

    if (!agreements && !bridge) {
      return null;
    }

    return {
      ...(agreements ? { agreements } : {}),
      ...(bridge ? { bridge } : {}),
    };
  } catch (error) {
    console.error('Shared essence parsing failed:', error);
    captureException(error, { functionName: 'parseSharedEssencePayload' });
    return null;
  }
}

export function parsePostConflictSummaryPayload(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as PostConflictSummaryPayload;
    return asNonEmptyString(parsed.post_conflict_summary);
  } catch (error) {
    console.error('Post-conflict summary parsing failed:', error);
    captureException(error, { functionName: 'parsePostConflictSummaryPayload' });
    return null;
  }
}

// ---- Versioned Insert ----

export async function insertEssenceVersioned(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  kind: EssenceKind,
  content: string,
  userId: string | null,
): Promise<void> {
  let latestQuery = adminClient
    .from('essences')
    .select('version')
    .eq('room_id', roomId)
    .eq('kind', kind)
    .order('version', { ascending: false })
    .limit(1);

  latestQuery = userId ? latestQuery.eq('user_id', userId) : latestQuery.is('user_id', null);

  const { data: latest } = await latestQuery;
  const newVersion = getLatestVersion(latest) + 1;

  await adminClient.from('essences').insert({
    room_id: roomId,
    user_id: userId,
    kind,
    content,
    version: newVersion,
  });
}

// ---- Private Essence Extraction ----
// R3: Migrated from buildEssenceExtractionPrompt (legacy) to buildGfkEssencePrompt (GFK format)
// The GFK format produces: observation, feelings_a, needs_a (single-person context)
// Stored as single JSON row with kind 'gfk_private' for richer context in shared bridge

export async function extractPrivateEssence(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  userId: string,
  recentMessages: ThreadMessageRow[],
  language: SupportedLanguage,
): Promise<void> {
  if (recentMessages.length < 4) return;

  try {
    const userMsgs = recentMessages
      .filter((row) => row.sender_type === 'user')
      .map((row) => row.content)
      .join('\n---\n');

    // R3: Use GFK prompt for richer essence extraction (Dim. 7: 8 → 9)
    // In private context, languageA = languageB = user's language
    // The LLM will fill _a fields for this person, _b fields will be null
    const prompt = buildGfkEssencePrompt(language, language, 'after_private');
    const essenceJson = await callLLM(prompt, [{ role: 'user', content: `[PRIVATE CONVERSATION]\n${userMsgs}` }], 0.2, 500);

    // R3: Validate minimal GFK structure before storing
    const parsed = JSON.parse(essenceJson) as Record<string, unknown>;
    const hasObservation =
      asNonEmptyString(parsed.observation as string) !== null ||
      (isObjectRecord(parsed.observation) && asNonEmptyString((parsed.observation as Record<string, unknown>).lang_a as string) !== null);
    const hasFeelings = asNonEmptyString(parsed.feelings_a as string) !== null;
    const hasNeeds = asNonEmptyString(parsed.needs_a as string) !== null;

    if (!hasObservation && !hasFeelings && !hasNeeds) {
      console.warn('GFK private essence extraction returned no usable fields');
      return;
    }

    // R3: Normalize observation from bilingual { lang_a, lang_b } to plain string for single-person context
    let normalizedObservation: string | null = null;
    if (isObjectRecord(parsed.observation)) {
      const obsRecord = parsed.observation as Record<string, unknown>;
      normalizedObservation = asNonEmptyString(obsRecord.lang_a as string) ?? asNonEmptyString(obsRecord.lang_b as string);
    } else {
      normalizedObservation = asNonEmptyString(parsed.observation as string);
    }

    // R3: Store as single GFK JSON row (replaces 3 separate legacy rows)
    const gfkContent = JSON.stringify({
      observation: normalizedObservation,
      feelings_a: asNonEmptyString(parsed.feelings_a as string),
      needs_a: asNonEmptyString(parsed.needs_a as string),
    });

    await insertEssenceVersioned(adminClient, roomId, 'gfk_private', gfkContent, userId);
  } catch (error) {
    console.error('Essence extraction failed:', error);
    captureException(error, { functionName: 'extractPrivateEssence', extra: { roomId, userId } });
  }
}

// ---- Shared Essence Extraction ----

export async function extractSharedEssence(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  recentMessages: ThreadMessageRow[],
  messageText: string,
  mediatorMessage: string,
  mode: MediationMode,
  language: SupportedLanguage,
): Promise<void> {
  if (recentMessages.length < 2) return;

  try {
    const sharedInput = [
      ...[...recentMessages]
        .reverse()
        .slice(-8)
        .map((row) => `${essenceInputLabel(row.sender_type, language)}: ${row.content}`),
      `${essenceInputLabel('user', language)}: ${messageText}`,
      `${essenceInputLabel('mediator', language)}: ${mediatorMessage}`,
      essenceHint(mode, language),
    ].join('\n---\n');

    const sharedEssenceJson = await callLLM(
      buildSharedEssenceExtractionPrompt(language),
      [{ role: 'user', content: sharedInput }],
      0.2,
      250,
    );
    const sharedPayload = parseSharedEssencePayload(sharedEssenceJson);

    if (sharedPayload?.agreements) {
      await insertEssenceVersioned(adminClient, roomId, 'agreements', sharedPayload.agreements, null);
    }

    if (sharedPayload?.bridge) {
      await insertEssenceVersioned(adminClient, roomId, 'bridge', sharedPayload.bridge, null);
    }
  } catch (error) {
    console.error('Shared essence extraction failed:', error);
    captureException(error, { functionName: 'extractSharedEssence', extra: { roomId, mode } });
  }
}

// ---- Post-Conflict Summary ----

export async function extractPostConflictSummary(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  recentMessages: ThreadMessageRow[],
  messageText: string,
  mediatorMessage: string,
  language: SupportedLanguage,
): Promise<void> {
  try {
    const summaryInput = [
      ...[...recentMessages]
        .reverse()
        .slice(-8)
        .map((row) => `${essenceInputLabel(row.sender_type, language)}: ${row.content}`),
      `${essenceInputLabel('user', language)}: ${messageText}`,
      `${essenceInputLabel('mediator', language)}: ${mediatorMessage}`,
    ].join('\n---\n');

    const summaryJson = await callLLM(buildPostConflictSummaryPrompt(language), [{ role: 'user', content: summaryInput }], 0.2, 220);
    const postConflictSummary = parsePostConflictSummaryPayload(summaryJson);

    if (postConflictSummary) {
      await insertEssenceVersioned(adminClient, roomId, 'post_conflict_summary', postConflictSummary, null);
    }
  } catch (error) {
    console.error('Post-conflict summary extraction failed:', error);
    captureException(error, { functionName: 'extractPostConflictSummary', extra: { roomId } });
  }
}

// ---- Rate Limiting ----

const MAX_MEDIATIONS_PER_MINUTE = 20;

export async function checkRateLimit(adminClient: EdgeSupabaseClient, userId: string): Promise<boolean | null> {
  try {
    const { data, error } = await adminClient.rpc('check_rate_limit', {
      p_user_id: userId,
      p_max_requests: MAX_MEDIATIONS_PER_MINUTE,
      p_window_seconds: 60,
    });

    if (error) {
      // Fail-closed on RPC errors to avoid bypassing rate limits.
      console.error('Rate limit check failed:', error.message);
      captureException(error, { functionName: 'checkRateLimit', userId });
      return null;
    }

    return data === true;
  } catch (err) {
    // Fail-closed on exceptions to avoid bypassing rate limits.
    console.error('Rate limit check exception:', err);
    captureException(err, { functionName: 'checkRateLimit', userId });
    return null;
  }
}

// ---- Language Utilities ----

export function normalizeLanguage(rawLanguage: string | null | undefined): SupportedLanguage {
  if (!rawLanguage) {
    return 'de';
  }

  const normalized = rawLanguage.toLowerCase().split(',')[0].trim().split('-')[0];

  if (normalized === 'en') return 'en';
  if (normalized === 'es') return 'es';
  if (normalized === 'fr') return 'fr';
  if (normalized === 'it') return 'it';
  if (normalized === 'ru') return 'ru';
  if (normalized === 'pt') return 'pt';
  if (normalized === 'tr') return 'tr';
  if (normalized === 'ar') return 'ar';
  if (normalized === 'he') return 'he';
  if (normalized === 'iw') return 'he';
  if (normalized === 'zh') return 'zh';
  if (normalized === 'hi') return 'hi';
  if (normalized === 'bn') return 'bn';
  if (normalized === 'ja') return 'ja';
  if (normalized === 'ko') return 'ko';
  if (normalized === 'id') return 'id';
  if (normalized === 'in') return 'id';
  if (normalized === 'fa') return 'fa';
  if (normalized === 'ur') return 'ur';
  if (normalized === 'nl') return 'nl';
  if (normalized === 'da') return 'da';
  if (normalized === 'pl') return 'pl';
  if (normalized === 'uk') return 'uk';
  return 'de';
}

export function resolveLanguage(explicitLanguage: unknown, req: Request): SupportedLanguage {
  if (typeof explicitLanguage === 'string') {
    return normalizeLanguage(explicitLanguage);
  }

  return normalizeLanguage(req.headers.get('accept-language'));
}

function getProfileLanguage(profiles: { language: string | null } | Array<{ language: string | null }> | null): SupportedLanguage {
  if (Array.isArray(profiles)) {
    return normalizeLanguage(profiles[0]?.language);
  }
  return normalizeLanguage(profiles?.language);
}

function isLanguageProfile(value: unknown): value is { language: string | null } {
  if (!isObjectRecord(value) || !('language' in value)) {
    return false;
  }

  const language = value.language;
  return typeof language === 'string' || language === null;
}

interface RoomParticipantLanguageRow {
  user_id: string;
  role: 'participant_a' | 'participant_b';
  profiles: { language: string | null } | Array<{ language: string | null }> | null;
}

function isRoomParticipantLanguageRow(value: unknown): value is RoomParticipantLanguageRow {
  if (!isObjectRecord(value)) {
    return false;
  }

  const userId = value.user_id;
  const role = value.role;
  const profiles = value.profiles;

  const hasValidProfiles =
    profiles === null || isLanguageProfile(profiles) || (Array.isArray(profiles) && profiles.every((entry) => isLanguageProfile(entry)));

  return typeof userId === 'string' && (role === 'participant_a' || role === 'participant_b') && hasValidProfiles;
}

export async function getParticipantLanguages(
  adminClient: EdgeSupabaseClient,
  roomId: string,
): Promise<{ userA: ParticipantWithLanguage | null; userB: ParticipantWithLanguage | null }> {
  const { data, error } = await adminClient
    .from('room_participants')
    .select('user_id, role, profiles!inner(language)')
    .eq('room_id', roomId);

  if (error) {
    console.error('Participant language lookup failed:', error);
    return { userA: null, userB: null };
  }

  if (!data?.length) {
    return { userA: null, userB: null };
  }

  const rows = (data as unknown[])
    .filter((row) => isRoomParticipantLanguageRow(row))
    .map((row) => ({
      user_id: row.user_id,
      role: row.role,
      language: getProfileLanguage(row.profiles),
    }));

  if (rows.length === 0) {
    return { userA: null, userB: null };
  }

  return {
    userA: rows.find((row) => row.role === 'participant_a') ?? null,
    userB: rows.find((row) => row.role === 'participant_b') ?? null,
  };
}

export function isBilingual(userA: ParticipantWithLanguage | null, userB: ParticipantWithLanguage | null): boolean {
  if (!userA || !userB) {
    return false;
  }
  return userA.language !== userB.language;
}

// ---- GFK Essence Card Generation ----

interface GfkEssencePayload {
  observation: { lang_a: string; lang_b: string } | null;
  feelings_a: string | null;
  feelings_b: string | null;
  needs_a: string | null;
  needs_b: string | null;
  common_ground: { lang_a: string; lang_b: string } | null;
  next_step: { lang_a: string; lang_b: string } | null;
  safe_frame_reason?: string | null;
  // DR S3: Evidence indices — 0-based message positions that support each field
  evidence_indices?: {
    observation?: number[];
    feelings_a?: number[];
    feelings_b?: number[];
    needs_a?: number[];
    needs_b?: number[];
  };
}

// DR S3: Message with its UUID for evidence linking
interface MessageWithId {
  id: string;
  content: string;
  sender_type?: string;
}

// DR S3: Collect all unique evidence indices from the payload and map to message UUIDs
function mapEvidenceIndicesToIds(
  evidenceIndices: GfkEssencePayload['evidence_indices'] | undefined,
  allMessages: MessageWithId[] | undefined,
): string[] {
  if (!evidenceIndices || !allMessages?.length) return [];

  const uniqueIndices = new Set<number>();
  for (const indices of Object.values(evidenceIndices)) {
    if (Array.isArray(indices)) {
      for (const idx of indices) {
        if (typeof idx === 'number' && idx >= 0 && idx < allMessages.length) {
          uniqueIndices.add(idx);
        }
      }
    }
  }

  return Array.from(uniqueIndices)
    .sort((a, b) => a - b)
    .map((idx) => allMessages[idx].id);
}

function parseGfkEssencePayload(raw: string): GfkEssencePayload | null {
  try {
    const parsed = JSON.parse(raw) as GfkEssencePayload;

    // Validate observation exists (required)
    if (!parsed.observation?.lang_a || !parsed.observation?.lang_b) {
      console.error('GFK essence missing observation');
      return null;
    }

    return parsed;
  } catch (error) {
    console.error('GFK essence parsing failed:', error);
    return null;
  }
}

export async function generateGfkEssenceCard(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  triggerPhase: 'after_private' | 'after_shared' | 'manual',
  privateMessagesA: string[],
  privateMessagesB: string[],
  sharedMessages: string[],
  languageA: SupportedLanguage,
  languageB: SupportedLanguage,
  previousCards: Array<{
    observation: string;
    feelings_a: string | null;
    feelings_b: string | null;
    needs_a: string | null;
    needs_b: string | null;
    common_ground: string | null;
    safe_frame_reason?: string | null;
  }>,
  // DR S3: Optional message-with-ID arrays for evidence linking
  allMessagesWithIds?: MessageWithId[],
): Promise<void> {
  try {
    const contextParts: string[] = [];

    if (privateMessagesA.length > 0) {
      contextParts.push(`[PRIVATE CONVERSATION PERSON A]\n${privateMessagesA.join('\n---\n')}`);
    }
    if (privateMessagesB.length > 0) {
      contextParts.push(`[PRIVATE CONVERSATION PERSON B]\n${privateMessagesB.join('\n---\n')}`);
    }
    if (sharedMessages.length > 0) {
      contextParts.push(`[SHARED CONVERSATION]\n${sharedMessages.join('\n---\n')}`);
    }

    if (previousCards.length > 0) {
      const prevLines = previousCards.map((c) => {
        const parts = [`Observation: ${c.observation}`];
        if (c.feelings_a) parts.push(`Feelings A: ${c.feelings_a}`);
        if (c.feelings_b) parts.push(`Feelings B: ${c.feelings_b}`);
        if (c.needs_a) parts.push(`Needs A: ${c.needs_a}`);
        if (c.needs_b) parts.push(`Needs B: ${c.needs_b}`);
        if (c.common_ground) parts.push(`Common Ground: ${c.common_ground}`);
        if (c.safe_frame_reason) parts.push(`Safe Frame Reason: ${c.safe_frame_reason}`);
        return parts.join(' | ');
      });
      contextParts.push(`[PREVIOUS ESSENCES - DO NOT REPEAT]\n${prevLines.join('\n')}`);
    }

    if (contextParts.length === 0) return;

    const prompt = buildGfkEssencePrompt(languageA, languageB, triggerPhase);
    const result = await callLLM(prompt, [{ role: 'user', content: contextParts.join('\n\n') }], 0.3, 600);
    const payload = parseGfkEssencePayload(result);

    if (!payload) return;

    // DR S3: Map evidence_indices to source_message_ids (UUIDs)
    const sourceMessageIds = mapEvidenceIndicesToIds(payload.evidence_indices, allMessagesWithIds);

    const { data: insertedCard, error: insertCardError } = await adminClient
      .from('essence_cards')
      .insert({
        room_id: roomId,
        trigger_phase: triggerPhase,
        observation_person_a_lang: payload.observation!.lang_a,
        observation_person_b_lang: payload.observation!.lang_b,
        feelings_person_a: asNonEmptyString(payload.feelings_a),
        feelings_person_b: asNonEmptyString(payload.feelings_b),
        needs_person_a: asNonEmptyString(payload.needs_a),
        needs_person_b: asNonEmptyString(payload.needs_b),
        common_ground_person_a_lang: payload.common_ground?.lang_a ?? null,
        common_ground_person_b_lang: payload.common_ground?.lang_b ?? null,
        next_step_person_a_lang: payload.next_step?.lang_a ?? null,
        next_step_person_b_lang: payload.next_step?.lang_b ?? null,
        safe_frame_reason: asNonEmptyString(payload.safe_frame_reason),
        source_message_ids: sourceMessageIds,
      })
      .select('id')
      .maybeSingle();

    if (insertCardError) {
      throw insertCardError;
    }

    const insertedCardId = (insertedCard as { id?: string } | null)?.id;
    if (insertedCardId) {
      const { error: roomEventError } = await adminClient.from('room_events').insert({
        room_id: roomId,
        event_type: 'essence_card_created',
        payload: {
          essence_card_id: insertedCardId,
          trigger_phase: triggerPhase,
        },
      });

      if (roomEventError) {
        console.error('Room event insert failed:', roomEventError);
      }
    }
  } catch (error) {
    console.error('GFK essence card generation failed:', error);
    captureException(error, { functionName: 'generateGfkEssenceCard', extra: { roomId, triggerPhase } });
  }
}

// ---- GFK Essence Card Trigger Orchestrator ----
// Gathers context from all threads and previous cards, then triggers generation.

const MIN_PRIVATE_MESSAGES_FOR_GFK = 6;
const MIN_SHARED_MESSAGES_FOR_GFK = 4;

export async function triggerGfkEssenceGeneration(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  triggerPhase: 'after_private' | 'after_shared' | 'manual',
  languageA: SupportedLanguage,
  languageB: SupportedLanguage,
): Promise<void> {
  try {
    // 1. Fetch all threads for this room
    const { data: threads } = await adminClient.from('threads').select('id, scope').eq('room_id', roomId);

    if (!threads?.length) return;

    const threadMap = new Map<string, string>();
    for (const t of threads as Array<{ id: string; scope: string }>) {
      threadMap.set(t.scope, t.id);
    }

    // 2. Fetch user messages from private threads (with IDs for evidence linking)
    // DR S3: Now fetching id alongside content for source_message_ids audit trail
    const fetchUserMessages = async (threadId: string | undefined): Promise<MessageWithId[]> => {
      if (!threadId) return [];
      const { data } = await adminClient
        .from('messages')
        .select('id, content')
        .eq('thread_id', threadId)
        .eq('sender_type', 'user')
        .order('created_at', { ascending: true })
        .limit(20);
      return ((data || []) as Array<{ id: string; content: string }>).map((row) => ({
        id: row.id,
        content: row.content,
      }));
    };

    const [privateMessagesAWithIds, privateMessagesBWithIds] = await Promise.all([
      fetchUserMessages(threadMap.get('private_a')),
      fetchUserMessages(threadMap.get('private_b')),
    ]);

    // Extract plain content arrays for backward compatibility
    const privateMessagesA = privateMessagesAWithIds.map((m) => m.content);
    const privateMessagesB = privateMessagesBWithIds.map((m) => m.content);

    // 3. Fetch shared messages (all sender types for context, with IDs)
    let sharedMessages: string[] = [];
    let sharedMessagesWithIds: MessageWithId[] = [];
    const sharedThreadId = threadMap.get('shared');
    if (sharedThreadId) {
      const { data } = await adminClient
        .from('messages')
        .select('id, sender_type, content')
        .eq('thread_id', sharedThreadId)
        .order('created_at', { ascending: true })
        .limit(20);
      const rows = (data || []) as Array<{ id: string; sender_type: string; content: string }>;
      sharedMessages = rows.map(
        (row) => `${row.sender_type === 'user' ? 'Participant' : 'Mediator'}: ${row.content}`,
      );
      sharedMessagesWithIds = rows.map((row) => ({
        id: row.id,
        content: row.content,
        sender_type: row.sender_type,
      }));
    }

    // DR S3: Build combined ordered message list for evidence index → UUID mapping
    // Order matters: private A messages, then private B messages, then shared messages
    // This must match the order they appear in the prompt context
    const allMessagesWithIds: MessageWithId[] = [
      ...privateMessagesAWithIds,
      ...privateMessagesBWithIds,
      ...sharedMessagesWithIds,
    ];

    // 4. Check minimum message thresholds
    if (triggerPhase === 'after_private') {
      const totalPrivate = privateMessagesA.length + privateMessagesB.length;
      if (totalPrivate < MIN_PRIVATE_MESSAGES_FOR_GFK) return;
    }
    if (triggerPhase === 'after_shared') {
      if (sharedMessages.length < MIN_SHARED_MESSAGES_FOR_GFK) return;
    }
    // Manual trigger intentionally bypasses minimum thresholds.

    // 5. Fetch previous cards to avoid repetition (include all key fields for richer continuity)
    const { data: existingCards } = await adminClient
      .from('essence_cards')
      .select(
        'observation_person_a_lang, feelings_person_a, feelings_person_b, needs_person_a, needs_person_b, common_ground_person_a_lang, safe_frame_reason',
      )
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(5);

    const previousCards = (
      (existingCards || []) as Array<{
        observation_person_a_lang: string;
        feelings_person_a: string | null;
        feelings_person_b: string | null;
        needs_person_a: string | null;
        needs_person_b: string | null;
        common_ground_person_a_lang: string | null;
        safe_frame_reason: string | null;
      }>
    ).map((row) => ({
      observation: row.observation_person_a_lang,
      feelings_a: row.feelings_person_a,
      feelings_b: row.feelings_person_b,
      needs_a: row.needs_person_a,
      needs_b: row.needs_person_b,
      common_ground: row.common_ground_person_a_lang,
      safe_frame_reason: row.safe_frame_reason,
    }));

    // 6. Generate (DR S3: pass allMessagesWithIds for evidence linking)
    await generateGfkEssenceCard(
      adminClient,
      roomId,
      triggerPhase,
      privateMessagesA,
      privateMessagesB,
      sharedMessages,
      languageA,
      languageB,
      previousCards,
      allMessagesWithIds,
    );
  } catch (error) {
    console.error('GFK essence trigger orchestration failed:', error);
    captureException(error, { functionName: 'triggerGfkEssenceGeneration', extra: { roomId, triggerPhase } });
  }
}

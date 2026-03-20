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
  buildEssenceExtractionPrompt,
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

export function formatEssenceContext(essenceJson: string, label: string, lang: SupportedLanguage = 'de'): string {
  try {
    const parsed = JSON.parse(essenceJson) as { needs?: unknown; summary?: unknown; hot_topics?: unknown };
    const lines: string[] = [`[${label}]`];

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

    const essenceJson = await callLLM(buildEssenceExtractionPrompt(language), [{ role: 'user', content: userMsgs }], 0.2, 300);
    const parsed = JSON.parse(essenceJson) as Record<string, unknown>;

    for (const kind of ['needs', 'summary', 'hot_topics'] as const) {
      const value = asNonEmptyString(parsed[kind]);
      if (value) {
        await insertEssenceVersioned(adminClient, roomId, kind, value, userId);
      }
    }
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

    // 2. Fetch user messages from private threads
    const fetchUserMessages = async (threadId: string | undefined): Promise<string[]> => {
      if (!threadId) return [];
      const { data } = await adminClient
        .from('messages')
        .select('content')
        .eq('thread_id', threadId)
        .eq('sender_type', 'user')
        .order('created_at', { ascending: true })
        .limit(20);
      return ((data || []) as Array<{ content: string }>).map((row) => row.content);
    };

    const [privateMessagesA, privateMessagesB] = await Promise.all([
      fetchUserMessages(threadMap.get('private_a')),
      fetchUserMessages(threadMap.get('private_b')),
    ]);

    // 3. Fetch shared messages (all sender types for context)
    let sharedMessages: string[] = [];
    const sharedThreadId = threadMap.get('shared');
    if (sharedThreadId) {
      const { data } = await adminClient
        .from('messages')
        .select('sender_type, content')
        .eq('thread_id', sharedThreadId)
        .order('created_at', { ascending: true })
        .limit(20);
      sharedMessages = ((data || []) as Array<{ sender_type: string; content: string }>).map(
        (row) => `${row.sender_type === 'user' ? 'Participant' : 'Mediator'}: ${row.content}`,
      );
    }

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

    // 6. Generate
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
    );
  } catch (error) {
    console.error('GFK essence trigger orchestration failed:', error);
    captureException(error, { functionName: 'triggerGfkEssenceGeneration', extra: { roomId, triggerPhase } });
  }
}

// ============================================================
// DER DRITTE – Supabase Edge Function: /mediate (Router)
// ============================================================
// PROMPT ROUTING MATRIX:
// ┌──────────────────┬─────────────┬────────────────────────────┐
// │ room.status      │ thread.scope│ → Mode                     │
// ├──────────────────┼─────────────┼────────────────────────────┤
// │ waiting          │ private_*   │ PRIVATE_INTAKE             │
// │ private_phase    │ private_*   │ PRIVATE_PREPARE_SHARED     │
// │ ready_phase      │ private_*   │ PRIVATE_PREPARE_SHARED     │
// │ shared_active    │ private_*   │ PRIVATE_PREPARE_SHARED     │
// │ shared_active    │ shared      │ SHARED_BRIDGE / DEESCALATE │
// │ active (legacy)  │ shared      │ SHARED_BRIDGE / DEESCALATE │
// │ *                │ shared      │ 409 (not yet active)       │
// │ closed/paused    │ *           │ 403 (no access)            │
// └──────────────────┴─────────────┴────────────────────────────┘
//
// AUTH/VALIDATION: Extracted to middleware.ts
// SAFETY: Patterns + escalation in safety.ts
// LLM: Retry logic in llm.ts
// PROMPTS: private.ts, shared.ts, essence.ts
// ESSENCES: Legacy + GFK in essence-generator.ts
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { corsPreflightResponse, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { captureException } from '../_shared/sentry.ts';

import type {
  MediationMode,
  ThreadMessageRow,
  SupportedLanguage,
  SafetyAlertDelivery,
  MessageForTranslationRow,
  ParticipantWithLanguage,
  EssenceRow,
  RoomParticipantRow,
} from './types.ts';

import { callLLM, FORBIDDEN_OUTPUT, forbiddenOutputRetryNotice, extractRewrites } from './llm.ts';
import {
  checkSafetyPatterns,
  checkEscalation,
  getSafetyResponse,
  buildSafetyAlertPayload,
  deliverSafetyAlert,
  clipSafetyExcerpt,
} from './safety.ts';
import {
  buildPrivateBootstrapGreeting,
  buildPrivateIntakePrompt,
  buildPrivatePrepareSharedPrompt,
  buildTranslationPrompt,
} from './prompts/private.ts';
import {
  buildSharedBridgePrompt,
  buildDeescalateRewritePrompt,
  buildBilingualSharedBridgePrompt,
  buildBilingualDeescalatePrompt,
  LANGUAGE_LABELS,
  ESSENCE_LABELS,
  ERROR_MESSAGES,
} from './prompts/shared.ts';
import {
  getParticipantLanguages,
  isBilingual,
  formatEssenceContext,
  extractPrivateEssence,
  extractSharedEssence,
  extractPostConflictSummary,
  triggerGfkEssenceGeneration,
} from './essence-generator.ts';
import { authenticateRequest, validateRequest, isErrorResponse } from './middleware.ts';
import { isPrivateMode, selectMediationMode } from './routing.ts';

// ---- Main Handler ----

serve(async (req: Request) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    if (!isOriginAllowed(req)) {
      return jsonResponse(req, { error: ERROR_MESSAGES.de.originNotAllowed }, 403);
    }
    return corsPreflightResponse(req);
  }

  let language: SupportedLanguage = 'de';

  try {
    if (!isOriginAllowed(req)) {
      return jsonResponse(req, { error: ERROR_MESSAGES.de.originNotAllowed }, 403);
    }

    // Auth + validation + access checks (extracted to middleware.ts)
    const authCtx = authenticateRequest(req);
    if (authCtx instanceof Response) return authCtx;

    const validated = await validateRequest(req, authCtx);
    if (isErrorResponse(validated)) return validated;

    const { adminClient } = authCtx;
    const user = authCtx.user;
    const { room_id, thread_id, scope, action, messageText, messageIdToTranslate, participantRole } = validated;
    language = validated.language;

    // ---- Translation Action ----
    if (action === 'translate') {
      if (scope !== 'shared') {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].translationSharedOnly }, 400);
      }

      if (!messageIdToTranslate) {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].messageIdMissing }, 400);
      }

      const { data: messageToTranslate, error: translationMessageError } = await adminClient
        .from('messages')
        .select('id, thread_id, sender_type, sender_user_id, content')
        .eq('id', messageIdToTranslate)
        .eq('thread_id', thread_id)
        .maybeSingle();

      if (translationMessageError) {
        console.error('Translation message lookup failed:', translationMessageError);
      }

      const translationSource = messageToTranslate as MessageForTranslationRow | null;
      if (!translationSource) {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].messageNotFound }, 404);
      }

      if (translationSource.sender_type !== 'user') {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].userMessagesOnly }, 400);
      }

      if (translationSource.sender_user_id === user.id) {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].ownMessage }, 400);
      }

      const translatedMessage = await callLLM(
        buildTranslationPrompt(language),
        [{ role: 'user', content: translationSource.content }],
        0.2,
        400,
      );

      await adminClient.from('messages').insert({
        thread_id,
        sender_type: 'mediator',
        content: translatedMessage,
        target_user_id: user.id,
        metadata: {
          is_translation: true,
          source_message_id: messageIdToTranslate,
          language,
        },
      });

      return jsonResponse(req, {
        translation: translatedMessage,
        source_message_id: messageIdToTranslate,
      });
    }

    // ---- Private Bootstrap Action ----
    if (action === 'bootstrap_private') {
      if (scope !== 'private') {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].invalidAction }, 400);
      }

      const { data: existingMediatorMessage } = await adminClient
        .from('messages')
        .select('id, content')
        .eq('thread_id', thread_id)
        .eq('sender_type', 'mediator')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (existingMediatorMessage) {
        return jsonResponse(req, {
          bootstrapped: false,
          mediator_message: (existingMediatorMessage as { content: string }).content,
        });
      }

      const bootstrapMessage = buildPrivateBootstrapGreeting(language, participantRole);

      await adminClient.from('messages').insert({
        thread_id,
        sender_type: 'mediator',
        content: bootstrapMessage,
        metadata: {
          mode: 'PRIVATE_INTAKE',
          bootstrap: true,
          bootstrap_for_role: participantRole,
        },
      });

      return jsonResponse(req, {
        bootstrapped: true,
        mediator_message: bootstrapMessage,
      });
    }

    // ---- Manual Essence Generation Action ----
    if (action === 'generate_essence') {
      const participantLangs = await getParticipantLanguages(adminClient, room_id);
      const langA = participantLangs.userA?.language ?? language;
      const langB = participantLangs.userB?.language ?? language;

      await triggerGfkEssenceGeneration(adminClient, room_id, 'manual', langA, langB);

      return jsonResponse(req, {
        requested: true,
        trigger_phase: 'manual',
      });
    }

    // ---- Safety Check ----
    const matchedSafetyPattern = checkSafetyPatterns(messageText);
    if (matchedSafetyPattern) {
      const safetyResponse = getSafetyResponse(language);
      const messageExcerpt = clipSafetyExcerpt(messageText);
      let alertDelivery: SafetyAlertDelivery = 'skipped';
      let safetyIncidentId: string | null = null;
      const baseSafetyMetadata = {
        source: 'regex',
        escalation: 'hotline_referral',
      };

      const { data: safetyIncident, error: safetyIncidentError } = await adminClient
        .from('safety_incidents')
        .insert({
          room_id,
          thread_id,
          user_id: user.id,
          scope,
          language,
          matched_pattern: matchedSafetyPattern,
          message_excerpt: messageExcerpt,
          metadata: baseSafetyMetadata,
        })
        .select('id')
        .maybeSingle();

      if (safetyIncidentError) {
        console.error('Safety incident logging failed:', safetyIncidentError);
      } else {
        safetyIncidentId = (safetyIncident as { id: string } | null)?.id ?? null;

        if (safetyIncidentId) {
          const alertResult = await deliverSafetyAlert(
            buildSafetyAlertPayload({
              incidentId: safetyIncidentId,
              roomId: room_id,
              threadId: thread_id,
              userId: user.id,
              scope,
              language,
              matchedPattern: matchedSafetyPattern,
              messageExcerpt,
            }),
          );
          alertDelivery = alertResult.delivery;

          const safetyIncidentMetadata = {
            ...baseSafetyMetadata,
            alert_delivery: alertResult.delivery,
            alert_attempted_at: alertResult.attemptedAt,
            ...(alertResult.statusCode ? { alert_status_code: alertResult.statusCode } : {}),
            ...(alertResult.error ? { alert_error: alertResult.error } : {}),
          };

          const { error: safetyIncidentUpdateError } = await adminClient
            .from('safety_incidents')
            .update({
              metadata: safetyIncidentMetadata,
              alert_status: alertResult.delivery,
              alert_attempted_at: alertResult.attemptedAt,
              alert_response_code: alertResult.statusCode ?? null,
              alert_error: alertResult.error ?? null,
            })
            .eq('id', safetyIncidentId);

          if (safetyIncidentUpdateError) {
            console.error('Safety incident alert status update failed:', safetyIncidentUpdateError);
          }

          if (alertResult.delivery === 'skipped') {
            console.warn('Safety alert webhook not configured; incident logged only.');
          } else if (alertResult.delivery === 'failed') {
            console.error('Safety alert delivery failed:', alertResult.error ?? 'unknown_error');
          }
        }
      }

      // Store mediator safety message
      await adminClient.from('messages').insert({
        thread_id,
        sender_type: 'mediator',
        content: safetyResponse,
        metadata: {
          safety_flag: true,
          escalation: 'hotline_referral',
          matched_pattern: matchedSafetyPattern,
          alert_delivery: alertDelivery,
          ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
        },
      });

      return jsonResponse(req, {
        mediator_message: safetyResponse,
        safety_flag: true,
        escalation: 'hotline_referral',
        alert_delivery: alertDelivery,
        ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
      });
    }

    // ---- Escalation Detection ----
    const isEscalating = checkEscalation(messageText);

    // ---- Prompt Routing ----
    const routing = selectMediationMode({
      roomStatus: validated.roomStatus,
      scope,
      isEscalating,
      language,
    });
    if (!routing.ok) {
      return jsonResponse(
        req,
        {
          error: routing.error,
          ...(routing.mediatorMessage ? { mediator_message: routing.mediatorMessage } : {}),
        },
        routing.status,
      );
    }
    const mode: MediationMode = routing.mode;

    // ---- Load Recent Messages ----
    const { data: recentMessages } = await adminClient
      .from('messages')
      .select('*')
      .eq('thread_id', thread_id)
      .order('created_at', { ascending: false })
      .limit(12);

    const recentMessageRows = ((recentMessages || []) as ThreadMessageRow[]).filter((row) => row.metadata?.is_translation !== true);

    const lastMediatorMessage = recentMessageRows.find((row) => row.sender_type === 'mediator');
    const lastModeWasDeescalate = lastMediatorMessage?.metadata?.mode === 'DEESCALATE_REWRITE';

    const sharedMessageCount = recentMessageRows.length;

    const conversationMessages = [...recentMessageRows].reverse().map((row) => ({
      role: row.sender_type === 'user' ? 'user' : 'assistant',
      content: row.content,
    }));

    // ---- Participant Languages ----
    let participantLangs: {
      userA: ParticipantWithLanguage | null;
      userB: ParticipantWithLanguage | null;
    } = {
      userA: null,
      userB: null,
    };

    if (scope === 'shared') {
      participantLangs = await getParticipantLanguages(adminClient, room_id);
    }

    const bilingual = scope === 'shared' && isBilingual(participantLangs.userA, participantLangs.userB);

    const currentParticipant =
      participantLangs.userA?.user_id === user.id
        ? participantLangs.userA
        : participantLangs.userB?.user_id === user.id
          ? participantLangs.userB
          : null;

    const otherParticipant = currentParticipant === participantLangs.userA ? participantLangs.userB : participantLangs.userA;

    // ---- Essence Context for Shared Bridge ----
    let hasEssenceContext = false;
    if (mode === 'SHARED_BRIDGE') {
      const essenceLanguage: SupportedLanguage = bilingual ? 'en' : language;
      const essenceContextParts: string[] = [];

      // 1. GFK Essence Cards (preferred, structured context)
      const { data: gfkCards } = await adminClient
        .from('essence_cards')
        .select(
          'observation_person_a_lang, observation_person_b_lang, common_ground_person_a_lang, common_ground_person_b_lang, next_step_person_a_lang, next_step_person_b_lang',
        )
        .eq('room_id', room_id)
        .order('created_at', { ascending: false })
        .limit(3);

      if (gfkCards?.length) {
        const latestCard = gfkCards[0] as Record<string, string | null>;
        const langSuffix = bilingual ? 'person_a_lang' : essenceLanguage === 'de' ? 'person_a_lang' : 'person_b_lang';
        const observation = latestCard[`observation_${langSuffix}`] ?? latestCard.observation_person_a_lang;
        const commonGround = latestCard[`common_ground_${langSuffix}`] ?? latestCard.common_ground_person_a_lang;
        const nextStep = latestCard[`next_step_${langSuffix}`] ?? latestCard.next_step_person_a_lang;

        const gfkParts = [
          observation ? `Observation: ${observation}` : '',
          commonGround ? `Common Ground: ${commonGround}` : '',
          nextStep ? `Next Step: ${nextStep}` : '',
        ].filter(Boolean);

        if (gfkParts.length > 0) {
          essenceContextParts.push(`[GFK ESSENCE]\n${gfkParts.join('\n')}`);
        }
      }

      // 2. Legacy Essences (fallback / additional context)
      const { data: essences } = await adminClient
        .from('essences')
        .select('*')
        .eq('room_id', room_id)
        .order('version', { ascending: false });

      if (essences?.length) {
        let userAId = participantLangs.userA?.user_id ?? null;
        let userBId = participantLangs.userB?.user_id ?? null;

        if (!userAId || !userBId) {
          const { data: participants } = await adminClient.from('room_participants').select('user_id, role').eq('room_id', room_id);
          const participantRows = (participants || []) as RoomParticipantRow[];
          userAId = participantRows.find((participantRow) => participantRow.role === 'participant_a')?.user_id ?? null;
          userBId = participantRows.find((participantRow) => participantRow.role === 'participant_b')?.user_id ?? null;
        }

        if (userAId && userBId) {
          const essenceRows = essences as EssenceRow[];
          const essA = essenceRows.filter((essence) => essence.user_id === userAId);
          const essB = essenceRows.filter((essence) => essence.user_id === userBId);

          const legacyContext = [
            essA.length ? formatEssenceContext(essA[0].content, ESSENCE_LABELS[essenceLanguage].personA, essenceLanguage) : '',
            essB.length ? formatEssenceContext(essB[0].content, ESSENCE_LABELS[essenceLanguage].personB, essenceLanguage) : '',
          ]
            .filter(Boolean)
            .join('\n\n');

          if (legacyContext) {
            essenceContextParts.push(legacyContext);
          }
        }
      }

      // Inject combined essence context into conversation
      if (essenceContextParts.length > 0) {
        const essenceContextHeader = essenceLanguage === 'de' ? 'ESSENZ-KONTEXT' : 'ESSENCE CONTEXT';
        conversationMessages.unshift({
          role: 'user',
          content: `[${essenceContextHeader}]\n${essenceContextParts.join('\n\n')}`,
        });
        conversationMessages.splice(1, 0, {
          role: 'assistant',
          content: LANGUAGE_LABELS[essenceLanguage].acknowledge,
        });
        hasEssenceContext = true;
      }
    }

    // Append current message
    conversationMessages.push({ role: 'user', content: messageText });

    // ---- Single-Language Path ----
    const privateUserMessageCount = recentMessageRows.filter((row) => row.sender_type === 'user').length;

    if (!bilingual || !currentParticipant || !otherParticipant) {
      const systemPrompt =
        mode === 'PRIVATE_INTAKE'
          ? buildPrivateIntakePrompt(language)
          : mode === 'PRIVATE_PREPARE_SHARED' || mode === 'PRIVATE_CLARIFY'
            ? buildPrivatePrepareSharedPrompt(language, privateUserMessageCount)
            : mode === 'SHARED_BRIDGE'
              ? buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate)
              : buildDeescalateRewritePrompt(language);

      let mediatorMessage = await callLLM(
        systemPrompt,
        conversationMessages,
        mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5,
        mode === 'DEESCALATE_REWRITE' ? 200 : 400,
      );

      for (const pattern of FORBIDDEN_OUTPUT) {
        if (pattern.test(mediatorMessage)) {
          console.warn(`Output-Regelbruch: ${pattern.source}`);
          mediatorMessage = await callLLM(`${systemPrompt}\n\n${forbiddenOutputRetryNotice(language)}`, conversationMessages, 0.2, 400);
          break;
        }
      }

      const messageMetadata: Record<string, unknown> = { mode };
      if (mode === 'SHARED_BRIDGE' && hasEssenceContext) {
        messageMetadata.is_paraphrase = true;
      }

      await adminClient.from('messages').insert({
        thread_id,
        sender_type: 'mediator',
        content: mediatorMessage,
        metadata: messageMetadata,
      });

      // Essence extraction (non-blocking)
      if (isPrivateMode(mode)) {
        await extractPrivateEssence(adminClient, room_id, user.id, recentMessageRows, language);
      }

      if (scope === 'shared') {
        await extractSharedEssence(adminClient, room_id, recentMessageRows, messageText, mediatorMessage, mode, language);
      }

      if (scope === 'shared' && mode === 'DEESCALATE_REWRITE') {
        await extractPostConflictSummary(adminClient, room_id, recentMessageRows, messageText, mediatorMessage, language);
      }

      // GFK essence card generation (fire-and-forget, non-blocking for response)
      const gfkTriggerPhase: 'after_private' | 'after_shared' | null = isPrivateMode(mode)
        ? 'after_private'
        : scope === 'shared'
          ? 'after_shared'
          : null;

      if (gfkTriggerPhase) {
        // Resolve participant languages (may already be loaded for shared scope)
        const gfkLangs =
          participantLangs.userA && participantLangs.userB ? participantLangs : await getParticipantLanguages(adminClient, room_id);

        const langA = gfkLangs.userA?.language ?? language;
        const langB = gfkLangs.userB?.language ?? language;

        triggerGfkEssenceGeneration(adminClient, room_id, gfkTriggerPhase, langA, langB).catch((err) =>
          console.error('GFK essence generation (single-lang) failed:', err),
        );
      }

      return jsonResponse(req, {
        mediator_message: mediatorMessage,
        suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(mediatorMessage) : undefined,
      });
    }

    // ---- Bilingual Dual-Response Path ----
    const langCurrent = currentParticipant.language;
    const langOther = otherParticipant.language;

    const promptCurrent =
      mode === 'DEESCALATE_REWRITE'
        ? buildBilingualDeescalatePrompt(langCurrent, langCurrent)
        : buildBilingualSharedBridgePrompt(langCurrent, langOther, sharedMessageCount, lastModeWasDeescalate);

    const promptOther =
      mode === 'DEESCALATE_REWRITE'
        ? buildBilingualDeescalatePrompt(langOther, langCurrent)
        : buildBilingualSharedBridgePrompt(langOther, langCurrent, sharedMessageCount, lastModeWasDeescalate);

    const temperature = mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
    const maxTokens = mode === 'DEESCALATE_REWRITE' ? 200 : 400;

    const [responseCurrent, responseOther] = await Promise.all([
      callLLM(promptCurrent, conversationMessages, temperature, maxTokens),
      callLLM(promptOther, conversationMessages, temperature, maxTokens),
    ]);

    let validatedCurrent = responseCurrent;
    let validatedOther = responseOther;

    for (const pattern of FORBIDDEN_OUTPUT) {
      if (pattern.test(validatedCurrent)) {
        console.warn(`Output-Regelbruch (current): ${pattern.source}`);
        validatedCurrent = await callLLM(`${promptCurrent}\n\n${forbiddenOutputRetryNotice(langCurrent)}`, conversationMessages, 0.2, 400);
        break;
      }
    }

    for (const pattern of FORBIDDEN_OUTPUT) {
      if (pattern.test(validatedOther)) {
        console.warn(`Output-Regelbruch (other): ${pattern.source}`);
        validatedOther = await callLLM(`${promptOther}\n\n${forbiddenOutputRetryNotice(langOther)}`, conversationMessages, 0.2, 400);
        break;
      }
    }

    await adminClient.from('messages').insert([
      {
        thread_id,
        sender_type: 'mediator',
        content: validatedCurrent,
        target_user_id: currentParticipant.user_id,
        metadata: { mode, language: langCurrent, bilingual: true },
      },
      {
        thread_id,
        sender_type: 'mediator',
        content: validatedOther,
        target_user_id: otherParticipant.user_id,
        metadata: { mode, language: langOther, bilingual: true, is_paraphrase: true },
      },
    ]);

    // Bilingual essence extraction
    await extractSharedEssence(adminClient, room_id, recentMessageRows, messageText, validatedCurrent, mode, 'en');

    if (mode === 'DEESCALATE_REWRITE') {
      await extractPostConflictSummary(adminClient, room_id, recentMessageRows, messageText, validatedCurrent, 'en');
    }

    // GFK essence card generation (fire-and-forget)
    triggerGfkEssenceGeneration(adminClient, room_id, 'after_shared', langCurrent, langOther).catch((err) =>
      console.error('GFK essence generation (bilingual) failed:', err),
    );

    return jsonResponse(req, {
      mediator_message: validatedCurrent,
      suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(validatedCurrent) : undefined,
      bilingual: true,
    });
  } catch (error) {
    captureException(error, { functionName: 'mediate', extra: { language } });
    return jsonResponse(
      req,
      {
        error: ERROR_MESSAGES[language].internalError,
        mediator_message: ERROR_MESSAGES[language].internalErrorMessage,
      },
      500,
    );
  }
});

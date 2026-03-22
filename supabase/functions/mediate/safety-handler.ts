// ============================================================
// DER DRITTE – Safety Intervention Handler (v3: two-stage)
// ============================================================
// v3 introduces a two-stage safety gate:
//   Stage 1: Unambiguous regex patterns → immediate hotline_referral
//   Stage 2: Ambiguous regex patterns → LLM classifier → hotline_referral or pass-through
// This eliminates false positives like "ich will nicht mehr deine Projektmanagerin sein"
// while preserving instant response for genuine crisis signals.
// ============================================================

import { jsonResponse } from '../_shared/cors.ts';
import type { EdgeSupabaseClient, SafetyAlertDelivery, SafetyEscalation, SupportedLanguage } from './types.ts';
import {
  checkUnambiguousSafetyPatterns,
  checkAmbiguousSafetyPatterns,
  checkHighRiskPatterns,
  checkDistressPatterns,
  getSafetyResponse,
  getHighRiskReferralResponse,
  getDistressResponse,
  buildSafetyAlertPayload,
  deliverSafetyAlert,
  clipSafetyExcerpt,
} from './safety.ts';
import { classifyAmbiguousSafetyMatch, shouldEscalateFromClassification } from './safety-classifier.ts';
import { logMediationTurn } from './mediation-flow.ts';

/** Minimum number of user messages in the thread before distress_pause
 *  triggers. Early expressions of exhaustion or overwhelm are common when
 *  someone first enters mediation and are not crisis indicators. Acute
 *  safety (hotline_referral) and structural abuse (human_referral) are
 *  never gated. */
const DISTRESS_MIN_MESSAGE_COUNT = 3;

interface HandleSafetyIfNeededParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  userId: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  messageText: string;
  /** Number of user messages already in this thread (before current message). */
  userMessageCount?: number;
}

export async function handleSafetyIfNeeded(params: HandleSafetyIfNeededParams): Promise<Response | null> {
  const { req, adminClient, roomId, threadId, userId, scope, language, messageText, userMessageCount = 0 } = params;

  // ── Stage 1: Unambiguous safety patterns → immediate hotline_referral ──
  const unambiguousMatch = checkUnambiguousSafetyPatterns(messageText);

  // ── Stage 2: Ambiguous safety patterns → LLM classifier gate ──
  let ambiguousMatch: string | null = null;
  let ambiguousClassifiedAsCrisis = false;

  if (!unambiguousMatch) {
    ambiguousMatch = checkAmbiguousSafetyPatterns(messageText);

    if (ambiguousMatch) {
      // Run the LLM safety classifier to disambiguate
      const classification = await classifyAmbiguousSafetyMatch(messageText, ambiguousMatch);

      if (shouldEscalateFromClassification(classification)) {
        ambiguousClassifiedAsCrisis = true;
        // eslint-disable-next-line no-console
        console.info(
          `Ambiguous safety pattern "${ambiguousMatch}" classified as CRISIS ` +
            `(confidence=${classification.confidence}, reason="${classification.reason}")`,
        );
      } else {
        // Log the match but let the message through to normal mediation
        // eslint-disable-next-line no-console
        console.info(
          `Ambiguous safety pattern "${ambiguousMatch}" classified as NON-CRISIS ` +
            `(confidence=${classification.confidence}, reason="${classification.reason}"). ` +
            `Passing through to normal mediation.`,
        );

        // Log a soft safety incident for monitoring/analytics (no alert, no user-facing action)
        await adminClient
          .from('safety_incidents')
          .insert({
            room_id: roomId,
            thread_id: threadId,
            user_id: userId,
            scope,
            language,
            matched_pattern: ambiguousMatch,
            message_excerpt: clipSafetyExcerpt(messageText),
            metadata: {
              source: 'regex+llm_classifier',
              escalation: 'none',
              classifier_result: {
                crisis: classification.crisis,
                confidence: classification.confidence,
                reason: classification.reason,
              },
            },
            alert_status: 'skipped',
            alert_attempted_at: new Date().toISOString(),
          })
          .then(({ error }) => {
            if (error) console.error('Failed to log soft safety incident:', error);
          });

        // Return null → message flows through to normal mediation
        return null;
      }
    }
  }

  // ── Remaining checks: high-risk (structural abuse) and distress ──
  const matchedSafetyPattern = unambiguousMatch ?? (ambiguousClassifiedAsCrisis ? ambiguousMatch : null);
  const matchedHighRiskPattern = matchedSafetyPattern ? null : checkHighRiskPatterns(messageText);
  const rawDistressPattern = matchedSafetyPattern || matchedHighRiskPattern ? null : checkDistressPatterns(messageText);

  // Distress is context-dependent: in early messages (< DISTRESS_MIN_MESSAGE_COUNT),
  // expressions like "ich kann nicht mehr" are typical entry frustration and not a
  // crisis signal. We skip distress_pause in that case and let the normal mediation
  // flow handle it with empathy. Acute safety and structural abuse are never gated.
  const matchedDistressPattern = rawDistressPattern && userMessageCount >= DISTRESS_MIN_MESSAGE_COUNT ? rawDistressPattern : null;

  if (rawDistressPattern && userMessageCount < DISTRESS_MIN_MESSAGE_COUNT) {
    // eslint-disable-next-line no-console
    console.info(
      `Distress pattern matched ("${rawDistressPattern}") but suppressed: ` +
        `only ${userMessageCount} user message(s) in thread (min ${DISTRESS_MIN_MESSAGE_COUNT}).`,
    );
  }

  if (!matchedSafetyPattern && !matchedHighRiskPattern && !matchedDistressPattern) {
    return null;
  }

  const escalation: SafetyEscalation = matchedSafetyPattern
    ? 'hotline_referral'
    : matchedHighRiskPattern
      ? 'human_referral'
      : 'distress_pause';
  const matchedPattern = matchedSafetyPattern ?? matchedHighRiskPattern ?? matchedDistressPattern ?? 'unknown_pattern';
  const safetyResponse = matchedSafetyPattern
    ? getSafetyResponse(language)
    : matchedHighRiskPattern
      ? getHighRiskReferralResponse(language)
      : getDistressResponse(language);
  const shouldRaiseHotlineAlert = escalation === 'hotline_referral';
  const messageExcerpt = clipSafetyExcerpt(messageText);
  let alertDelivery: SafetyAlertDelivery = 'skipped';
  let safetyIncidentId: string | null = null;
  const baseSafetyMetadata = {
    source: ambiguousClassifiedAsCrisis ? 'regex+llm_classifier' : 'regex',
    escalation,
  };
  const alertAttemptedAt = shouldRaiseHotlineAlert ? null : new Date().toISOString();

  const { data: safetyIncident, error: safetyIncidentError } = await adminClient
    .from('safety_incidents')
    .insert({
      room_id: roomId,
      thread_id: threadId,
      user_id: userId,
      scope,
      language,
      matched_pattern: matchedPattern,
      message_excerpt: messageExcerpt,
      metadata: baseSafetyMetadata,
      alert_status: shouldRaiseHotlineAlert ? 'pending' : 'skipped',
      alert_attempted_at: alertAttemptedAt,
    })
    .select('id')
    .maybeSingle();

  if (safetyIncidentError) {
    console.error('Safety incident logging failed:', safetyIncidentError);
  } else {
    safetyIncidentId = (safetyIncident as { id: string } | null)?.id ?? null;

    if (safetyIncidentId && shouldRaiseHotlineAlert) {
      const alertResult = await deliverSafetyAlert(
        buildSafetyAlertPayload({
          incidentId: safetyIncidentId,
          roomId,
          threadId,
          userId,
          scope,
          language,
          matchedPattern,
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

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
    content: safetyResponse,
    metadata: {
      ...(shouldRaiseHotlineAlert ? { safety_flag: true } : {}),
      escalation,
      matched_pattern: matchedPattern,
      alert_delivery: alertDelivery,
      ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
    },
  });

  // Log safety short-circuit for structured turn tracking
  // Mode is not yet determined at safety-check time; use scope-based fallback
  logMediationTurn({
    room_id: roomId,
    scope,
    mode: scope === 'private' ? 'PRIVATE_INTAKE' : 'SHARED_BRIDGE',
    prompt_version: 'safety_short_circuit:v3.0',
    safety_flag: escalation,
    asymmetry_flag: 'none',
    essence_card_created: false,
  });

  return jsonResponse(req, {
    mediator_message: safetyResponse,
    ...(shouldRaiseHotlineAlert ? { safety_flag: true } : {}),
    escalation,
    alert_delivery: alertDelivery,
    ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
  });
}

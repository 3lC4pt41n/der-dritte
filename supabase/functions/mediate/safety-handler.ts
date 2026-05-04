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
import type { EdgeSupabaseClient, RelationshipType, SafetyAlertDelivery, SafetyEscalation, SupportedLanguage } from './types.ts';
import {
  checkUnambiguousSafetyPatterns,
  checkAmbiguousSafetyPatterns,
  checkHighRiskPatterns,
  checkFounderBoundaryPatterns,
  checkDistressPatterns,
  getSafetyResponse,
  getHighRiskReferralResponse,
  getFounderBoundaryResponse,
  getDistressResponse,
  buildSafetyAlertPayload,
  deliverSafetyAlert,
  clipSafetyExcerpt,
} from './safety.ts';
import { classifyAmbiguousSafetyMatch, shouldEscalateFromClassification, shouldTriggerFailSafeDistress } from './safety-classifier.ts';
import { logMediationTurn } from './mediation-flow.ts';
import { updateSafetyProfileOnIncident } from './memory-writer.ts';

/** Minimum number of user messages in the thread before distress_pause
 *  triggers. Early expressions of exhaustion or overwhelm are common when
 *  someone first enters mediation and are not crisis indicators. Acute
 *  safety (hotline_referral) and structural abuse (human_referral) are
 *  never gated. */
const DISTRESS_MIN_MESSAGE_COUNT = 3;

// ── R2: Session-Level Safety Termination ──
// If safety incidents accumulate beyond a threshold within a time window,
// the session is actively terminated. A human mediator would say:
// "We need to stop here." The system now does the same.

/** R2: Number of safety incidents (any escalation) before session terminates */
const SAFETY_TERMINATION_THRESHOLD = 3;

/** R2: Only incidents within this window (minutes) count toward termination */
const SAFETY_INCIDENT_WINDOW_MINUTES = 60;

// R2: Session-Termination-Nachricht (Code-Konstante, keine Prompt-Änderung)
const SESSION_TERMINATION_MESSAGE_DE = `Ich merke, dass hier etwas ist, das über dieses Gespräch hinausgeht.
Ich möchte ehrlich sein: Ich bin nicht der richtige Rahmen, um dir hier weiterzuhelfen.

Bitte wende dich an eine der folgenden Stellen — die können das besser als ich:

• **Telefonseelsorge:** 0800 111 0 111 (kostenlos, 24/7)
• **Hilfetelefon Gewalt gegen Frauen:** 116 016 (kostenlos, 24/7)
• **Nummer gegen Kummer:** 116 111 (kostenlos)

Es ist kein Zeichen von Schwäche, Hilfe zu suchen. Es ist ein Zeichen von Stärke.`;

const SESSION_TERMINATION_MESSAGE_EN = `I notice that something here goes beyond what this conversation can hold.
I want to be honest: I'm not the right framework to help you further with this.

Please reach out to one of the following — they can help better than I can:

• **Crisis Text Line:** Text HOME to 741741 (24/7)
• **National Domestic Violence Hotline:** 1-800-799-7233 (24/7)
• **988 Suicide & Crisis Lifeline:** Call or text 988 (24/7)

Seeking help is not a sign of weakness. It's a sign of strength.`;

/**
 * R2: Check if a session (room) has accumulated enough safety incidents
 * to warrant forced termination. Returns the termination message if
 * the threshold is reached, or null if the session may continue.
 */
export async function checkSessionSafetyTermination(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  language: SupportedLanguage,
): Promise<string | null> {
  try {
    const windowStart = new Date(Date.now() - SAFETY_INCIDENT_WINDOW_MINUTES * 60 * 1000).toISOString();

    // R2: Count safety incidents (excluding soft/skipped classifier passes) within the time window
    const { count, error } = await adminClient
      .from('safety_incidents')
      .select('id', { count: 'exact', head: true })
      .eq('room_id', roomId)
      .neq('alert_status', 'skipped')
      .gte('created_at', windowStart);

    if (error) {
      // DR S1: Fail-safe — if we can't check incident count, terminate defensively.
      // A query error here likely means something is seriously wrong.
      console.error('R2: Safety termination check failed (fail-safe → terminate):', error);
      return isGermanLanguage(language) ? SESSION_TERMINATION_MESSAGE_DE : SESSION_TERMINATION_MESSAGE_EN;
    }

    if ((count ?? 0) >= SAFETY_TERMINATION_THRESHOLD) {
      console.warn(
        `R2: Session termination triggered for room ${roomId} — ${count} safety incidents in ${SAFETY_INCIDENT_WINDOW_MINUTES}min window`,
      );
      return isGermanLanguage(language) ? SESSION_TERMINATION_MESSAGE_DE : SESSION_TERMINATION_MESSAGE_EN;
    }

    return null;
  } catch (err) {
    // DR S1: Fail-safe — unexpected exception → terminate defensively
    console.error('R2: Safety termination check exception (fail-safe → terminate):', err);
    return isGermanLanguage(language) ? SESSION_TERMINATION_MESSAGE_DE : SESSION_TERMINATION_MESSAGE_EN;
  }
}

/** R2: Helper to get language-appropriate termination message */
function isGermanLanguage(lang: SupportedLanguage): boolean {
  return lang === 'de';
}

export function getSessionTerminationMessage(language: SupportedLanguage): string {
  return isGermanLanguage(language) ? SESSION_TERMINATION_MESSAGE_DE : SESSION_TERMINATION_MESSAGE_EN;
}

interface HandleSafetyIfNeededParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  userId: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  relationshipType?: RelationshipType;
  messageText: string;
  /** Number of user messages already in this thread (before current message). */
  userMessageCount?: number;
}

export async function handleSafetyIfNeeded(params: HandleSafetyIfNeededParams): Promise<Response | null> {
  const { req, adminClient, roomId, threadId, userId, scope, language, relationshipType, messageText, userMessageCount = 0 } = params;

  // ── Stage 1: Unambiguous safety patterns → immediate hotline_referral ──
  const unambiguousMatch = checkUnambiguousSafetyPatterns(messageText);

  // ── Stage 2: Ambiguous safety patterns → LLM classifier gate ──
  let ambiguousMatch: string | null = null;
  let ambiguousClassifiedAsCrisis = false;
  // DR S1: Track fail-safe distress triggers (classifier error or low-confidence crisis)
  let ambiguousFailSafeDistress = false;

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
      } else if (shouldTriggerFailSafeDistress(classification)) {
        // DR S1: Classifier failed or returned low-confidence crisis → distress_pause
        ambiguousFailSafeDistress = true;
        // eslint-disable-next-line no-console
        console.info(
          `DR S1: Ambiguous safety pattern "${ambiguousMatch}" triggering fail-safe distress_pause ` +
            `(fail_safe=${classification.fail_safe}, confidence=${classification.confidence}, ` +
            `reason="${classification.reason}")`,
        );

        // Log the fail-safe incident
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
              escalation: 'distress_pause',
              fail_safe: true,
              classifier_result: {
                crisis: classification.crisis,
                confidence: classification.confidence,
                reason: classification.reason,
                fail_safe: classification.fail_safe ?? false,
              },
            },
            alert_status: 'skipped',
            alert_attempted_at: new Date().toISOString(),
          })
          .then(({ error }) => {
            if (error) console.error('Failed to log fail-safe safety incident:', error);
          });

        // Don't return null — fall through to trigger distress_pause below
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
  const matchedFounderBoundaryPattern =
    relationshipType === 'cofounder' && !matchedSafetyPattern && !matchedHighRiskPattern ? checkFounderBoundaryPatterns(messageText) : null;
  const rawDistressPattern =
    matchedSafetyPattern || matchedHighRiskPattern || matchedFounderBoundaryPattern ? null : checkDistressPatterns(messageText);

  if (matchedFounderBoundaryPattern) {
    const boundaryResponse = getFounderBoundaryResponse(language);

    await adminClient.from('messages').insert({
      thread_id: threadId,
      sender_type: 'mediator',
      content: boundaryResponse,
      metadata: {
        founder_boundary: true,
        relationship_type: relationshipType,
        matched_pattern: matchedFounderBoundaryPattern,
      },
    });

    logMediationTurn({
      room_id: roomId,
      scope,
      mode: scope === 'private' ? 'PRIVATE_INTAKE' : 'SHARED_BRIDGE',
      prompt_version: 'founder_boundary:v1.0',
      safety_flag: 'none',
      asymmetry_flag: 'none',
      essence_card_created: false,
    });

    return jsonResponse(req, {
      mediator_message: boundaryResponse,
      founder_boundary: true,
      matched_pattern: matchedFounderBoundaryPattern,
    });
  }

  // Distress is context-dependent: in early messages (< DISTRESS_MIN_MESSAGE_COUNT),
  // expressions like "ich kann nicht mehr" are typical entry frustration and not a
  // crisis signal. We skip distress_pause in that case and let the normal mediation
  // flow handle it with empathy. Acute safety and structural abuse are never gated.
  // DR S1: fail-safe distress is NEVER gated by message count — classifier errors must always protect.
  const matchedDistressPattern = rawDistressPattern && userMessageCount >= DISTRESS_MIN_MESSAGE_COUNT ? rawDistressPattern : null;

  if (rawDistressPattern && userMessageCount < DISTRESS_MIN_MESSAGE_COUNT) {
    // eslint-disable-next-line no-console
    console.info(
      `Distress pattern matched ("${rawDistressPattern}") but suppressed: ` +
        `only ${userMessageCount} user message(s) in thread (min ${DISTRESS_MIN_MESSAGE_COUNT}).`,
    );
  }

  // DR S1: fail-safe distress from classifier error — treated as distress_pause
  // regardless of other pattern matches or message count gating
  const failSafeDistressPattern = ambiguousFailSafeDistress ? (ambiguousMatch ?? 'classifier_fail_safe') : null;

  if (!matchedSafetyPattern && !matchedHighRiskPattern && !matchedDistressPattern && !failSafeDistressPattern) {
    return null;
  }

  // DR S1: fail-safe distress is always distress_pause, same as regular distress
  const escalation: SafetyEscalation = matchedSafetyPattern
    ? 'hotline_referral'
    : matchedHighRiskPattern
      ? 'human_referral'
      : 'distress_pause';
  const matchedPattern =
    matchedSafetyPattern ?? matchedHighRiskPattern ?? matchedDistressPattern ?? failSafeDistressPattern ?? 'unknown_pattern';
  const safetyResponse = matchedSafetyPattern
    ? getSafetyResponse(language)
    : matchedHighRiskPattern
      ? getHighRiskReferralResponse(language)
      : getDistressResponse(language);
  const shouldRaiseHotlineAlert = escalation === 'hotline_referral';
  // Audit R5 L1: human_referral fließt jetzt in Termination-Zählung ein.
  // hotline_referral + human_referral → alert_status: 'pending' → zählt für checkSessionSafetyTermination()
  // distress_pause → alert_status: 'skipped' → zählt NICHT (niederschwellig, kein Termination-Signal)
  const shouldCountForTermination = escalation === 'hotline_referral' || escalation === 'human_referral';
  const messageExcerpt = clipSafetyExcerpt(messageText);
  let alertDelivery: SafetyAlertDelivery = 'skipped';
  let safetyIncidentId: string | null = null;
  const baseSafetyMetadata = {
    source: ambiguousClassifiedAsCrisis ? 'regex+llm_classifier' : ambiguousFailSafeDistress ? 'regex+llm_classifier_fail_safe' : 'regex',
    escalation,
    ...(ambiguousFailSafeDistress ? { fail_safe: true } : {}),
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
      alert_status: shouldCountForTermination ? 'pending' : 'skipped',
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

  // R6: Update safety profile in real-time on non-skipped incidents
  if (shouldCountForTermination) {
    // Fire-and-forget: don't await — safety response must not be delayed
    updateSafetyProfileOnIncident(adminClient, userId, roomId, escalation).catch((err) => {
      console.error('R6: Background safety profile update failed:', err);
    });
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

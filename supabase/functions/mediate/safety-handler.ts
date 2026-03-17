// ============================================================
// DER DRITTE – Safety Intervention Handler
// ============================================================

import { jsonResponse } from '../_shared/cors.ts';
import type { EdgeSupabaseClient, SafetyAlertDelivery, SafetyEscalation, SupportedLanguage } from './types.ts';
import {
  checkSafetyPatterns,
  checkHighRiskPatterns,
  getSafetyResponse,
  getHighRiskReferralResponse,
  buildSafetyAlertPayload,
  deliverSafetyAlert,
  clipSafetyExcerpt,
} from './safety.ts';

interface HandleSafetyIfNeededParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  userId: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  messageText: string;
}

export async function handleSafetyIfNeeded(params: HandleSafetyIfNeededParams): Promise<Response | null> {
  const { req, adminClient, roomId, threadId, userId, scope, language, messageText } = params;
  const matchedSafetyPattern = checkSafetyPatterns(messageText);
  const matchedHighRiskPattern = matchedSafetyPattern ? null : checkHighRiskPatterns(messageText);

  if (!matchedSafetyPattern && !matchedHighRiskPattern) {
    return null;
  }

  const escalation: SafetyEscalation = matchedSafetyPattern ? 'hotline_referral' : 'human_referral';
  const matchedPattern = matchedSafetyPattern ?? matchedHighRiskPattern ?? 'unknown_pattern';
  const safetyResponse = matchedSafetyPattern ? getSafetyResponse(language) : getHighRiskReferralResponse(language);
  const shouldRaiseHotlineAlert = escalation === 'hotline_referral';
  const messageExcerpt = clipSafetyExcerpt(messageText);
  let alertDelivery: SafetyAlertDelivery = 'skipped';
  let safetyIncidentId: string | null = null;
  const baseSafetyMetadata = {
    source: 'regex',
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

  return jsonResponse(req, {
    mediator_message: safetyResponse,
    ...(shouldRaiseHotlineAlert ? { safety_flag: true } : {}),
    escalation,
    alert_delivery: alertDelivery,
    ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
  });
}

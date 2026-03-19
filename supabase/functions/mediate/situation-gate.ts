// ============================================================
// DER DRITTE – Situation-based Transition Gate
// ============================================================

import type {
  RelationshipType,
  SafetyEscalation,
  ThreadMessageRow,
  TransitionDecision,
  IntensityAssessment,
  IntensityLevel,
} from './types.ts';
import { countEscalationHits, checkEscalation } from './safety.ts';
import { buildUserCorpus, hasDeepProcessSignals, hasSelfClarificationSignals } from './stage-routing.ts';
import { INTENSITY_LEVEL_ORDER, RELATIONSHIP_PRESETS } from './relationship-presets.ts';

const ASYMMETRY_PATTERNS: Array<{ signal: string; pattern: RegExp }> = [
  { signal: 'power_imbalance', pattern: /\b(mobbing|kuendigung|abmahnung|mein chef|bullying|fired|hr|written up)\b/i },
  { signal: 'safety_control', pattern: /\b(angst|kontrolle|kontrolliert|ueberwacht|afraid|controlling|threatened)\b/i },
  { signal: 'financial_deception', pattern: /\b(betrug|konto|geld versteckt|hidden money|secret account|fraud)\b/i },
  { signal: 'sexualized_dynamics', pattern: /\b(sexuell|intimitaet|koerper|sexual|intimacy|body)\b/i },
  {
    signal: 'isolation',
    pattern:
      /\b(?:isolier(?:t|en)|abschott(?:en|et)|einsperr(?:en|t)|allein\s*gelassen|keine?\s*freund(?:e|innen)?\s*(?:mehr|treffen|sehen)|isolat(?:es?|ing|ed)|cut(?:s|ting)?\s*(?:me|off)\s*from|won'?t\s*let\s*me\s*(?:see|talk|go|leave))\b/i,
  },
  {
    signal: 'digital_control',
    pattern:
      /\b(?:(?:handy|telefon|nachrichten|passwort|standort)(?:\s+\w+){0,3}\s*(?:kontroll|check|liest|ueberwach|verlangt)|(?:liest|kontrolliert|ueberwacht|checkt|verlangt)(?:\s+\w+){0,3}\s*(?:handy|telefon|nachrichten|passwort|standort)|check(?:s|ing)?\s*(?:my|the)\s*(?:phone|messages|email|location)|reads?\s*(?:my|the)\s*(?:messages|email)|demands?\s*(?:my|the)\s*password|tracks?\s*(?:my|me|where))\b/i,
  },
  {
    signal: 'subtle_threats',
    pattern:
      /\b(?:droht?\s*mir|angedroht|drohung|wenn\s*(?:du|ich)\s*geh(?:st|e)\s*(?:dann|wirst)|threatens?|threat(?:ened|ening)?|if\s*you\s*leave\s*(?:i'?ll|then)|menace|menacer|minaccia(?:re|to)?)\b/i,
  },
];

export interface TransitionGateMessage {
  sender_type: string;
  content: string;
}

function mapScoreToIntensity(score: number): IntensityLevel {
  if (score >= 7) return 'critical';
  if (score >= 5) return 'high';
  if (score >= 3) return 'medium';
  return 'low';
}

function buildPromptOverrides(mode: TransitionDecision['mode'], level: IntensityLevel): TransitionDecision['prompt_overrides'] {
  if (mode === 'SAFE_FRAME_REFERRAL') {
    return { bridge_strategy: 'frame_only', max_tokens: 300, word_limit: 120 };
  }

  if (level === 'medium' || level === 'high') {
    return { bridge_strategy: 'two_step', max_tokens: 550, word_limit: 220 };
  }

  return { bridge_strategy: 'standard', max_tokens: 400, word_limit: 170 };
}

function meetsIntensityThreshold(level: IntensityLevel, threshold: IntensityLevel): boolean {
  return INTENSITY_LEVEL_ORDER[level] >= INTENSITY_LEVEL_ORDER[threshold];
}

function buildTransitionDecision(
  relationshipType: RelationshipType,
  privateUserMessageCount: number,
  assessment: IntensityAssessment,
): Pick<TransitionDecision, 'mode' | 'reason' | 'prompt_overrides'> {
  const preset = RELATIONSHIP_PRESETS[relationshipType];
  const reasonParts: string[] = [relationshipType, assessment.level];

  if (assessment.deep_process_active) reasonParts.push('deep_process');
  if (assessment.asymmetry_detected) reasonParts.push('asymmetry');
  if (assessment.escalation_trail_count > 0) reasonParts.push(`escalation:${assessment.escalation_trail_count}`);
  reasonParts.push(`private_turns:${privateUserMessageCount}`);

  if (meetsIntensityThreshold(assessment.level, preset.referralThreshold)) {
    return {
      mode: 'SAFE_FRAME_REFERRAL',
      reason: `${reasonParts.join('|')}|referral_threshold:${preset.referralThreshold}`,
      prompt_overrides: buildPromptOverrides('SAFE_FRAME_REFERRAL', assessment.level),
    };
  }

  if (assessment.level === 'high') {
    return {
      mode: 'ASYNC_SHARED',
      reason: `${reasonParts.join('|')}|shielded_async`,
      prompt_overrides: buildPromptOverrides('ASYNC_SHARED', assessment.level),
    };
  }

  if (assessment.level === 'medium') {
    const allowLive =
      !assessment.asymmetry_detected &&
      (relationshipType === 'work' || relationshipType === 'friends') &&
      preset.allowedSharedModes.includes('LIVE_SHARED');

    return {
      mode: allowLive ? 'LIVE_SHARED' : 'ASYNC_SHARED',
      reason: allowLive
        ? `${reasonParts.join('|')}|medium intensity, no asymmetry, non-intimate relationship`
        : `${reasonParts.join('|')}|medium intensity with asymmetry or intimate relationship`,
      prompt_overrides: buildPromptOverrides(allowLive ? 'LIVE_SHARED' : 'ASYNC_SHARED', assessment.level),
    };
  }

  const lowMode = preset.allowedSharedModes.includes('LIVE_SHARED') ? 'LIVE_SHARED' : 'ASYNC_SHARED';
  return {
    mode: lowMode,
    reason: lowMode === 'LIVE_SHARED' ? reasonParts.join('|') : `${reasonParts.join('|')}|live_not_allowed_for_relationship`,
    prompt_overrides: buildPromptOverrides(lowMode, assessment.level),
  };
}

function collectAsymmetrySignals(userCorpus: string): string[] {
  return ASYMMETRY_PATTERNS.filter(({ pattern }) => pattern.test(userCorpus))
    .map(({ signal }) => signal)
    .slice(0, 3);
}

export function assessIntensity(
  relationshipType: RelationshipType,
  recentMessages: TransitionGateMessage[],
  latestUserMessage: string,
): IntensityAssessment & { rawScore: number; weightedScore: number } {
  const recentRows: ThreadMessageRow[] = recentMessages
    .filter((message) => typeof message.content === 'string' && typeof message.sender_type === 'string')
    .map((message) => ({
      sender_type: message.sender_type === 'mediator' ? 'mediator' : 'user',
      content: message.content,
    }));

  const userCorpus = buildUserCorpus(recentRows, latestUserMessage);
  const deepProcessActive = hasDeepProcessSignals(userCorpus);
  const hasSelfClarification = hasSelfClarificationSignals(userCorpus);

  let rawScore = 0;
  const signals: string[] = [];

  if (deepProcessActive && !hasSelfClarification) {
    rawScore += 2;
    signals.push('deep_process_active');
  }

  const trailingMessages = recentRows
    .filter((row) => row.sender_type === 'user')
    .map((row) => row.content)
    .slice(-4);

  const currentEscalation = checkEscalation(latestUserMessage);
  const escalationTrailCount = countEscalationHits(trailingMessages);

  if (currentEscalation) {
    rawScore += 2;
    signals.push('current_escalation');
  }

  if (escalationTrailCount >= 3) {
    rawScore += 2;
    signals.push(`escalation_trail_${escalationTrailCount}`);
  } else if (escalationTrailCount >= 2) {
    rawScore += 1;
    signals.push(`escalation_trail_${escalationTrailCount}`);
  }

  const asymmetrySignals = collectAsymmetrySignals(userCorpus);
  rawScore += asymmetrySignals.length;
  signals.push(...asymmetrySignals);

  const weightedScore = Math.round(rawScore * RELATIONSHIP_PRESETS[relationshipType].intensityModifier);
  const level = mapScoreToIntensity(weightedScore);

  return {
    level,
    signals,
    deep_process_active: deepProcessActive && !hasSelfClarification,
    asymmetry_detected: asymmetrySignals.length > 0,
    escalation_trail_count: escalationTrailCount + (currentEscalation ? 1 : 0),
    rawScore,
    weightedScore,
  };
}

export function evaluateTransition(
  relationshipType: RelationshipType,
  recentMessages: TransitionGateMessage[],
  latestUserMessage: string,
  privateUserMessageCount: number,
  currentSafetyResult: SafetyEscalation | null,
): TransitionDecision | null {
  if (currentSafetyResult) {
    return null;
  }

  const assessment = assessIntensity(relationshipType, recentMessages, latestUserMessage);
  const transition = buildTransitionDecision(relationshipType, privateUserMessageCount, assessment);

  return {
    mode: transition.mode,
    reason: transition.reason,
    prompt_overrides: transition.prompt_overrides,
    intensity_assessment: assessment,
  };
}

export function transitionModePriority(mode: TransitionDecision['mode'] | null | undefined): number {
  if (mode === 'SAFE_FRAME_REFERRAL') return 3;
  if (mode === 'ASYNC_SHARED') return 2;
  if (mode === 'LIVE_SHARED') return 1;
  return 0;
}

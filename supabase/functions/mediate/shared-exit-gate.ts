import type { IntensityLevel, ThreadMessageRow } from './types.ts';
import { ESCALATION_PATTERNS } from './safety.ts';

export interface SharedExitAssessment {
  shouldExit: boolean;
  reason: 'stagnation' | 'escalation_loop' | 'referral_needed' | null;
  suggestedAction: 'pause' | 'referral' | 'continue';
}

export function evaluateSharedExit(
  sharedTurnCount: number,
  recentSharedMessages: ThreadMessageRow[],
  intensityLevel: IntensityLevel,
  hasConcreteStep: boolean,
): SharedExitAssessment {
  if (sharedTurnCount >= 6 && !hasConcreteStep) {
    return {
      shouldExit: true,
      reason: 'stagnation',
      suggestedAction: intensityLevel === 'high' ? 'referral' : 'pause',
    };
  }

  const recentUserTexts = recentSharedMessages
    .filter((message) => message.sender_type === 'user')
    .slice(0, 4)
    .map((message) => message.content);

  const escalationHits = recentUserTexts.filter((text) => ESCALATION_PATTERNS.some((pattern) => pattern.test(text))).length;

  if (escalationHits >= 3) {
    return {
      shouldExit: true,
      reason: 'escalation_loop',
      suggestedAction: 'pause',
    };
  }

  if (sharedTurnCount >= 8 && intensityLevel === 'high' && !hasConcreteStep) {
    return {
      shouldExit: true,
      reason: 'referral_needed',
      suggestedAction: 'referral',
    };
  }

  return { shouldExit: false, reason: null, suggestedAction: 'continue' };
}

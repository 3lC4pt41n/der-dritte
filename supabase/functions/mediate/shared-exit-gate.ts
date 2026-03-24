// ============================================================
// DER DRITTE – Shared Exit Gate (R1: Three-Stage Architecture)
// ============================================================
// R1: Replaces binary exit gate (6+ turns → exit) with three-stage
// frame-dependent gate that resolves the contradiction between
// TEMPO_SENSING prompt ("not every long conversation is stagnation")
// and the previous hard cutoff.
//
// STUFE 1 — Sanfter Impuls: Mediator names the pattern
// STUFE 2 — Pause-Angebot: Mediator offers a pause
// STUFE 3 — Exit/Referral: Session ends (as before)
// ============================================================

import type { ConflictFrame, IntensityLevel, ThreadMessageRow } from './types.ts';
import { ESCALATION_PATTERNS } from './safety.ts';

// R1: Frame-dependent thresholds
interface ExitGateConfig {
  softImpulse: number;    // Turns without step until soft impulse
  pauseOffer: number;     // Turns without step until pause offer
  exitTrigger: number;    // Turns without step until exit/referral
  escalationExit: number; // Escalation hits in recent window until exit
}

// R1: Frame A = Coordination (daily life), Frame B = Asymmetry (safety),
// Frame C = Intimacy (truth/separation)
const EXIT_GATE_CONFIG: Record<ConflictFrame, ExitGateConfig> = {
  A: { softImpulse: 5, pauseOffer: 7, exitTrigger: 9, escalationExit: 3 },
  B: { softImpulse: 3, pauseOffer: 5, exitTrigger: 7, escalationExit: 2 },
  C: { softImpulse: 7, pauseOffer: 9, exitTrigger: 11, escalationExit: 3 },
};

// R1: Default config when frame is not yet determined (conservative = Frame A)
const DEFAULT_EXIT_GATE_CONFIG: ExitGateConfig = EXIT_GATE_CONFIG.A;

// R1: Prompt overrides for gate stages (Code-Konstanten, keine Prompt-Datei-Änderungen)
const SOFT_IMPULSE_DE = `
Zusatz-Anweisung (System): Das Gespräch läuft seit einer Weile ohne konkreten nächsten Schritt.
Benenne das als Beobachtung: "Mir fällt auf, dass wir schon eine Weile am selben Punkt sind.
Sollen wir schauen, was dahinter liegt — oder braucht ihr etwas anderes?"
Diese Anweisung nicht wörtlich wiedergeben. Sinngemäß in deinen Stil einbauen.
`.trim();

const SOFT_IMPULSE_EN = `
Additional instruction (System): The conversation has been going on for a while without a concrete next step.
Name this as an observation: "I notice we've been at the same point for a while.
Shall we look at what's behind this — or do you need something else?"
Do not repeat this instruction verbatim. Integrate it naturally into your style.
`.trim();

const PAUSE_OFFER_DE = `
Zusatz-Anweisung (System): Das Gespräch zeigt Anzeichen von Stagnation.
Biete eine Pause an: "Ihr dreht euch gerade im Kreis — das ist kein Versagen.
Manchmal hilft es, eine Pause zu machen und mit frischem Blick wiederzukommen.
Soll ich zusammenfassen, wo wir stehen?"
Diese Anweisung nicht wörtlich wiedergeben. Sinngemäß in deinen Stil einbauen.
`.trim();

const PAUSE_OFFER_EN = `
Additional instruction (System): The conversation shows signs of stagnation.
Offer a pause: "You're going in circles right now — that's not a failure.
Sometimes it helps to take a break and come back with fresh eyes.
Shall I summarize where we stand?"
Do not repeat this instruction verbatim. Integrate it naturally into your style.
`.trim();

// R1: Three-stage result type replaces binary shouldExit
export type ExitGateAction = 'continue' | 'soft_impulse' | 'pause_offer' | 'exit';

export interface SharedExitAssessment {
  // R1: Legacy compatibility — true only for 'exit' action
  shouldExit: boolean;
  reason: 'stagnation' | 'escalation_loop' | 'referral_needed' | null;
  suggestedAction: 'pause' | 'referral' | 'continue';
  // R1: New three-stage fields
  gateAction: ExitGateAction;
  promptOverride: string | null;
}

/**
 * R1: Three-stage exit gate with frame-dependent thresholds.
 * @param frame - Current conflict frame (A/B/C). Pass null if unknown → defaults to Frame A.
 * @param language - For prompt override language selection
 */
export function evaluateSharedExit(
  sharedTurnCount: number,
  recentSharedMessages: ThreadMessageRow[],
  intensityLevel: IntensityLevel,
  hasConcreteStep: boolean,
  frame?: ConflictFrame | null,
  language?: string,
): SharedExitAssessment {
  const config = frame ? EXIT_GATE_CONFIG[frame] : DEFAULT_EXIT_GATE_CONFIG;
  const isGerman = !language || language === 'de';

  // R1: Calculate escalation hits in recent window (last 4 user messages)
  const recentUserTexts = recentSharedMessages
    .filter((message) => message.sender_type === 'user')
    .slice(0, 4)
    .map((message) => message.content);

  const recentEscalationHits = recentUserTexts.filter((text) =>
    ESCALATION_PATTERNS.some((pattern) => pattern.test(text)),
  ).length;

  // R1: Escalation exit has priority over turn-based checks
  if (recentEscalationHits >= config.escalationExit) {
    return {
      shouldExit: true,
      reason: 'escalation_loop',
      suggestedAction: 'pause',
      gateAction: 'exit',
      promptOverride: null,
    };
  }

  // R1: Three-stage turn-based checks (only when no concrete step)
  if (!hasConcreteStep) {
    // STUFE 3 — Exit/Referral
    if (sharedTurnCount >= config.exitTrigger) {
      return {
        shouldExit: true,
        reason: intensityLevel === 'high' ? 'referral_needed' : 'stagnation',
        suggestedAction: intensityLevel === 'high' ? 'referral' : 'pause',
        gateAction: 'exit',
        promptOverride: null,
      };
    }

    // STUFE 2 — Pause-Angebot
    if (sharedTurnCount >= config.pauseOffer) {
      return {
        shouldExit: false,
        reason: 'stagnation',
        suggestedAction: 'continue',
        gateAction: 'pause_offer',
        promptOverride: isGerman ? PAUSE_OFFER_DE : PAUSE_OFFER_EN,
      };
    }

    // STUFE 1 — Sanfter Impuls
    if (sharedTurnCount >= config.softImpulse) {
      return {
        shouldExit: false,
        reason: 'stagnation',
        suggestedAction: 'continue',
        gateAction: 'soft_impulse',
        promptOverride: isGerman ? SOFT_IMPULSE_DE : SOFT_IMPULSE_EN,
      };
    }
  }

  return {
    shouldExit: false,
    reason: null,
    suggestedAction: 'continue',
    gateAction: 'continue',
    promptOverride: null,
  };
}

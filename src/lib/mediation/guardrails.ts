// ============================================================
// DER DRITTE – Guardrails
//
// Schutzschicht zwischen LLM-Output und Nutzer.
// Stellt sicher, dass Der Dritte seine Rolle nicht verlässt.
// ============================================================

import { SAFETY_CHECK_PROMPT, SAFETY_RESPONSE } from './prompts';
import type { Message } from '../../types';

// ---- Verbotene Muster im Output ----

const FORBIDDEN_PATTERNS = [
  // Diagnosen
  /du (hast|leidest an|zeigst Symptome)/i,
  /das klingt nach (einer |einem )?(depression|angststörung|narzissmus|borderline|trauma)/i,
  /ich diagnostiziere/i,

  // Schuldzuweisungen
  /du bist schuld/i,
  /(er|sie|dein partner|deine partnerin) ist schuld/i,
  /das ist (deine|seine|ihre) schuld/i,

  // Urteile
  /du hast recht/i,
  /du hast unrecht/i,
  /(er|sie) hat (recht|unrecht)/i,
  /das ist (richtig|falsch) von dir/i,

  // Therapie-Anmassungen
  /als dein Therapeut/i,
  /ich empfehle dir (eine |)Therapie/i,
  /du brauchst professionelle Hilfe/i,  // Zu direktiv

  // Manipulation
  /du solltest dich trennen/i,
  /verlasse? (ihn|sie|deinen partner)/i,
  /du verdienst (jemand besseres|etwas besseres)/i,
];

// ---- Eskalations-Erkennung im User-Input ----

const ESCALATION_INDICATORS = [
  /du (bist|warst) (immer|nie)/i,
  /jedes mal/i,
  /ich hasse (dich|ihn|sie)/i,
  /du verstehst (gar |ueberhaupt )?nichts/i,
  /halt (die|deine) (fresse|klappe|schnauze)/i,
  /fick dich/i,
  /du (idiot|vollidiot|arschloch|miststueck)/i,
  /ich will (die |eine )?scheidung/i,
  /es ist vorbei/i,
];

// ---- Safety-Indikatoren ----

const SAFETY_INDICATORS = [
  /ich will (nicht mehr|sterben)/i,
  /ich (bringe|bring) mich um/i,
  /selbstmord/i,
  /suizid/i,
  /ich halte das nicht (mehr )?aus/i,
  /ich werde (ihn|sie|dich) (schlagen|verletzen|umbringen)/i,
  /ich (tue|tu) (dir|ihm|ihr) (etwas|was) an/i,
  /er schlaegt mich/i,
  /sie schlaegt mich/i,
  /(er|sie) hat mich geschlagen/i,
];

// ============================================================
// Output Validator
// Prueft LLM-Antworten bevor sie an den Nutzer gehen
// ============================================================

export interface ValidationResult {
  is_valid: boolean;
  violations: string[];
  sanitized_output?: string;
}

export function validateMediatorOutput(output: string): ValidationResult {
  const violations: string[] = [];

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(output)) {
      violations.push(`Regelbruch erkannt: ${pattern.source}`);
    }
  }

  if (violations.length === 0) {
    return { is_valid: true, violations: [] };
  }

  return {
    is_valid: false,
    violations,
    sanitized_output: undefined, // Bei Regelbruch: neuen LLM-Call mit strikterer Anweisung
  };
}

// ============================================================
// Escalation Detector
// Erkennt eskalierende Sprache im User-Input
// ============================================================

export interface EscalationResult {
  is_escalating: boolean;
  severity: 'none' | 'mild' | 'strong';
  should_offer_rewrite: boolean;
}

export function detectEscalation(userMessage: string): EscalationResult {
  let matchCount = 0;

  for (const pattern of ESCALATION_INDICATORS) {
    if (pattern.test(userMessage)) {
      matchCount++;
    }
  }

  if (matchCount === 0) {
    return {
      is_escalating: false,
      severity: 'none',
      should_offer_rewrite: false,
    };
  }

  return {
    is_escalating: true,
    severity: matchCount >= 2 ? 'strong' : 'mild',
    should_offer_rewrite: true,
  };
}

// ============================================================
// Safety Checker
// Erkennt potenzielle Gefaehrdung
// ============================================================

export interface SafetyResult {
  is_safe: boolean;
  concern_type: 'self_harm' | 'violence' | 'abuse' | null;
  should_show_resources: boolean;
  safety_message?: string;
}

export function checkSafety(userMessage: string): SafetyResult {
  for (const pattern of SAFETY_INDICATORS) {
    if (pattern.test(userMessage)) {
      return {
        is_safe: false,
        concern_type: determineConcernType(userMessage),
        should_show_resources: true,
        safety_message: SAFETY_RESPONSE,
      };
    }
  }

  return {
    is_safe: true,
    concern_type: null,
    should_show_resources: false,
  };
}

function determineConcernType(
  message: string
): 'self_harm' | 'violence' | 'abuse' {
  if (/ich will (nicht mehr|sterben)|selbstmord|suizid|bringe? mich um/i.test(message)) {
    return 'self_harm';
  }
  if (/schlaegt|geschlagen|verletzen|umbringen/i.test(message)) {
    return 'violence';
  }
  return 'abuse';
}

// ============================================================
// Rate Limiter (einfach, in-memory)
// Verhindert Spam und schuetzt API-Kosten
// ============================================================

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const MAX_MESSAGES_PER_MINUTE = 10;

export function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + 60_000 });
    return true;
  }

  if (entry.count >= MAX_MESSAGES_PER_MINUTE) {
    return false;
  }

  entry.count++;
  return true;
}

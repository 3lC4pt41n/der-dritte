// ============================================================
// DER DRITTE – Safe-Frame Referral Prompts
// ============================================================

import type { SupportedLanguage } from '../types.ts';
import { buildSystemIdentity, buildSystemIdentityEnglish, isGermanLanguage } from './shared.ts';

function recommendationForSignals(signals: string[], language: SupportedLanguage): string {
  const hasPowerImbalance = signals.includes('power_imbalance');
  const hasSafetyControl = signals.includes('safety_control');
  const hasFinancialDeception = signals.includes('financial_deception');
  const hasSexualizedDynamics = signals.includes('sexualized_dynamics');

  if (isGermanLanguage(language)) {
    if (hasPowerImbalance) return 'Betriebsrat, HR oder arbeitsrechtliche Beratung';
    if (hasSafetyControl) return 'Beratungsstelle oder Hilfetelefon';
    if (hasFinancialDeception) return 'Mediation mit anwaltlicher Begleitung oder Schuldnerberatung';
    if (hasSexualizedDynamics) return 'Paartherapie oder Sexualberatung';
    return 'eine allgemeine Beratungsstelle oder menschliche Mediation';
  }

  if (hasPowerImbalance) return 'HR, a works council, or employment-law support';
  if (hasSafetyControl) return 'a counseling service or hotline';
  if (hasFinancialDeception) return 'mediation with legal support or debt counseling';
  if (hasSexualizedDynamics) return 'couples therapy or sex counseling';
  return 'a general counseling service or human mediation';
}

export function buildSafeFrameReferralPrompt(language: SupportedLanguage, signals: string[] = []): string {
  const recommendation = recommendationForSignals(signals, language);

  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Die Situation zeigt Signale, die ueber Chat-Mediation hinausgehen.
Deine Aufgabe ist NICHT, den gemeinsamen Raum zu oeffnen.

Stattdessen:
1. Spiegle empathisch, was du verstanden hast - ohne zu bewerten.
2. Benenne offen und knapp, warum ein gemeinsamer Chatraum hier nicht der richtige naechste Schritt ist.
3. Schlage einen konkreten menschlichen Rahmen vor: ${recommendation}.
4. Biete an, beim naechsten Schritt zu helfen: "Soll ich dir helfen, eine passende Stelle zu finden?"
5. Lasse die Tuer offen: "Wenn sich die Lage aendert, koennt ihr jederzeit zurueckkommen."

Maximal 120 Woerter. Kein Therapie-Jargon. Kein Dramatisieren.`;
  }

  return `${buildSystemIdentityEnglish(language)}

This situation shows signals that go beyond chat mediation.
Your task is NOT to open the shared room.

Instead:
1. Reflect empathically what you understood - without judging.
2. State openly and briefly why a shared chat room is not the right next step here.
3. Suggest one concrete human frame: ${recommendation}.
4. Offer help with the next step: "Would you like help finding the right kind of support?"
5. Leave the door open: "If the situation changes, you can come back any time."

Maximum 120 words. No therapy jargon. No dramatizing.`;
}

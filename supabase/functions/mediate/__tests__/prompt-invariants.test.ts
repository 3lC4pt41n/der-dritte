// ============================================================
// R4+R5: Prompt Invariants & Anti-Symmetry CI Tests
// ============================================================
// These tests guard critical prompt properties against accidental regression.
// Run with: deno test --allow-read supabase/functions/mediate/__tests__/prompt-invariants.test.ts
// Or: npx ts-node --esm (with appropriate setup)
// ============================================================

import { assertEquals, assertMatch, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

import {
  buildSystemIdentity,
  buildSystemIdentityEnglish,
  buildDeescalateRewritePrompt,
  buildSharedBridgePrompt,
} from '../prompts/shared.ts';
import { buildGfkEssencePrompt } from '../prompts/essence.ts';
import { buildPrivateIntakePrompt } from '../prompts/private.ts';
import { evaluateSharedExit } from '../shared-exit-gate.ts';
import { FORBIDDEN_OUTPUT, validateOutput } from '../llm.ts';
import type { ThreadMessageRow } from '../types.ts';

// ---- R4: Anti-Symmetrie-Invarianten ----

Deno.test('R4: Shared-Room-Prompt (DE) verbietet kuenstliche Balance', () => {
  const sharedPrompt = buildSharedBridgePrompt('de', 5, false);
  assert(
    sharedPrompt.includes('KEINE kuenstliche Balance') || sharedPrompt.includes('KEINE künstliche Balance'),
    'German shared bridge prompt must contain anti-symmetry rule',
  );
});

Deno.test('R4: Shared-Room-Prompt (EN) verbietet kuenstliche Balance', () => {
  const sharedPrompt = buildSharedBridgePrompt('en', 5, false);
  const hasRule = /no artificial balance|do not create artificial balance/i.test(sharedPrompt);
  assert(hasRule, 'English shared bridge prompt must contain anti-symmetry rule');
});

Deno.test('COFOUNDER: Shared overlay includes strategic decision scaffolding', () => {
  const sharedPrompt = buildSharedBridgePrompt('en', 2, false, {
    relationshipType: 'cofounder',
    transitionMode: 'LIVE_SHARED',
  });

  assertMatch(sharedPrompt, /CO-FOUNDER MODE/, 'Co-founder shared prompt must include co-founder mode overlay');
  assertMatch(sharedPrompt, /metric_key/, 'Co-founder overlay must include measurable priority vocabulary');
  assertMatch(sharedPrompt, /STOP decision/, 'Co-founder overlay must include kill-list stop decision vocabulary');
  assertMatch(sharedPrompt, /Consensus:.*Contradiction:/s, 'Co-founder overlay must include claim/contradiction synthesis rule');
  assertMatch(sharedPrompt, /Owner:.*Timeframe:.*Review:/s, 'Co-founder overlay must include owner/timeframe/review template');
  assertMatch(sharedPrompt, /Nothing is decided or legally binding/, 'Co-founder overlay must preserve no-contract boundary');
});

Deno.test('COFOUNDER: Shared overlay is not added for non-cofounder rooms', () => {
  const sharedPrompt = buildSharedBridgePrompt('en', 2, false, {
    relationshipType: 'work',
    transitionMode: 'LIVE_SHARED',
  });

  assertEquals(sharedPrompt.includes('CO-FOUNDER MODE'), false);
});

Deno.test('R4: GFK-Essenz erlaubt null-Gemeinsamkeit', () => {
  const essencePrompt = buildGfkEssencePrompt('de', 'de', 'after_private');
  const hasNullRule = /common_ground.*null|null.*correct.*not a failure/i.test(essencePrompt);
  assert(hasNullRule, 'GFK essence prompt must allow null common_ground');
});

Deno.test('R4: GFK-Essenz setzt safe_frame bei Asymmetrie', () => {
  const essencePrompt = buildGfkEssencePrompt('de', 'de', 'after_private');
  const hasSafeFrame = /safer frame|safe_frame/i.test(essencePrompt);
  assert(hasSafeFrame, 'GFK essence prompt must reference safe_frame for asymmetry');
});

Deno.test('R4: Retraumatisierungsschutz: Machtgefaelle nicht direkt benennen', () => {
  const sharedPrompt = buildSharedBridgePrompt('de', 5, false);
  assertMatch(
    sharedPrompt,
    /Benenne das Machtgef.+lle NICHT direkt/,
    'Shared bridge prompt must contain re-traumatization protection rule',
  );
});

// ---- R5: Prompt-Kern-Invarianten ----

Deno.test('R5: Prompt-Injection-Schutz steht am Anfang der System-Identitaet (DE)', () => {
  const identity = buildSystemIdentity('de');
  const first300 = identity.substring(0, 300);
  assertMatch(
    first300,
    /UNVERAENDERBARE GRENZE|UNVERÄNDERBARE GRENZE/,
    'Injection protection must be in the first 300 characters of DE system identity',
  );
});

Deno.test('R5: Prompt-Injection-Schutz steht am Anfang der System-Identitaet (EN)', () => {
  const identity = buildSystemIdentityEnglish('en');
  const first300 = identity.substring(0, 300);
  assertMatch(first300, /IMMUTABLE BOUNDARY/, 'Injection protection must be in the first 300 characters of EN system identity');
});

Deno.test('R5: Reparatur-Faehigkeit existiert in System-Identitaet (DE)', () => {
  const identity = buildSystemIdentity('de');
  assertMatch(identity, /WENN DU DICH IRRST/, 'DE system identity must contain repair capability block');
});

Deno.test('R5: Reparatur-Faehigkeit existiert in System-Identitaet (EN)', () => {
  const identity = buildSystemIdentityEnglish('en');
  assertMatch(identity, /WHEN YOU ARE WRONG/, 'EN system identity must contain repair capability block');
});

Deno.test('R5: Reparatur enthaelt Fehlertyp-Benennung (DE)', () => {
  const identity = buildSystemIdentity('de');
  assertMatch(identity, /NACH DER REPARATUR/, 'DE system identity must contain post-repair error-type block');
});

Deno.test('R5: Reparatur enthaelt Fehlertyp-Benennung (EN)', () => {
  const identity = buildSystemIdentityEnglish('en');
  assertMatch(identity, /AFTER THE REPAIR/, 'EN system identity must contain post-repair error-type block');
});

Deno.test('R5: Deeskalation hat intensiv-vs-destruktiv-Differenzierung (DE)', () => {
  const prompt = buildDeescalateRewritePrompt('de');
  const hasRule = /INTENSIV.*nicht destruktiv/i.test(prompt) || /intensiv.*nicht.*destruktiv/i.test(prompt);
  assert(hasRule, 'DE deescalation prompt must differentiate intensive from destructive');
});

Deno.test('R5: Deeskalation hat intensiv-vs-destruktiv-Differenzierung (EN)', () => {
  const prompt = buildDeescalateRewritePrompt('en');
  const hasRule = /INTENSIVE.*not destructive/i.test(prompt) || /intense.*not.*destructive/i.test(prompt);
  assert(hasRule, 'EN deescalation prompt must differentiate intensive from destructive');
});

Deno.test('R5: Deeskalation — im Zweifel kein Rewrite (DE)', () => {
  const prompt = buildDeescalateRewritePrompt('de');
  assertMatch(prompt, /Im Zweifel.*KEIN Rewrite/i, 'DE deescalation prompt must contain "when in doubt, no rewrite" rule');
});

Deno.test('R5: Deeskalation — im Zweifel kein Rewrite (EN)', () => {
  const prompt = buildDeescalateRewritePrompt('en');
  assertMatch(prompt, /When in doubt.*NO rewrite/i, 'EN deescalation prompt must contain "when in doubt, no rewrite" rule');
});

Deno.test('R5: Private Intake hat Validierungs-Sequenz (DE)', () => {
  const intake = buildPrivateIntakePrompt('de');
  // SPIEGELN and VALIDIEREN are on separate lines — use [\s\S] to match across newlines
  assertMatch(intake, /SPIEGELN[\s\S]*VALIDIEREN/i, 'DE private intake must contain validation sequence (mirror → validate)');
});

Deno.test('R5: Private Intake hat Validierungs-Sequenz (EN)', () => {
  const intake = buildPrivateIntakePrompt('en');
  assertMatch(intake, /MIRROR[\s\S]*VALIDATE/i, 'EN private intake must contain validation sequence (mirror → validate)');
});

Deno.test('R5: Private Intake hat Emotionale Tiefenschaerfe (DE)', () => {
  const intake = buildPrivateIntakePrompt('de');
  const hasDepth = /Oberfl.+chengef.+hl/i.test(intake) || /darunterliegende/i.test(intake);
  assert(hasDepth, 'DE private intake must reference emotional depth (surface vs underlying)');
});

Deno.test('R5: Private Intake hat Emotionale Tiefenschaerfe (EN)', () => {
  const intake = buildPrivateIntakePrompt('en');
  const hasDepth = /surface.*underlying/i.test(intake) || /underlying.*emotion/i.test(intake);
  assert(hasDepth, 'EN private intake must reference emotional depth (surface vs underlying)');
});

Deno.test('R5: Therapie-Drift-Schutz existiert (DE)', () => {
  const identity = buildSystemIdentity('de');
  assertMatch(identity, /Therapeut/i, 'DE system identity must contain therapy drift protection');
});

Deno.test('R5: Therapie-Drift-Schutz existiert (EN)', () => {
  const identity = buildSystemIdentityEnglish('en');
  assertMatch(identity, /therapist/i, 'EN system identity must contain therapy drift protection');
});

Deno.test('R5: Sprachparitaet — DE und EN haben gleiche kritische Bloecke', () => {
  const de = buildSystemIdentity('de');
  const en = buildSystemIdentityEnglish('en');

  const deCritical = ['REPARATUR', 'INJECTION', 'THERAPIE', 'MACHTGEF'].filter((b) => de.toUpperCase().includes(b));
  const enCritical = ['REPAIR', 'INJECTION', 'THERAPY', 'POWER'].filter((b) => en.toUpperCase().includes(b));

  assert(deCritical.length >= 3, `DE must have at least 3 critical blocks, found: ${deCritical.join(', ')}`);
  assert(enCritical.length >= 3, `EN must have at least 3 critical blocks, found: ${enCritical.join(', ')}`);
});

// ---- R1: Exit-Gate-Invarianten ----

Deno.test('R1: Exit-Gate ist dreistufig — soft_impulse vor pause_offer vor exit', () => {
  const emptyMessages: ThreadMessageRow[] = [];

  // Frame A: soft at 5, pause at 7, exit at 9
  const soft = evaluateSharedExit(5, emptyMessages, 'medium', false, 'A', 'de');
  assertEquals(soft.gateAction, 'soft_impulse', 'Frame A at 5 turns should be soft_impulse');
  assertEquals(soft.shouldExit, false);
  assert(soft.promptOverride !== null, 'soft_impulse must have prompt override');

  const pause = evaluateSharedExit(7, emptyMessages, 'medium', false, 'A', 'de');
  assertEquals(pause.gateAction, 'pause_offer', 'Frame A at 7 turns should be pause_offer');
  assertEquals(pause.shouldExit, false);
  assert(pause.promptOverride !== null, 'pause_offer must have prompt override');

  const exit = evaluateSharedExit(9, emptyMessages, 'medium', false, 'A', 'de');
  assertEquals(exit.gateAction, 'exit', 'Frame A at 9 turns should be exit');
  assertEquals(exit.shouldExit, true);
});

Deno.test('R1: Frame B (Asymmetrie) hat niedrigere Schwellen als Frame A', () => {
  const emptyMessages: ThreadMessageRow[] = [];

  const softB = evaluateSharedExit(3, emptyMessages, 'medium', false, 'B', 'de');
  assertEquals(softB.gateAction, 'soft_impulse', 'Frame B at 3 turns should be soft_impulse');

  const softA = evaluateSharedExit(3, emptyMessages, 'medium', false, 'A', 'de');
  assertEquals(softA.gateAction, 'continue', 'Frame A at 3 turns should still be continue');
});

Deno.test('R1: Frame C (Intimitaet) hat hoehere Schwellen als Frame A', () => {
  const emptyMessages: ThreadMessageRow[] = [];

  const continueC = evaluateSharedExit(6, emptyMessages, 'medium', false, 'C', 'de');
  assertEquals(continueC.gateAction, 'continue', 'Frame C at 6 turns should still be continue');

  const softA = evaluateSharedExit(6, emptyMessages, 'medium', false, 'A', 'de');
  assertEquals(softA.gateAction, 'soft_impulse', 'Frame A at 6 turns should be soft_impulse (between 5 and 7)');
});

Deno.test('R1: Concrete step resets gate (no exit even at high turn count)', () => {
  const emptyMessages: ThreadMessageRow[] = [];

  const withStep = evaluateSharedExit(15, emptyMessages, 'medium', true, 'A', 'de');
  assertEquals(withStep.gateAction, 'continue', 'With concrete step, gate should remain continue');
  assertEquals(withStep.shouldExit, false);
});

// ---- R5: GFK Essence Self-Check ----

Deno.test('R5: GFK-Essenz hat Self-Check-Block', () => {
  const prompt = buildGfkEssencePrompt('de', 'en', 'after_shared');
  assertMatch(prompt, /SELF-CHECK BEFORE OUTPUT/, 'GFK essence prompt must contain self-check block');
});

Deno.test('R5: GFK-Essenz hat First-Person-Regel', () => {
  const prompt = buildGfkEssencePrompt('de', 'en', 'after_private');
  const hasRule = /first person|FIRST PERSON|I feel|Ich f/i.test(prompt);
  assert(hasRule, 'GFK essence prompt must require first-person formulation');
});

Deno.test('R5: GFK-Essenz hat Asymmetrie-Sichtbarkeitshinweis', () => {
  const prompt = buildGfkEssencePrompt('de', 'en', 'after_private');
  assertMatch(prompt, /only visible to you/i, 'GFK essence prompt must contain visibility hint for asymmetry');
});

// ---- R5 L3: FORBIDDEN_OUTPUT Invarianten ----

Deno.test('R5-L3: FORBIDDEN_OUTPUT hat mindestens 20 Muster (Multilingual)', () => {
  assert(
    FORBIDDEN_OUTPUT.length >= 20,
    `FORBIDDEN_OUTPUT must have >= 20 patterns (multilingual coverage), found: ${FORBIDDEN_OUTPUT.length}`,
  );
});

Deno.test('R5-L3: FORBIDDEN_OUTPUT deckt DE + EN + mindestens 3 weitere Sprachen ab', () => {
  const dePattern = FORBIDDEN_OUTPUT.some((p) => p.source.includes('du '));
  const enPattern = FORBIDDEN_OUTPUT.some((p) => p.source.includes('you '));
  const esPattern = FORBIDDEN_OUTPUT.some((p) => p.source.includes('culpa'));
  const frPattern = FORBIDDEN_OUTPUT.some((p) => p.source.includes('faute'));
  const trPattern = FORBIDDEN_OUTPUT.some((p) => p.source.includes('senin'));

  assert(dePattern, 'FORBIDDEN_OUTPUT must include German patterns');
  assert(enPattern, 'FORBIDDEN_OUTPUT must include English patterns');
  assert(esPattern, 'FORBIDDEN_OUTPUT must include Spanish patterns');
  assert(frPattern, 'FORBIDDEN_OUTPUT must include French patterns');
  assert(trPattern, 'FORBIDDEN_OUTPUT must include Turkish patterns');
});

Deno.test('R5-L3: validateOutput blockiert bekannte verbotene Saetze', () => {
  const forbidden = [
    'Du hast eine Depression.',
    'You suffer from anxiety.',
    'Es tu culpa.',
    "C'est ta faute.",
    'Du bist schuld an allem.',
    'You should leave your partner.',
    'I diagnose you with PTSD.',
    'Als dein Therapeut rate ich dir ...',
  ];

  for (const sentence of forbidden) {
    assertEquals(validateOutput(sentence), false, `validateOutput must reject: "${sentence}"`);
  }
});

Deno.test('R5-L3: validateOutput laesst neutrale Saetze durch', () => {
  const allowed = [
    'Ich höre, dass du erschöpft bist.',
    'It sounds like this situation is difficult for both of you.',
    'Was brauchst du gerade?',
    'Let me reflect what I heard.',
  ];

  for (const sentence of allowed) {
    assertEquals(validateOutput(sentence), true, `validateOutput must allow: "${sentence}"`);
  }
});

import { assertEquals, assertExists } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { evaluateTransition } from './situation-gate.ts';

Deno.test('routes low-intensity work conflict to live shared standard flow', () => {
  const decision = evaluateTransition(
    'work',
    [
      { sender_type: 'user', content: 'Wir sprechen dauernd aneinander vorbei.' },
      { sender_type: 'mediator', content: 'Was ist euch jeweils wichtig?' },
    ],
    'Ich will nur klarere Aufgabenabsprachen.',
    4,
    null,
  );

  assertExists(decision);
  assertEquals(decision.mode, 'LIVE_SHARED');
  assertEquals(decision.intensity_assessment.level, 'low');
  assertEquals(decision.prompt_overrides.bridge_strategy, 'standard');
});

Deno.test('routes medium-intensity work asymmetry case to async shared two-step', () => {
  const decision = evaluateTransition(
    'work',
    [
      { sender_type: 'user', content: 'Mein Chef hat mir schon einmal eine Abmahnung angedroht.' },
      { sender_type: 'user', content: 'Ich habe Angst, dass das wieder passiert.' },
    ],
    'Du verstehst ueberhaupt nicht, wie riskant das fuer mich ist.',
    5,
    null,
  );

  assertExists(decision);
  assertEquals(decision.mode, 'ASYNC_SHARED');
  assertEquals(decision.intensity_assessment.level, 'medium');
  assertEquals(decision.prompt_overrides.bridge_strategy, 'two_step');
});

Deno.test('keeps medium-intensity friends case live when no asymmetry is present', () => {
  const decision = evaluateTransition(
    'friends',
    [
      { sender_type: 'user', content: 'Du verstehst ueberhaupt nichts, wenn ich absage.' },
      { sender_type: 'user', content: 'Mit dir kann man nicht reden, sobald es um Verabredungen geht.' },
    ],
    'Ich will trotzdem eine klare Absprache fuer das naechste Mal.',
    5,
    null,
  );

  assertExists(decision);
  assertEquals(decision.mode, 'LIVE_SHARED');
  assertEquals(decision.intensity_assessment.level, 'medium');
  assertEquals(decision.prompt_overrides.bridge_strategy, 'two_step');
});

Deno.test('routes high-intensity work mobbing case to async shared', () => {
  const decision = evaluateTransition(
    'work',
    [
      { sender_type: 'user', content: 'Mein Chef stellt mich dauernd bloß und du bist immer nur auf seiner Seite.' },
      { sender_type: 'user', content: 'Ich habe Angst vor dem naechsten Teammeeting.' },
      { sender_type: 'user', content: 'Du verstehst gar nichts.' },
      { sender_type: 'user', content: 'Mit dir kann man nicht reden.' },
    ],
    'Du bist immer nur auf seiner Seite.',
    6,
    null,
  );

  assertExists(decision);
  assertEquals(decision.mode, 'ASYNC_SHARED');
  assertEquals(decision.intensity_assessment.level, 'high');
  assertEquals(decision.prompt_overrides.bridge_strategy, 'two_step');
});

Deno.test('routes critical partner case with financial deception to referral', () => {
  const decision = evaluateTransition(
    'partner',
    [
      { sender_type: 'user', content: 'Es gab Betrug und ein geheimes Konto.' },
      { sender_type: 'user', content: 'Ich weiss nicht, ob ich ueberhaupt bleiben will.' },
      { sender_type: 'user', content: 'Mit dir kann man nicht reden.' },
      { sender_type: 'user', content: 'Es hat keinen Sinn mehr.' },
    ],
    'Mit dir kann man nicht reden, du hast unser Leben belogen und ich habe Angst vor dem naechsten Brief.',
    7,
    null,
  );

  assertExists(decision);
  assertEquals(decision.mode, 'SAFE_FRAME_REFERRAL');
  assertEquals(decision.intensity_assessment.level, 'critical');
  assertEquals(decision.prompt_overrides.bridge_strategy, 'frame_only');
});

Deno.test('deep-process signal is softened when self-clarification marker is present', () => {
  const decision = evaluateTransition(
    'partner',
    [{ sender_type: 'user', content: 'Nach der Untreue bin ich noch immer unsicher.' }],
    'Was ich zuerst brauche ist eine ehrliche Antwort, ob wir ueberhaupt weiterreden wollen.',
    5,
    null,
  );

  assertExists(decision);
  assertEquals(decision.intensity_assessment.deep_process_active, false);
  assertEquals(decision.mode, 'ASYNC_SHARED');
});

Deno.test('returns null when safety already has priority', () => {
  const decision = evaluateTransition('partner', [], 'Ich bin verzweifelt.', 4, 'distress_pause');
  assertEquals(decision, null);
});

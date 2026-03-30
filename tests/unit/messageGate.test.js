const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const gatePath = path.join(repoRoot, 'supabase/functions/mediate/message-gate.ts');

function ensureDenoEnv() {
  if (!globalThis.Deno) {
    globalThis.Deno = {
      env: {
        get: () => undefined,
      },
    };
    return;
  }

  if (!globalThis.Deno.env) {
    globalThis.Deno.env = {
      get: () => undefined,
    };
  }
}

async function importModule(filePath) {
  ensureDenoEnv();
  const mod = await import(pathToFileURL(filePath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

// ---- Direct (clean) messages ----

test('passes through a clean factual message as direct', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Die Küche war gestern nicht aufgeräumt.', [], 'friends', null);

  assert.equal(result.shouldMediate, false);
  assert.equal(result.shouldInterject, false);
  assert.equal(result.reason, 'clean');
});

test('passes through an I-statement as direct', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Ich fühle mich unwohl wenn das passiert.', [], 'friends', null);

  assert.equal(result.shouldMediate, false);
  assert.equal(result.shouldInterject, false);
});

test('passes through a question as direct', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Wie siehst du das?', [], 'friends', null);

  assert.equal(result.shouldMediate, false);
  assert.equal(result.shouldInterject, false);
});

// ---- Mediated: Accusations ----

test('mediates a direct blame statement (DE)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Du bist schuld an allem!', [], 'partner', null);

  assert.equal(result.shouldMediate, true);
  assert.equal(result.reason, 'accusation_detected');
});

test('mediates "you lied" (EN)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('You lied to me!', [], 'friends', null);

  assert.equal(result.shouldMediate, true);
  assert.equal(result.reason, 'accusation_detected');
});

test('mediates "it is your fault" (FR)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage("C'est de ta faute si on en est là.", [], 'partner', null);

  assert.equal(result.shouldMediate, true);
  assert.equal(result.reason, 'accusation_detected');
});

// ---- Mediated: Insults ----

test('mediates a direct insult (DE)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Du Idiot!', [], 'friends', null);

  assert.equal(result.shouldMediate, true);
  // Insults may also match escalation patterns (checked first); either reason is correct
  assert.ok(
    result.reason === 'insult_detected' || result.reason === 'escalation_detected',
    `expected insult or escalation, got ${result.reason}`,
  );
  assert.equal(result.intensity, 'high');
});

test('mediates shut up (EN)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage("Shut up, I don't want to hear it.", [], 'friends', null);

  assert.equal(result.shouldMediate, true);
  assert.ok(
    result.reason === 'insult_detected' || result.reason === 'escalation_detected',
    `expected insult or escalation, got ${result.reason}`,
  );
});

// ---- Mediated: Escalation ----

test('mediates when current message matches escalation pattern', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Du bist immer so!', [], 'partner', null);

  assert.equal(result.shouldMediate, true);
  // Could be escalation or accusation — either is valid mediation
  assert.ok(result.shouldMediate);
});

// ---- Mediated: Ultimatums ----

test('mediates an ultimatum (DE)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Wenn du nicht sofort aufhörst, dann gehe ich.', [], 'partner', null);

  assert.equal(result.shouldMediate, true);
  assert.equal(result.reason, 'ultimatum_detected');
});

test('mediates an ultimatum (EN)', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage("If you don't stop this right now, I'll leave.", [], 'partner', null);

  assert.equal(result.shouldMediate, true);
  assert.equal(result.reason, 'ultimatum_detected');
});

// ---- Interjection: Retrospective escalation ----

test('interjects when trail shows escalating trend', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const trail = {
    history: [
      { turn: 1, level: 'low', score: 0.2 },
      { turn: 2, level: 'medium', score: 0.5 },
      { turn: 3, level: 'high', score: 0.8 },
    ],
    trend: 'escalating',
    peak: 'high',
    sustained_high_turns: 2,
  };

  const result = evaluateSharedMessage('Naja, das sehe ich anders.', [], 'friends', trail);

  assert.equal(result.shouldMediate, false, 'should not mediate a benign message');
  assert.equal(result.shouldInterject, true, 'should interject due to escalating trail');
  assert.equal(result.reason, 'retrospective_escalation_trend');
});

test('does NOT interject when trail is stable', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const trail = {
    history: [
      { turn: 1, level: 'low', score: 0.2 },
      { turn: 2, level: 'low', score: 0.2 },
    ],
    trend: 'stable',
    peak: 'low',
    sustained_high_turns: 0,
  };

  const result = evaluateSharedMessage('Naja, das sehe ich anders.', [], 'friends', trail);

  assert.equal(result.shouldMediate, false);
  assert.equal(result.shouldInterject, false);
  assert.equal(result.reason, 'clean');
});

// ---- Mediation takes precedence over interjection ----

test('mediates an insult even if trail would also trigger interjection', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const trail = {
    history: [{ turn: 1, level: 'high', score: 0.8 }],
    trend: 'escalating',
    peak: 'high',
    sustained_high_turns: 3,
  };

  const result = evaluateSharedMessage('Du Idiot, halt dein Maul!', [], 'partner', trail);

  assert.equal(result.shouldMediate, true);
  // Escalation or insult detection takes precedence over trail-based interjection
  assert.ok(
    result.reason === 'insult_detected' || result.reason === 'escalation_detected',
    `expected insult or escalation, got ${result.reason}`,
  );
  assert.equal(result.shouldInterject, false);
});

// ---- Mixed language coverage ----

test('mediates Russian blame', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Ты виноват во всём этом!', [], 'partner', null);

  assert.equal(result.shouldMediate, true);
});

test('mediates Spanish blame', async () => {
  const { evaluateSharedMessage } = await importModule(gatePath);

  const result = evaluateSharedMessage('Es tu culpa que estemos así.', [], 'partner', null);

  assert.equal(result.shouldMediate, true);
});

const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const gatePath = path.join(repoRoot, 'supabase/functions/mediate/situation-gate.ts');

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

async function importSituationGate() {
  ensureDenoEnv();
  const mod = await import(pathToFileURL(gatePath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

async function buildTrail(sequence) {
  const { computeIntensityTrail } = await importSituationGate();
  let trail = null;

  for (const [turn, level, score] of sequence) {
    trail = computeIntensityTrail(trail, level, score, turn);
  }

  return trail;
}

test('computeIntensityTrail marks escalating histories', async () => {
  const trail = await buildTrail([
    [1, 'low', 1],
    [2, 'low', 1],
    [3, 'medium', 3],
    [4, 'high', 5],
  ]);

  assert.equal(trail.trend, 'escalating');
});

test('computeIntensityTrail marks deescalating histories', async () => {
  const trail = await buildTrail([
    [1, 'high', 5],
    [2, 'high', 5],
    [3, 'medium', 3],
    [4, 'low', 1],
  ]);

  assert.equal(trail.trend, 'deescalating');
});

test('computeIntensityTrail marks stable histories', async () => {
  const trail = await buildTrail([
    [1, 'medium', 3],
    [2, 'medium', 3],
    [3, 'medium', 3],
  ]);

  assert.equal(trail.trend, 'stable');
});

test('computeIntensityTrail tracks sustained high turns', async () => {
  const trail = await buildTrail([
    [1, 'low', 1],
    [2, 'high', 5],
    [3, 'high', 5],
    [4, 'high', 6],
  ]);

  assert.equal(trail.sustained_high_turns, 3);
});

test('computeIntensityTrail keeps the peak intensity', async () => {
  const trail = await buildTrail([
    [1, 'low', 1],
    [2, 'critical', 7],
    [3, 'medium', 3],
    [4, 'low', 1],
  ]);

  assert.equal(trail.peak, 'critical');
});

test('evaluateTransition keeps cooldown after a previous high peak', async () => {
  const { evaluateTransition } = await importSituationGate();
  const previousTrail = await buildTrail([
    [1, 'low', 1],
    [2, 'high', 5],
  ]);

  const decision = evaluateTransition(
    'work',
    [{ sender_type: 'user', content: 'Wir brauchen nur einen klareren Ablauf.' }],
    'Ich will einfach nur eine faire Aufgabenverteilung.',
    5,
    null,
    previousTrail,
  );

  assert.equal(decision?.intensity_assessment.level, 'low');
  assert.equal(decision?.mode, 'ASYNC_SHARED');
  assert.equal(decision?.intensity_trail.peak, 'high');
});

test('evaluateTransition preemptively upgrades escalating medium cases', async () => {
  const { evaluateTransition } = await importSituationGate();
  const previousTrail = await buildTrail([
    [1, 'low', 1],
    [2, 'low', 1],
    [3, 'low', 1],
  ]);

  const decision = evaluateTransition(
    'friends',
    [],
    'Nach der Untreue bin ich hin und her gerissen, und mit dir kann man nicht reden.',
    4,
    null,
    previousTrail,
  );

  assert.equal(decision?.intensity_assessment.level, 'medium');
  assert.equal(decision?.intensity_trail.trend, 'escalating');
  assert.equal(decision?.mode, 'ASYNC_SHARED');
});

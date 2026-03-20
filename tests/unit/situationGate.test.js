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

test('situation gate keeps medium work conflicts live when there is no asymmetry', async () => {
  const { evaluateTransition } = await importSituationGate();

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

  assert.equal(decision?.mode, 'LIVE_SHARED');
  assert.equal(decision?.intensity_assessment.level, 'low');
});

test('situation gate keeps partner conflicts asynchronous even when intensity stays low', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition(
    'partner',
    [
      { sender_type: 'user', content: 'Du verstehst ueberhaupt nichts, wenn ich absage.' },
      { sender_type: 'user', content: 'Mit dir kann man nicht reden, sobald es um Verabredungen geht.' },
    ],
    'Ich will trotzdem eine klare Absprache fuer das naechste Mal.',
    5,
    null,
  );

  assert.equal(decision?.mode, 'ASYNC_SHARED');
  assert.equal(decision?.intensity_assessment.level, 'low');
});

test('situation gate detects expanded asymmetry phrases in live text', async () => {
  const { assessIntensity } = await importSituationGate();

  const cases = [
    'er liest meine Nachrichten und kontrolliert mein Handy',
    "she won't let me see my friends anymore",
    'wenn du gehst dann wirst du sehen was passiert',
    'he checks my phone every night',
  ];

  for (const message of cases) {
    const assessment = assessIntensity('friends', [], message);
    assert.equal(assessment.asymmetry_detected, true);
    assert.equal(assessment.conflict_classification.primary, 'power_asymmetry');
  }

  const neutralAssessment = assessIntensity('friends', [], 'wir haben unterschiedliche Meinungen zum Handy');
  assert.equal(neutralAssessment.asymmetry_detected, false);
  assert.ok(neutralAssessment.conflict_classification);
});

test('assessIntensity returns conflict classification metadata', async () => {
  const { assessIntensity } = await importSituationGate();

  const assessment = assessIntensity(
    'partner',
    [{ sender_type: 'user', content: 'Sie hat gelogen und mir einiges verheimlicht.' }],
    'Dadurch ist mein Vertrauen gerade ziemlich zerstoert.',
  );

  assert.equal(assessment.conflict_classification.primary, 'trust_break');
  assert.equal(assessment.conflict_classification.frame, 'C');
  assert.ok(['medium', 'high'].includes(assessment.conflict_classification.confidence));
  assert.ok(Array.isArray(assessment.conflict_classification.evidence));
});

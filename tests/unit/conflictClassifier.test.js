const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const gatePath = path.join(repoRoot, 'supabase/functions/mediate/situation-gate.ts');
const stageRoutingPath = path.join(repoRoot, 'supabase/functions/mediate/stage-routing.ts');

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

test('classifies pure coordination conflicts into Frame A', async () => {
  const { classifyConflict } = await importModule(gatePath);

  const classification = classifyConflict('Wer holt die Kinder ab? Wir haben keinen Plan fuer den Mittwoch.', []);

  assert.equal(classification.primary, 'coordination');
  assert.equal(classification.frame, 'A');
  assert.ok(['medium', 'high'].includes(classification.confidence));
});

test('classifies trust breaks into Frame C', async () => {
  const { classifyConflict } = await importModule(gatePath);

  const classification = classifyConflict('Sie hat gelogen. Hinter meinem Ruecken Schulden gemacht.', []);

  assert.equal(classification.primary, 'trust_break');
  assert.equal(classification.frame, 'C');
});

test('classifies resource constraints and enables structure surfacing', async () => {
  const [{ classifyConflict }, { buildSingleLanguagePrompt }] = await Promise.all([importModule(gatePath), importModule(stageRoutingPath)]);
  const classification = classifyConflict('Wir haben einfach keine Zeit. Beide ueberfordert. Keiner hilft uns.', []);

  assert.equal(classification.primary, 'resource_constraint');
  assert.equal(classification.frame, 'A');

  const promptResult = buildSingleLanguagePrompt({
    mode: 'PRIVATE_PREPARE_SHARED',
    language: 'de',
    relationshipType: 'friends',
    intensityLevel: 'medium',
    sharedMessageCount: 0,
    lastModeWasDeescalate: false,
    privateUserMessageCount: 4,
    recentMessages: [{ sender_type: 'user', content: 'Wir haben einfach keine Zeit.' }],
    latestUserMessage: 'Beide sind ueberfordert und niemand hilft.',
    conflictClassification: classification,
  });

  assert.equal(promptResult.structureSurfaced, true);
  assert.match(promptResult.prompt, /STRUKTURELLE EINSICHT/);
});

test('prefers power asymmetry when multiple asymmetry signals are present', async () => {
  const { classifyConflict } = await importModule(gatePath);

  const classification = classifyConflict('Er kontrolliert mein Handy und droht mir, wenn ich rausgehe.', [
    'digital_control',
    'subtle_threats',
  ]);

  assert.equal(classification.primary, 'power_asymmetry');
  assert.equal(classification.frame, 'B');
});

test('classifies life-design conflicts into Frame C', async () => {
  const { classifyConflict } = await importModule(gatePath);

  const classification = classifyConflict('Ich will Kinder, er nicht. Wir haben voellig verschiedene Zukunftsplaene.', []);

  assert.equal(classification.primary, 'life_design');
  assert.equal(classification.frame, 'C');
});

test('keeps expectation gaps ahead of pure coordination when both are present', async () => {
  const { classifyConflict } = await importModule(gatePath);

  const classification = classifyConflict('Fuer mich war klar, dass du dich um die Termine kuemmerst. Nie besprochen, ich weiss.', []);

  assert.equal(classification.primary, 'expectation_gap');
  assert.equal(classification.secondary, 'coordination');
});

test('falls back to low-confidence coordination for vague input', async () => {
  const { classifyConflict } = await importModule(gatePath);

  const classification = classifyConflict('Es laeuft halt nicht so gut gerade.', []);

  assert.equal(classification.primary, 'coordination');
  assert.equal(classification.confidence, 'low');
  assert.deepEqual(classification.evidence, []);
});

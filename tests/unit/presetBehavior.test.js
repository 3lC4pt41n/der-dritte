const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const situationGatePath = path.join(repoRoot, 'supabase/functions/mediate/situation-gate.ts');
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

async function importSituationGate() {
  ensureDenoEnv();
  const mod = await import(pathToFileURL(situationGatePath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

async function importStageRouting() {
  ensureDenoEnv();
  const mod = await import(pathToFileURL(stageRoutingPath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

function buildPromptInput(relationshipType, privateUserMessageCount, latestUserMessage = 'I want to understand what matters here.') {
  return {
    mode: 'PRIVATE_PREPARE_SHARED',
    language: 'en',
    relationshipType,
    intensityLevel: 'low',
    sharedMessageCount: 0,
    lastModeWasDeescalate: false,
    privateUserMessageCount,
    recentMessages: [{ sender_type: 'user', content: 'I want to understand this better.' }],
    latestUserMessage,
  };
}

test('preset behavior keeps partner sessions out of live shared even at low intensity', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition('partner', [], 'I want to understand what happened.', 5, null);

  assert.equal(decision.mode, 'ASYNC_SHARED');
  assert.equal(decision.intensity_assessment.level, 'low');
});

test('preset behavior allows work sessions into live shared at low intensity', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition('work', [], 'I want to understand what happened.', 3, null);

  assert.equal(decision.mode, 'LIVE_SHARED');
  assert.equal(decision.intensity_assessment.level, 'low');
});

test('preset behavior allows cofounder sessions into live shared at low intensity', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition('cofounder', [], 'I want to understand what happened.', 4, null);

  assert.equal(decision.mode, 'LIVE_SHARED');
  assert.equal(decision.intensity_assessment.level, 'low');
});

test('preset behavior enforces partner minPrivateMessages before prepare shared', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(buildPromptInput('partner', 4));

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

test('preset behavior enforces work minPrivateMessages threshold exactly', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const belowThreshold = buildSingleLanguagePrompt(buildPromptInput('work', 2));
  const atThreshold = buildSingleLanguagePrompt(buildPromptInput('work', 3));

  assert.equal(belowThreshold.effectiveMode, 'PRIVATE_INTAKE');
  assert.equal(atThreshold.effectiveMode, 'PRIVATE_PREPARE_SHARED');
});

test('preset behavior enforces cofounder minPrivateMessages threshold exactly', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const belowThreshold = buildSingleLanguagePrompt(buildPromptInput('cofounder', 3));
  const atThreshold = buildSingleLanguagePrompt(buildPromptInput('cofounder', 4));

  assert.equal(belowThreshold.effectiveMode, 'PRIVATE_INTAKE');
  assert.equal(atThreshold.effectiveMode, 'PRIVATE_PREPARE_SHARED');
});

test('preset behavior uses partner referral threshold at high intensity', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition(
    'partner',
    [
      { sender_type: 'user', content: 'Mit dir kann man nicht reden.' },
      { sender_type: 'user', content: 'Du verstehst ueberhaupt nichts und liest mein Handy.' },
    ],
    'Du verstehst ueberhaupt nichts, ich habe Angst und du kontrollierst mein Telefon.',
    5,
    null,
  );

  assert.equal(decision.intensity_assessment.level, 'high');
  assert.equal(decision.mode, 'SAFE_FRAME_REFERRAL');
});

test('preset behavior uses cofounder referral threshold at high intensity', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition(
    'cofounder',
    [
      { sender_type: 'user', content: 'Ich habe Angst und er kontrolliert mein Handy.' },
      { sender_type: 'user', content: 'Mit dir kann man nicht reden, er droht mir.' },
      { sender_type: 'user', content: 'Du verstehst ueberhaupt nichts und mein Co-Founder mobbt mich.' },
    ],
    'Du verstehst ueberhaupt nichts, mein Co-Founder kontrolliert alles und droht mir.',
    4,
    null,
  );

  assert.equal(decision.intensity_assessment.level, 'high');
  assert.equal(decision.mode, 'SAFE_FRAME_REFERRAL');
});

test('preset behavior keeps work sessions asynchronous at high intensity until critical', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition(
    'work',
    [
      { sender_type: 'user', content: 'Ich habe Angst und er kontrolliert mein Handy.' },
      { sender_type: 'user', content: 'Mit dir kann man nicht reden, er droht mir.' },
      { sender_type: 'user', content: 'Du verstehst ueberhaupt nichts und mein Chef mobbt mich.' },
    ],
    'Du verstehst ueberhaupt nichts, mein Chef kontrolliert alles und droht mir.',
    5,
    null,
  );

  assert.equal(decision.intensity_assessment.level, 'high');
  assert.equal(decision.mode, 'ASYNC_SHARED');
});

test('preset behavior lets family sessions stay live at low intensity', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition('family', [], 'I want to understand what happened.', 5, null);

  assert.equal(decision.mode, 'LIVE_SHARED');
  assert.equal(decision.intensity_assessment.level, 'low');
});

test('preset behavior routes family medium intensity asynchronously', async () => {
  const { evaluateTransition } = await importSituationGate();

  const decision = evaluateTransition(
    'family',
    [
      { sender_type: 'user', content: 'Mit dir kann man nicht reden.' },
      { sender_type: 'user', content: 'Du verstehst ueberhaupt nichts.' },
    ],
    'Du verstehst ueberhaupt nichts.',
    5,
    null,
  );

  assert.equal(decision.intensity_assessment.level, 'medium');
  assert.equal(decision.mode, 'ASYNC_SHARED');
});

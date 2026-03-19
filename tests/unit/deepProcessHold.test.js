const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const stageRoutingPath = path.join(repoRoot, 'supabase/functions/mediate/stage-routing.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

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

async function importStageRouting() {
  ensureDenoEnv();
  return import(pathToFileURL(stageRoutingPath).href);
}

function buildDeepHoldInput(language, latestUserMessage, escalationMessage) {
  return {
    mode: 'PRIVATE_PREPARE_SHARED',
    language,
    relationshipType: 'work',
    intensityLevel: 'low',
    sharedMessageCount: 0,
    lastModeWasDeescalate: false,
    privateUserMessageCount: 5,
    recentMessages: [
      { sender_type: 'user', content: escalationMessage },
      { sender_type: 'user', content: 'I am trying to sort this out.' },
    ],
    latestUserMessage,
  };
}

test('deep process hold keeps longer on betrayal, shame, intimacy, and separation topics', () => {
  const content = read(stageRoutingPath);

  assert.match(content, /DEEP_HOLD_TOPICS/);
  assert.match(content, /betrug|betrogen|verrat/i);
  assert.match(content, /shame|ashamed|humiliat/i);
  assert.match(content, /traicion|enga/i);
  assert.match(content, /trahison|tromp/i);
  assert.match(content, /tradimento|tradito/i);
  assert.match(content, /предательство|измен/i);
  assert.match(content, /privateUserMessageCount < preset\.deepProcessHoldThreshold/);
  assert.match(content, /hasStableWindow/);
  assert.match(content, /ESCALATION_PATTERNS/);
  assert.match(content, /buildRecentUserMessages/);
});

test('deep hold keeps Spanish shame topics in intake even after self-clarification', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(
    buildDeepHoldInput('es', 'Siento vergüenza por lo que pasó, pero lo que necesito es claridad.', 'no se puede hablar contigo'),
  );

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

test('deep hold keeps French betrayal topics in intake even after self-clarification', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(
    buildDeepHoldInput('fr', "La trahison m'a détruit, mais ce dont j'ai besoin c'est de la clarté.", 'on ne peut pas parler avec toi'),
  );

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

test('deep hold keeps Italian betrayal topics in intake when the window is unstable', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(
    buildDeepHoldInput('it', 'Il tradimento mi ha devastato. First thing I need is clarity.', 'non ha senso'),
  );

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

test('deep hold keeps Russian betrayal topics in intake when the window is unstable', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(
    buildDeepHoldInput('ru', 'Измена разрушила всё. First thing I need is clarity.', 'с тобой невозможно разговаривать'),
  );

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

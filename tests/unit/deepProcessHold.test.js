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
  const mod = await import(pathToFileURL(stageRoutingPath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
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
  assert.match(content, /\u043f\u0440\u0435\u0434\u0430\u0442\u0435\u043b\u044c\u0441\u0442\u0432\u043e|\u0438\u0437\u043c\u0435\u043d/i);
  assert.match(content, /privateUserMessageCount < preset\.deepProcessHoldThreshold/);
  assert.match(content, /hasStableWindow/);
  assert.match(content, /ESCALATION_PATTERNS/);
  assert.match(content, /buildRecentUserMessages/);
});

test('deep hold keeps Spanish shame topics in intake even after self-clarification', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(
    buildDeepHoldInput('es', 'Siento verg\u00fcenza por lo que pas\u00f3, pero lo que necesito es claridad.', 'no se puede hablar contigo'),
  );

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

test('deep hold keeps French betrayal topics in intake even after self-clarification', async () => {
  const { buildSingleLanguagePrompt } = await importStageRouting();

  const result = buildSingleLanguagePrompt(
    buildDeepHoldInput(
      'fr',
      "La trahison m'a d\u00e9truit, mais ce dont j'ai besoin c'est de la clart\u00e9.",
      'on ne peut pas parler avec toi',
    ),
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
    buildDeepHoldInput(
      'ru',
      '\u0418\u0437\u043c\u0435\u043d\u0430 \u0440\u0430\u0437\u0440\u0443\u0448\u0438\u043b\u0430 \u0432\u0441\u0451. First thing I need is clarity.',
      '\u0441 \u0442\u043e\u0431\u043e\u0439 \u043d\u0435\u0432\u043e\u0437\u043c\u043e\u0436\u043d\u043e \u0440\u0430\u0437\u0433\u043e\u0432\u0430\u0440\u0438\u0432\u0430\u0442\u044c',
    ),
  );

  assert.equal(result.effectiveMode, 'PRIVATE_INTAKE');
});

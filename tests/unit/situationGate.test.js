const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const gatePath = path.join(repoRoot, 'supabase/functions/mediate/situation-gate.ts');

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

async function importSituationGate() {
  ensureDenoEnv();
  const mod = await import(pathToFileURL(gatePath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

test('situation gate routes medium intensity asynchronously unless live is explicitly allowed', () => {
  const content = read(gatePath);

  assert.match(content, /assessment\.level === 'medium'/);
  assert.match(content, /!assessment\.asymmetry_detected/);
  assert.match(content, /\(relationshipType === 'work' \|\| relationshipType === 'friends'\)/);
  assert.match(content, /preset\.allowedSharedModes\.includes\('LIVE_SHARED'\)/);
  assert.match(content, /mode: allowLive \? 'LIVE_SHARED' : 'ASYNC_SHARED'/);
  assert.match(content, /referral_threshold:\$\{preset\.referralThreshold\}/);
  assert.match(content, /live_not_allowed_for_relationship/);
});

test('situation gate covers expanded asymmetry categories', () => {
  const content = read(gatePath);

  assert.match(content, /signal: 'isolation'/);
  assert.match(content, /signal: 'digital_control'/);
  assert.match(content, /signal: 'subtle_threats'/);
});

test('situation gate detects new asymmetry phrases in live text', async () => {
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
  }

  const neutralAssessment = assessIntensity('friends', [], 'wir haben unterschiedliche Meinungen zum Handy');
  assert.equal(neutralAssessment.asymmetry_detected, false);
});

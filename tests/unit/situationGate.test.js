const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const gatePath = path.join(repoRoot, 'supabase/functions/mediate/situation-gate.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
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

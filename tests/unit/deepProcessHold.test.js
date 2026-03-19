const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const stageRoutingPath = path.join(repoRoot, 'supabase/functions/mediate/stage-routing.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

test('deep process hold keeps longer on betrayal, shame, intimacy, and separation topics', () => {
  const content = read(stageRoutingPath);

  assert.match(content, /DEEP_HOLD_TOPICS/);
  assert.match(content, /betrug|betrogen|verrat/i);
  assert.match(content, /shame|ashamed|humiliat/i);
  assert.match(content, /privateUserMessageCount < preset\.deepProcessHoldThreshold/);
  assert.match(content, /hasStableWindow/);
  assert.match(content, /ESCALATION_PATTERNS/);
  assert.match(content, /buildRecentUserMessages/);
});

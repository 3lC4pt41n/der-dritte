const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const exitGatePath = path.join(repoRoot, 'supabase/functions/mediate/shared-exit-gate.ts');
const exitPromptsPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/shared-exit.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

test('shared exit gate defines stagnation, escalation loop, and referral thresholds', () => {
  const content = read(exitGatePath);

  assert.match(content, /sharedTurnCount >= 6 && !hasConcreteStep/);
  assert.match(content, /reason: 'stagnation'/);
  assert.match(content, /suggestedAction: intensityLevel === 'high' \? 'referral' : 'pause'/);
  assert.match(content, /escalationHits >= 3/);
  assert.match(content, /reason: 'escalation_loop'/);
  assert.match(content, /sharedTurnCount >= 8 && intensityLevel === 'high' && !hasConcreteStep/);
  assert.match(content, /reason: 'referral_needed'/);
});

test('shared exit prompts offer pause and human referral language', () => {
  const content = read(exitPromptsPath);

  assert.match(content, /Ihr dreht euch gerade im Kreis/i);
  assert.match(content, /You are going in circles right now/i);
  assert.match(content, /ein Chat allein nicht weiterkommt/i);
  assert.match(content, /a point where chat alone is not enough/i);
});

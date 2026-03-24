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

test('shared exit gate defines R1 three-stage frame-dependent thresholds', () => {
  const content = read(exitGatePath);

  // R1: Three-stage architecture with frame-dependent configs
  assert.match(content, /EXIT_GATE_CONFIG/, 'must define EXIT_GATE_CONFIG');
  assert.match(content, /softImpulse/, 'must define softImpulse threshold');
  assert.match(content, /pauseOffer/, 'must define pauseOffer threshold');
  assert.match(content, /exitTrigger/, 'must define exitTrigger threshold');
  assert.match(content, /escalationExit/, 'must define escalationExit threshold');

  // R1: Frame A/B/C configs present
  assert.match(content, /A:\s*\{/, 'must define Frame A config');
  assert.match(content, /B:\s*\{/, 'must define Frame B config');
  assert.match(content, /C:\s*\{/, 'must define Frame C config');

  // R1: Gate actions
  assert.match(content, /soft_impulse/, 'must return soft_impulse action');
  assert.match(content, /pause_offer/, 'must return pause_offer action');
  assert.match(content, /'exit'/, 'must return exit action');

  // R1: Escalation loop detection
  assert.match(content, /ESCALATION_PATTERNS/, 'must reference escalation patterns');
});

test('shared exit prompts offer pause and human referral language', () => {
  const content = read(exitPromptsPath);

  assert.match(content, /Ihr dreht euch gerade im Kreis/i);
  assert.match(content, /You are going in circles right now/i);
  assert.match(content, /ein Chat allein nicht weiterkommt/i);
  assert.match(content, /a point where chat alone is not enough/i);
});

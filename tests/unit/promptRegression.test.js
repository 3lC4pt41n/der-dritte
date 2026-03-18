const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const privatePromptPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/private.ts');
const sharedPromptPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/shared.ts');
const essencePromptPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/essence.ts');
const routingPath = path.join(repoRoot, 'supabase/functions/mediate/routing.ts');
const stageRoutingPath = path.join(repoRoot, 'supabase/functions/mediate/stage-routing.ts');
const safetyPath = path.join(repoRoot, 'supabase/functions/mediate/safety.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

test('private intake prompt keeps strict listening posture', () => {
  const content = read(privatePromptPath);

  assert.match(content, /KEINE Ich-Satz-Vorschlaege in dieser Phase/i);
  assert.match(content, /Do NOT mention the shared room/i);
  assert.match(content, /first 3 replies especially gentle/i);
  assert.match(content, /Die ersten 3 Antworten bleiben besonders langsam/i);
});

test('private prepare prompt keeps validation-before-transition rule', () => {
  const content = read(privatePromptPath);

  assert.match(content, /Validiere vorher kurz die Essenz/i);
  assert.match(content, /Only AFTER confirmation/i);
  assert.match(content, /Kein Druck, keine Countdowns/i);
  assert.match(content, /Noch keine Verdichtung, noch keine Ich-Satz-Vorschlaege, noch kein readiness framing/i);
  assert.match(content, /If shame, fear, withdrawal, or strong ambivalence are still present/i);
});

test('gfk essence prompt enforces concrete observation and one actionable next step', () => {
  const content = read(essencePromptPath);

  assert.match(content, /EXACTLY ONE small, immediately actionable step/i);
  assert.match(content, /Do not output multiple actions/i);
  assert.match(content, /BAD: "There is a communication problem\."/i);
  assert.match(content, /You should talk more\./i);
});

test('routing keeps shared gating and private stage mapping', () => {
  const content = read(routingPath);

  assert.match(content, /scope === 'shared'/);
  assert.match(content, /roomStatus !== 'shared_active' && roomStatus !== 'active'/);
  assert.match(content, /status:\s*409/);
  assert.match(content, /if \(roomStatus === 'waiting'\)/);
  assert.match(content, /privateUserMessageCount <= 2/);
  assert.match(content, /mode:\s*'PRIVATE_INTAKE'/);
  assert.match(content, /roomStatus === 'private_phase' \|\| roomStatus === 'ready_phase'/);
  assert.match(content, /mode:\s*'PRIVATE_PREPARE_SHARED'/);
});

test('stage routing guards readiness nudges when hesitation is present', () => {
  const content = read(stageRoutingPath);

  assert.match(content, /hesitationPatterns/);
  assert.match(content, /ich schaeme mich/i);
  assert.match(content, /privateUserMessageCount <= 2/);
  assert.match(content, /prompt: buildPrivateIntakePrompt\(language\), effectiveMode: 'PRIVATE_INTAKE'/);
});

test('shared prompt handles asymmetry and asks for one small next step', () => {
  const content = read(sharedPromptPath);

  assert.match(content, /Machtgefaelle, Demuetigung, Grenzverletzung/i);
  assert.match(content, /exactly one small, concrete next step/i);
  assert.match(content, /small, testable next step/i);
  assert.match(content, /slow the conversation down and name what safer frame is needed first/i);
});

test('deescalation prompt asks for exactly one quoted rewrite', () => {
  const content = read(sharedPromptPath);

  assert.match(content, /genau EINE Ich-Botschaft/i);
  assert.match(content, /double quotes/i);
  assert.match(content, /Do NOT offer a rewrite/i);
  assert.match(content, /moderating follow-up question/i);
});

test('safety flow includes high-risk human referral tier', () => {
  const content = read(safetyPath);

  assert.match(content, /HIGH_RISK_PATTERNS/);
  assert.match(content, /getHighRiskReferralResponse/);
  assert.match(content, /checkHighRiskPatterns/);
  assert.match(content, /safe human frame/i);
});

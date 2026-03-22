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

  assert.match(content, /KEINE Ich-Satz-Vorschl(?:ä|ae)ge in dieser Phase/i);
  assert.match(content, /Do NOT mention the shared room/i);
  assert.match(content, /first 3 replies especially gentle/i);
  assert.match(content, /Die ersten 3 Antworten bleiben besonders langsam/i);
  assert.match(content, /ASYMMETRIE-REGEL/i);
  assert.match(content, /HIGH INTENSITY DETECTED/i);
});

test('private prepare prompt keeps validation-before-transition rule', () => {
  const content = read(privatePromptPath);

  assert.match(content, /Validiere vorher kurz die Essenz/i);
  assert.match(content, /PRUEFE vor jedem Ich-Satz stillschweigend/i);
  assert.match(content, /KEINE vorschnelle Shared-Room-Vorbereitung/i);
  assert.match(content, /Only AFTER confirmation/i);
  assert.match(content, /Kein Druck, keine Countdowns/i);
  assert.match(content, /Noch keine Verdichtung, noch keine Ich-Satz-Vorschl(?:ä|ae)ge, noch kein readiness framing/i);
  assert.match(content, /If shame, fear, withdrawal, or strong ambivalence are still present/i);
});

test('gfk essence prompt enforces concrete observation and one actionable next step', () => {
  const content = read(essencePromptPath);

  assert.match(content, /EXACTLY ONE small, immediately actionable step/i);
  assert.match(content, /Do not output multiple actions/i);
  assert.match(content, /safe_frame_reason/i);
  assert.match(content, /BAD: "There is a communication problem\."/i);
  assert.match(content, /You should talk more\./i);
  assert.match(content, /common_ground may be null/i);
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
  assert.match(content, /SELF_CLARIFICATION_PATTERNS/);
  assert.match(content, /DEEP_HOLD_TOPICS/);
  assert.match(content, /deepProcessHoldThreshold/);
  assert.match(content, /ich schaeme mich/i);
  assert.match(content, /hasSelfClarificationSignals/);
  assert.match(content, /hasStableWindow/);
  assert.match(content, /prompt:\s*buildPrivateIntakePrompt\(language, intensityLevel, preset\.privateWordLimit\)/);
  assert.match(content, /effectiveMode:\s*'PRIVATE_INTAKE'/);
  assert.match(content, /structureSurfaced:\s*false/);
});

test('shared prompt handles asymmetry and asks for one small next step', () => {
  const content = read(sharedPromptPath);

  assert.match(content, /Machtgef(?:ä|ae)lle, Dem(?:ü|ue)tigung, Grenzverletzung/i);
  assert.match(content, /UEBERGREIFENDE ASYMMETRIE-REGEL/i);
  assert.match(content, /FRAME-SPEZIFISCHE ENDPUNKTE/i);
  assert.match(content, /professioneller Rahmen vorrangig/i);
  assert.match(content, /zweistufig fuehren/i);
  assert.match(content, /SHIELDED ASYNC - HOHE INTENSITAET/i);
  assert.match(content, /<!-- step:true -->/i);
  assert.match(content, /Formulate exactly one small, testable next step/i);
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
  assert.match(content, /countEscalationHits/);
  assert.match(content, /safe human frame/i);
});

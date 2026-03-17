const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const privatePromptPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/private.ts');
const essencePromptPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/essence.ts');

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
  assert.match(content, /ohne Druck, ohne Countdown/i);
});

test('gfk essence prompt enforces concrete observation and one actionable next step', () => {
  const content = read(essencePromptPath);

  assert.match(content, /EXACTLY ONE small, immediately actionable step/i);
  assert.match(content, /Do not output multiple actions/i);
  assert.match(content, /BAD: "There is a communication problem\."/i);
  assert.match(content, /You should talk more\./i);
});

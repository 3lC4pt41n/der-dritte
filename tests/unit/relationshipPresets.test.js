const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const presetsPath = path.join(repoRoot, 'supabase/functions/mediate/relationship-presets.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

test('relationship presets define routing and prompt defaults per context', () => {
  const content = read(presetsPath);

  assert.match(content, /cofounder:\s*{[\s\S]*minPrivateMessages:\s*4/);
  assert.match(content, /cofounder:\s*{[\s\S]*referralThreshold:\s*'high'/);
  assert.match(content, /cofounder:\s*{[\s\S]*privateWordLimit:\s*130/);
  assert.match(content, /work:\s*{[\s\S]*minPrivateMessages:\s*3/);
  assert.match(content, /friends:\s*{[\s\S]*deepProcessHoldThreshold:\s*5/);
  assert.match(content, /partner:\s*{[\s\S]*referralThreshold:\s*'high'/);
  assert.match(content, /partner:\s*{[\s\S]*allowedSharedModes:\s*\['ASYNC_SHARED'\]/);
  assert.match(content, /family:\s*{[\s\S]*privateWordLimit:\s*130/);
  assert.match(content, /intensityModifier:\s*0\.8/);
});

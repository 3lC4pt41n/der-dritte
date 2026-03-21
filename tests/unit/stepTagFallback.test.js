const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '..', '..');
const mediationFlowPath = path.join(repoRoot, 'supabase/functions/mediate/mediation-flow.ts');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

test('step tag fallback defaults to true when the marker is missing', () => {
  const content = read(mediationFlowPath);

  assert.match(content, /extractConcreteStepMarker\(lastMediatorMessage\.content\)\.hasConcreteStep \?\? true/);
  assert.match(
    content,
    /hasConcreteStep:\s*effectiveMode === 'SHARED_BRIDGE' \? \(llmFallbackUsed \? false : \(hasConcreteStep \?\? true\)\) : undefined/,
  );
  assert.match(
    content,
    /const hasConcreteStep = llmFallbackUsed \? false : \(parsedCurrent\.hasConcreteStep \?\? parsedOther\.hasConcreteStep \?\? true\)/,
  );
});

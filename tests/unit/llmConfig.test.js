const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const llmPath = path.join(repoRoot, 'supabase/functions/mediate/llm.ts');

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

async function importModule(filePath) {
  ensureDenoEnv();
  const mod = await import(pathToFileURL(filePath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

test('normalizeModel falls back from gpt-5.4 snapshot names to the documented gpt-5.4 alias', async () => {
  const { normalizeModel } = await importModule(llmPath);

  assert.equal(normalizeModel(undefined), 'gpt-5.4');
  assert.equal(normalizeModel(''), 'gpt-5.4');
  assert.equal(normalizeModel('gpt-5.4'), 'gpt-5.4');
  assert.equal(normalizeModel('gpt-5.4-2026-03-05'), 'gpt-5.4');
  assert.equal(normalizeModel('gpt-5.1'), 'gpt-5.1');
});

test('buildResponsesInput preserves assistant phase for GPT-5.4 conversation replay', async () => {
  const { buildResponsesInput } = await importModule(llmPath);

  const input = buildResponsesInput([
    { role: 'user', content: 'Ich brauche Hilfe.' },
    { role: 'assistant', content: 'Erzaehl mir mehr.', phase: 'final_answer' },
  ]);

  assert.deepEqual(input, [
    { role: 'user', content: 'Ich brauche Hilfe.' },
    { role: 'assistant', content: 'Erzaehl mir mehr.', phase: 'final_answer' },
  ]);
});

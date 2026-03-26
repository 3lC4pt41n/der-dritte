const assert = require('node:assert/strict');
const test = require('node:test');

async function importModule(path) {
  const module = await import(path);
  return module.default ?? module;
}

test('uses explicit Supabase runtime config when env is complete', async () => {
  const { resolveSupabaseRuntimeConfig } = await importModule('../../src/lib/supabaseConfigCore.ts');

  const result = resolveSupabaseRuntimeConfig({
    supabaseUrl: 'https://example.supabase.co',
    supabaseAnonKey: 'public-anon-key',
    apiUrl: 'https://api.example.com',
  });

  assert.equal(result.authConfigured, true);
  assert.deepEqual(result.missingKeys, []);
  assert.equal(result.supabaseUrl, 'https://example.supabase.co');
  assert.equal(result.supabaseAnonKey, 'public-anon-key');
  assert.equal(result.functionsBaseUrl, 'https://api.example.com');
});

test('fails closed when public Supabase env is missing', async () => {
  const { resolveSupabaseRuntimeConfig } = await importModule('../../src/lib/supabaseConfigCore.ts');

  const result = resolveSupabaseRuntimeConfig({
    supabaseUrl: '',
    supabaseAnonKey: undefined,
  });

  assert.equal(result.authConfigured, false);
  assert.deepEqual(result.missingKeys, ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY']);
  assert.equal(result.supabaseUrl, 'https://invalid.derdritte.local');
  assert.equal(result.supabaseAnonKey, 'missing-supabase-anon-key');
  assert.equal(result.functionsBaseUrl, 'https://invalid.derdritte.local/functions/v1');
});

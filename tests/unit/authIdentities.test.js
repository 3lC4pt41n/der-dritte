const assert = require('node:assert/strict');
const test = require('node:test');

async function importModule(path) {
  const module = await import(path);
  return module.default ?? module;
}

test('marks linked providers from primary email and identities', async () => {
  const { resolveLinkedAuthProviders } = await importModule('../../src/lib/authIdentitiesCore.ts');

  const result = resolveLinkedAuthProviders({
    email: 'user@example.com',
    identities: [{ provider: 'google' }, { provider: 'apple' }],
  });

  assert.deepEqual(result, {
    primaryEmail: 'user@example.com',
    providers: {
      email: true,
      google: true,
      apple: true,
    },
  });
});

test('ignores unsupported identity providers', async () => {
  const { resolveLinkedAuthProviders } = await importModule('../../src/lib/authIdentitiesCore.ts');

  const result = resolveLinkedAuthProviders({
    email: null,
    identities: [{ provider: 'github' }],
  });

  assert.deepEqual(result.providers, {
    email: false,
    google: false,
    apple: false,
  });
});

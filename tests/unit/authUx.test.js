const assert = require('node:assert/strict');
const test = require('node:test');

async function importModule(path) {
  const module = await import(path);
  return module.default ?? module;
}

test('maps invalid credentials to user-friendly auth copy', async () => {
  const { getLocalizedAuthErrorMessage } = await importModule('../../src/lib/authUx.ts');

  const message = getLocalizedAuthErrorMessage(new Error('Invalid login credentials'), 'de', 'fallback');

  assert.equal(message, 'Bitte prüfe deine E-Mail-Adresse und dein Passwort.');
});

test('maps provider conflicts to guided copy', async () => {
  const { getLocalizedAuthErrorMessage } = await importModule('../../src/lib/authUx.ts');

  const message = getLocalizedAuthErrorMessage(new Error('Identity already exists for this user'), 'en', 'fallback');

  assert.equal(
    message,
    'This email is already linked to a different sign-in method. Sign in with that method first, then connect additional methods in settings.',
  );
});

test('detects linking unavailable errors separately', async () => {
  const { isLinkingUnavailableError } = await importModule('../../src/lib/authUx.ts');

  assert.equal(isLinkingUnavailableError(new Error('manual_linking_disabled')), true);
  assert.equal(isLinkingUnavailableError(new Error('different sign-in method')), false);
});

test('recognizes likely valid email addresses', async () => {
  const { isLikelyValidEmail } = await importModule('../../src/lib/authUx.ts');

  assert.equal(isLikelyValidEmail('user@example.com'), true);
  assert.equal(isLikelyValidEmail('not-an-email'), false);
});

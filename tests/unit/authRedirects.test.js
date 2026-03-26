const assert = require('node:assert/strict');
const test = require('node:test');

async function importModule(path) {
  const module = await import(path);
  return module.default ?? module;
}

test('resolves web auth redirects to the web app origin', async () => {
  const { resolveAuthRedirectTargets } = await importModule('../../src/lib/authRedirectsCore.ts');

  const result = resolveAuthRedirectTargets({
    platform: 'web',
    currentOrigin: 'https://app.derdritte.app',
    webAppUrl: 'https://app.derdritte.app',
    marketingSiteUrl: 'https://derdritte.app',
  });

  assert.deepEqual(result, {
    emailRedirectUrl: 'https://app.derdritte.app/auth-callback',
    marketingSiteOrigin: 'https://derdritte.app',
    nativeEmailAuthCallbackUrl: 'https://derdritte.app/auth/callback',
    webAppOrigin: 'https://app.derdritte.app',
    webAuthCallbackUrl: 'https://app.derdritte.app/auth-callback',
  });
});

test('resolves native email redirects to the marketing bridge page', async () => {
  const { resolveAuthRedirectTargets } = await importModule('../../src/lib/authRedirectsCore.ts');

  const result = resolveAuthRedirectTargets({
    platform: 'ios',
    webAppUrl: 'https://app.derdritte.app',
    marketingSiteUrl: 'https://derdritte.app',
  });

  assert.equal(result.emailRedirectUrl, 'https://derdritte.app/auth/callback');
  assert.equal(result.webAuthCallbackUrl, 'https://app.derdritte.app/auth-callback');
});

test('parses both PKCE codes and token callbacks', async () => {
  const { parseAuthCallbackUrl } = await importModule('../../src/lib/authCallbackCore.ts');

  const codePayload = parseAuthCallbackUrl('https://app.derdritte.app/auth-callback?code=test-code&type=recovery');
  assert.deepEqual(codePayload, {
    code: 'test-code',
    accessToken: null,
    refreshToken: null,
    actionType: 'recovery',
    hasAuthPayload: true,
  });

  const tokenPayload = parseAuthCallbackUrl('derdritte://auth-callback#access_token=a&refresh_token=b&type=signup');
  assert.deepEqual(tokenPayload, {
    code: null,
    accessToken: 'a',
    refreshToken: 'b',
    actionType: 'signup',
    hasAuthPayload: true,
  });
});

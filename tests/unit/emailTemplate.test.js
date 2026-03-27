const assert = require('node:assert/strict');
const test = require('node:test');

async function importModule(path) {
  const module = await import(path);
  return module.default ?? module;
}

test('renders OTP section when code copy is provided', async () => {
  const { buildEmailHtml } = await importModule('../../supabase/functions/send-auth-email/emailTemplate.ts');

  const html = buildEmailHtml({
    lang: 'de',
    heading: 'Test',
    preheader: 'Preheader',
    bodyLines: ['Hallo'],
    ctaUrl: 'https://example.com/confirm',
    ctaLabel: 'Bestätigen',
    fallbackText: 'Fallback',
    otpCode: '123456',
    otpLabel: 'Einmalcode',
    otpHint: 'In der App eingeben',
    footerIgnore: 'Ignore',
    footerTagline: 'Tagline',
    footerLegal: 'Legal',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
  });

  assert.match(html, /123456/);
  assert.match(html, /Einmalcode/);
  assert.match(html, /In der App eingeben/);
});

test('omits OTP section when no code is provided', async () => {
  const { buildEmailHtml } = await importModule('../../supabase/functions/send-auth-email/emailTemplate.ts');

  const html = buildEmailHtml({
    lang: 'de',
    heading: 'Test',
    preheader: 'Preheader',
    bodyLines: ['Hallo'],
    ctaUrl: 'https://example.com/confirm',
    ctaLabel: 'Bestätigen',
    fallbackText: 'Fallback',
    footerIgnore: 'Ignore',
    footerTagline: 'Tagline',
    footerLegal: 'Legal',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
  });

  assert.doesNotMatch(html, /Einmalcode/);
});

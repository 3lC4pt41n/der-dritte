const assert = require('node:assert/strict');
const test = require('node:test');

async function importModule(path) {
  const module = await import(path);
  return module.default ?? module;
}

test('normalizes invite codes case-insensitively for joins', async () => {
  const { normalizeInviteCode } = await importModule('../../src/lib/inviteCode.ts');

  assert.equal(normalizeInviteCode(' Ab-Cd 12 '), 'abcd12');
});

test('formats invite codes in uppercase for display and sharing', async () => {
  const { formatInviteCodeForDisplay } = await importModule('../../src/lib/inviteCode.ts');

  assert.equal(formatInviteCodeForDisplay('ab-cD 12'), 'ABCD12');
});

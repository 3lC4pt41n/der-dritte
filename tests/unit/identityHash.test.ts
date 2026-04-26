import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';

import { hashEmailForAnalytics } from '../../src/lib/identityHash.ts';

test('hashEmailForAnalytics is deterministic', async () => {
  const first = await hashEmailForAnalytics('foo@bar.de');
  const second = await hashEmailForAnalytics('foo@bar.de');

  assert.equal(first, second);
});

test('hashEmailForAnalytics normalizes case and whitespace', async () => {
  const normalized = await hashEmailForAnalytics('foo@bar.de');
  const messy = await hashEmailForAnalytics('  Foo@BAR.de  ');

  assert.equal(messy, normalized);
});

test('hashEmailForAnalytics returns an empty string for empty input', async () => {
  assert.equal(await hashEmailForAnalytics(''), '');
  assert.equal(await hashEmailForAnalytics('   '), '');
});

test('hashEmailForAnalytics does not return a plain unsalted email hash', async () => {
  const result = await hashEmailForAnalytics('foo@bar.de');
  const plainEmailHash = createHash('sha256').update('foo@bar.de').digest('hex');

  assert.notEqual(result, plainEmailHash);
});

test('hashEmailForAnalytics returns a SHA-256 hex digest', async () => {
  const result = await hashEmailForAnalytics('foo@bar.de');

  assert.match(result, /^[a-f0-9]{64}$/);
});

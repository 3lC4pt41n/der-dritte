import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { isThreadScopeCompatible } from './threadAccess.ts';

Deno.test('shared request requires shared thread', () => {
  assertEquals(isThreadScopeCompatible('shared', 'shared', 'participant_a'), true);
  assertEquals(isThreadScopeCompatible('shared', 'private_a', 'participant_a'), false);
  assertEquals(isThreadScopeCompatible('shared', 'private_b', 'participant_b'), false);
});

Deno.test('private request maps to participant private thread', () => {
  assertEquals(isThreadScopeCompatible('private', 'private_a', 'participant_a'), true);
  assertEquals(isThreadScopeCompatible('private', 'private_b', 'participant_b'), true);
});

Deno.test('private request rejects mismatched participant thread', () => {
  assertEquals(isThreadScopeCompatible('private', 'shared', 'participant_a'), false);
  assertEquals(isThreadScopeCompatible('private', 'private_b', 'participant_a'), false);
  assertEquals(isThreadScopeCompatible('private', 'private_a', 'participant_b'), false);
});

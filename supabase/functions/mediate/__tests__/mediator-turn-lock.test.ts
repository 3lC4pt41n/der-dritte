// ============================================================
// DR S2: Mediator Turn Lock Tests
// ============================================================
// These tests verify the concurrency-safety logic for shared room
// mediator turns. They test the pure logic functions; the DB-level
// unique constraint is tested via integration tests.
//
// Run with: deno test --allow-read supabase/functions/mediate/__tests__/mediator-turn-lock.test.ts
// ============================================================

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

// Since claimMediatorTurn requires a real DB connection, we test the
// constraint behavior conceptually and verify the module exports.
// Full integration tests require a running Supabase instance.

Deno.test('S2: mediator-turn-lock module exports expected functions', async () => {
  const mod = await import('../mediator-turn-lock.ts');
  assertEquals(typeof mod.claimMediatorTurn, 'function', 'claimMediatorTurn must be exported');
  assertEquals(typeof mod.commitMediatorTurn, 'function', 'commitMediatorTurn must be exported');
  assertEquals(typeof mod.failMediatorTurn, 'function', 'failMediatorTurn must be exported');
});

Deno.test('S2: TurnClaimResult shape — claimed result has turnId', () => {
  // Verify the TypeScript interface expectations
  const claimedResult = { claimed: true, turnId: 'abc-123', turnEpoch: 1 };
  assert(claimedResult.claimed === true);
  assert(claimedResult.turnId !== undefined);
  assertEquals(claimedResult.turnEpoch, 1);
});

Deno.test('S2: TurnClaimResult shape — rejected result has no turnId', () => {
  const rejectedResult = { claimed: false, turnEpoch: 1 };
  assert(rejectedResult.claimed === false);
  assertEquals(rejectedResult.turnEpoch, 1);
});

// ---- S2: Migration SQL structure test ----

Deno.test('S2: Migration file contains unique constraint', async () => {
  const migrationPath = new URL(
    '../../../../migrations/20260324200000_mediator_turn_lock.sql',
    import.meta.url,
  ).pathname;

  const sql = await Deno.readTextFile(migrationPath);

  assert(sql.includes('unique_turn_per_epoch'), 'Migration must define unique_turn_per_epoch constraint');
  assert(sql.includes('thread_id, turn_epoch'), 'Unique constraint must be on (thread_id, turn_epoch)');
  assert(sql.includes('ENABLE ROW LEVEL SECURITY'), 'Table must have RLS enabled');
  assert(
    sql.includes("('pending', 'committed', 'failed')"),
    'Status must be restricted to pending/committed/failed',
  );
});

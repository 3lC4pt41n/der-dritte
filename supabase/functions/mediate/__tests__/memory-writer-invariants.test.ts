// ============================================================
// R6: Memory Writer Invariant Tests
// ============================================================
// Guards critical memory extraction rules against regression.
// Run with: npm run test:invariants
// ============================================================

import { assert, assertMatch, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { buildMemoryOverlay } from '../prompts/memory.ts';
import type { MemoryContext, UserMemoryRow, DyadMemoryRow } from '../types.ts';

// ---- Helper: build a minimal MemoryContext for testing ----

function makeUserMemory(kind: string, description: string, confidence = 'low'): UserMemoryRow {
  return {
    id: 'test-id',
    user_id: 'user-1',
    kind,
    content: { label: 'Test', description },
    source_room_id: 'room-1',
    confidence,
    version: 1,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    expires_at: null,
  } as UserMemoryRow;
}

function makeDyadMemory(kind: string, description: string, confidence = 'low'): DyadMemoryRow {
  return {
    id: 'test-id',
    user_a_id: 'user-1',
    user_b_id: 'user-2',
    kind,
    content: { label: 'Test', description },
    source_room_id: 'room-1',
    confidence,
    visible_to: 'both',
    asymmetry_context: false,
    version: 1,
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
  } as DyadMemoryRow;
}

function makeMemoryContext(overrides: Partial<MemoryContext> = {}): MemoryContext {
  return {
    userMemories: [],
    dyadMemories: [],
    safetyProfile: null,
    formatted: '',
    ...overrides,
  };
}

// ---- R6: Memory Overlay Invariants ----

Deno.test('R6: buildMemoryOverlay returns empty string for null memory', () => {
  assertEquals(buildMemoryOverlay('de', null), '');
});

Deno.test('R6: buildMemoryOverlay returns empty string for empty memory context', () => {
  const ctx = makeMemoryContext();
  assertEquals(buildMemoryOverlay('de', ctx), '');
});

Deno.test('R6: Memory overlay contains HYPOTHESEN preamble (DE)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Rückzug bei Konfrontation')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /HYPOTHESEN/i, 'DE overlay must instruct to treat as hypotheses');
});

Deno.test('R6: Memory overlay contains HYPOTHESES preamble (EN)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Withdrawal under confrontation')],
  });
  const overlay = buildMemoryOverlay('en', ctx);
  assertMatch(overlay, /HYPOTHESES/i, 'EN overlay must instruct to treat as hypotheses');
});

Deno.test('R6: Memory overlay forbids literal quoting (DE)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('emotional_signature', 'Scham-Wut-Flip')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /NIE[\s\S]*wörtlich/i, 'DE overlay must contain "NIE wörtlich" rule');
});

Deno.test('R6: Memory overlay forbids literal quoting (EN)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('emotional_signature', 'Shame-anger flip')],
  });
  const overlay = buildMemoryOverlay('en', ctx);
  assertMatch(overlay, /NEVER[\s\S]*literally/i, 'EN overlay must contain "NEVER literally" rule');
});

Deno.test('R6: Memory overlay respects token budget (max ~1050 chars)', () => {
  // Create a context with many long memories
  const longDesc = 'A'.repeat(300);
  const ctx = makeMemoryContext({
    userMemories: [
      makeUserMemory('conflict_pattern', longDesc),
      makeUserMemory('emotional_signature', longDesc),
      makeUserMemory('communication_style', longDesc),
      makeUserMemory('growth_moment', longDesc),
    ],
    dyadMemories: [makeDyadMemory('recurring_topic', longDesc), makeDyadMemory('interaction_pattern', longDesc)],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  // 300 tokens * 3.5 chars/token = 1050 chars + some slack for the ellipsis
  assert(overlay.length <= 1060, `Overlay too long: ${overlay.length} chars (max ~1050)`);
});

Deno.test('R6: Memory overlay includes user memory labels (DE)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Test-Beschreibung')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /Konfliktmuster/, 'DE overlay must contain German label for conflict_pattern');
});

Deno.test('R6: Memory overlay includes dyad memory labels (DE)', () => {
  const ctx = makeMemoryContext({
    dyadMemories: [makeDyadMemory('interaction_pattern', 'Angriff-Rückzug-Spirale')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /Interaktionsmuster/, 'DE overlay must contain German label for interaction_pattern');
});

Deno.test('R6: Memory overlay includes safety hint when incidents exist', () => {
  const safetyProfile = makeUserMemory('safety_profile', 'test');
  safetyProfile.content = { total_incidents: 2, highest_escalation: 'hotline_referral', last_incident_date: '2026-03-01' };
  const ctx = makeMemoryContext({ safetyProfile });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /SICHERHEITSHINWEIS/, 'DE overlay must contain safety hint');
  assertMatch(overlay, /2/, 'Safety hint must include incident count');
});

Deno.test('R6: Memory overlay does NOT include safety hint when zero incidents', () => {
  const safetyProfile = makeUserMemory('safety_profile', 'test');
  safetyProfile.content = { total_incidents: 0 };
  const ctx = makeMemoryContext({ safetyProfile });
  const overlay = buildMemoryOverlay('de', ctx);
  assertEquals(overlay, '', 'No overlay when safety profile has 0 incidents and no other memories');
});

Deno.test('R6: Memory overlay shows confidence level', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Rückzug', 'medium')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /medium/, 'Overlay must show confidence level');
});

Deno.test('R6: Memory overlay prioritizes here-and-now (DE)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Test')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /Hier und Jetzt[\s\S]*Vorrang/i, 'DE overlay must state here-and-now has priority');
});

Deno.test('R6: Memory overlay prioritizes here-and-now (EN)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Test')],
  });
  const overlay = buildMemoryOverlay('en', ctx);
  assertMatch(overlay, /here and now[\s\S]*priority/i, 'EN overlay must state here-and-now has priority');
});

Deno.test('R6: Memory overlay states memory is not truth (DE)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Test')],
  });
  const overlay = buildMemoryOverlay('de', ctx);
  assertMatch(overlay, /NICHT die Wahrheit/i, 'DE overlay must state memory is not truth');
});

Deno.test('R6: Memory overlay states memory is not truth (EN)', () => {
  const ctx = makeMemoryContext({
    userMemories: [makeUserMemory('conflict_pattern', 'Test')],
  });
  const overlay = buildMemoryOverlay('en', ctx);
  assertMatch(overlay, /NOT truth/i, 'EN overlay must state memory is not truth');
});

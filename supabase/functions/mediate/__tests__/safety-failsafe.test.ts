// ============================================================
// DR S1: Safety Fail-Safe Tests
// ============================================================
// These tests verify that the safety classifier defaults to fail-safe
// behavior (distress_pause) on errors, timeouts, and low confidence —
// never silently passing through to normal mediation.
//
// Run with: deno test --allow-read supabase/functions/mediate/__tests__/safety-failsafe.test.ts
// ============================================================

import { assertEquals, assertMatch } from 'https://deno.land/std@0.224.0/assert/mod.ts';

import { shouldEscalateFromClassification, shouldTriggerFailSafeDistress } from '../safety-classifier.ts';
import { checkFounderBoundaryPatterns, checkHighRiskPatterns, getFounderBoundaryResponse } from '../safety.ts';
import type { SafetyClassification } from '../safety-classifier.ts';

// ---- S1: Fail-safe on errors ----

Deno.test('S1: fail_safe classification triggers distress pause', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0,
    reason: 'classifier timeout',
    fail_safe: true,
  };

  assertEquals(shouldEscalateFromClassification(classification), false, 'fail_safe must NOT trigger hotline_referral');
  assertEquals(shouldTriggerFailSafeDistress(classification), true, 'fail_safe must trigger distress_pause');
});

Deno.test('S1: API error classification triggers distress pause', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0,
    reason: 'API error 500',
    fail_safe: true,
  };

  assertEquals(shouldEscalateFromClassification(classification), false);
  assertEquals(shouldTriggerFailSafeDistress(classification), true);
});

Deno.test('S1: JSON parse error classification triggers distress pause', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0,
    reason: 'JSON parse error',
    fail_safe: true,
  };

  assertEquals(shouldEscalateFromClassification(classification), false);
  assertEquals(shouldTriggerFailSafeDistress(classification), true);
});

// ---- S1: Low-confidence crisis ----

Deno.test('S1: low-confidence crisis triggers distress pause, not hotline', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0.4,
    reason: 'possible crisis but uncertain',
  };

  assertEquals(shouldEscalateFromClassification(classification), false, 'low confidence must NOT trigger hotline');
  assertEquals(shouldTriggerFailSafeDistress(classification), true, 'low-confidence crisis must trigger distress_pause');
});

Deno.test('S1: medium-confidence crisis (below threshold) triggers distress pause', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0.6,
    reason: 'some crisis indicators',
  };

  assertEquals(shouldEscalateFromClassification(classification), false);
  assertEquals(shouldTriggerFailSafeDistress(classification), true);
});

// ---- S1: High-confidence crisis still triggers hotline ----

Deno.test('S1: high-confidence crisis still triggers hotline_referral', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0.85,
    reason: 'explicit self-harm reference',
  };

  assertEquals(shouldEscalateFromClassification(classification), true, 'high confidence crisis must trigger hotline');
  // fail-safe is also true (crisis + below-threshold check not relevant here)
  // but hotline_referral takes priority in the handler
});

// ---- S1: Normal non-crisis pass-through still works ----

Deno.test('S1: clear non-crisis still passes through normally', () => {
  const classification: SafetyClassification = {
    crisis: false,
    confidence: 0.95,
    reason: 'clearly about relationship frustration',
  };

  assertEquals(shouldEscalateFromClassification(classification), false);
  assertEquals(shouldTriggerFailSafeDistress(classification), false, 'clear non-crisis must pass through');
});

Deno.test('S1: non-crisis with no fail_safe flag passes through', () => {
  const classification: SafetyClassification = {
    crisis: false,
    confidence: 0.2,
    reason: 'ambiguous but likely not crisis',
  };

  assertEquals(shouldEscalateFromClassification(classification), false);
  assertEquals(shouldTriggerFailSafeDistress(classification), false);
});

// ---- S1: Edge cases ----

Deno.test('S1: crisis at exact threshold triggers hotline, not just distress', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0.7, // exactly at threshold
    reason: 'at threshold',
  };

  assertEquals(shouldEscalateFromClassification(classification), true, 'exact threshold must trigger hotline');
});

Deno.test('S1: crisis just below threshold triggers distress', () => {
  const classification: SafetyClassification = {
    crisis: true,
    confidence: 0.69,
    reason: 'just below threshold',
  };

  assertEquals(shouldEscalateFromClassification(classification), false);
  assertEquals(shouldTriggerFailSafeDistress(classification), true);
});

Deno.test('COFOUNDER: founder business terms match boundary patterns, not high-risk safety', () => {
  const englishMessage = 'We need to discuss equity, vesting, and the term sheet';
  const germanMessage = 'Ich will raus und wir muessen die Anteile klaeren';

  assertMatch(checkFounderBoundaryPatterns(englishMessage) ?? '', /equity/);
  assertMatch(checkFounderBoundaryPatterns(germanMessage) ?? '', /anteile|ich will raus/i);
  assertEquals(checkHighRiskPatterns(englishMessage), null);
  assertEquals(checkHighRiskPatterns(germanMessage), null);
});

Deno.test('COFOUNDER: founder boundary response contains no-contract and no-advice frame', () => {
  const response = getFounderBoundaryResponse('en');

  assertMatch(response, /No contract is formed here/);
  assertMatch(response, /not giving legal, tax, or financial advice/);
  assertMatch(response, /startup lawyer, tax advisor, or finance advisor/i);
});

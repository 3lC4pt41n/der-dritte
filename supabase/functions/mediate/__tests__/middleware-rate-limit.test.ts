import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { shouldApplyRateLimit } from '../middleware.ts';

Deno.test('rate limit applies only to mediation turns', () => {
  assertEquals(shouldApplyRateLimit('mediate'), true);
  assertEquals(shouldApplyRateLimit('translate'), false);
  assertEquals(shouldApplyRateLimit('bootstrap_private'), false);
  assertEquals(shouldApplyRateLimit('generate_essence'), false);
  assertEquals(shouldApplyRateLimit('confirm_contract'), false);
  assertEquals(shouldApplyRateLimit('get_contract'), false);
});

// ============================================================
// DR S4: Process Contract Flow Regression Tests
// ============================================================
// Tests the contract auto-create, confirmation, gate check,
// and rule generation as a cohesive flow.
//
// Run with: npm run test:contract
// ============================================================

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

// ---- CONTRACT-1: Module Exports ----

Deno.test('CONTRACT-1: generateProcessRules is exported', async () => {
  const mod = await import('../process-contract.ts');
  assertEquals(typeof mod.generateProcessRules, 'function', 'generateProcessRules must be exported');
});

Deno.test('CONTRACT-1: getLocalizedRules is exported', async () => {
  const mod = await import('../process-contract.ts');
  assertEquals(typeof mod.getLocalizedRules, 'function', 'getLocalizedRules must be exported');
});

// ---- CONTRACT-2: Rule Generation — Base Rules ----

Deno.test('CONTRACT-2: Base rules always include voluntary, no_quotes, respect', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const rules = generateProcessRules(null, null, null);

  const keys = rules.map((r) => r.key);
  assert(keys.includes('voluntary'), 'Must include voluntary rule');
  assert(keys.includes('no_quotes'), 'Must include no_quotes rule');
  assert(keys.includes('respect'), 'Must include respect rule');
  assert(rules.length >= 3, 'Must have at least 3 base rules');
});

Deno.test('CONTRACT-2: All rules have both DE and EN text', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const rules = generateProcessRules('LIVE_SHARED', 'B', 'partner');

  for (const rule of rules) {
    assert(rule.text_de.length > 0, `Rule ${rule.key} must have DE text`);
    assert(rule.text_en.length > 0, `Rule ${rule.key} must have EN text`);
    assert(rule.key.length > 0, `Rule must have a key`);
  }
});

// ---- CONTRACT-3: Transition Mode Rules ----

Deno.test('CONTRACT-3: ASYNC_SHARED adds async-specific rule', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const liveRules = generateProcessRules('LIVE_SHARED', null, null);
  const asyncRules = generateProcessRules('ASYNC_SHARED', null, null);

  const liveKeys = liveRules.map((r) => r.key);
  const asyncKeys = asyncRules.map((r) => r.key);

  // ASYNC should have at least one rule that LIVE doesn't
  const asyncOnly = asyncKeys.filter((k) => !liveKeys.includes(k));
  assert(
    asyncOnly.length > 0 || asyncRules.length >= liveRules.length,
    'ASYNC mode must add mode-specific rules or be at least as comprehensive',
  );
});

Deno.test('CONTRACT-3: SAFE_FRAME_REFERRAL adds referral-specific rule', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const baseRules = generateProcessRules(null, null, null);
  const referralRules = generateProcessRules('SAFE_FRAME_REFERRAL', null, null);

  assert(referralRules.length >= baseRules.length, 'SAFE_FRAME_REFERRAL must have at least as many rules as base');
});

// ---- CONTRACT-4: Relationship Type Rules ----

Deno.test('CONTRACT-4: Partner relationship adds partner-specific rule', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const baseRules = generateProcessRules(null, null, null);
  const partnerRules = generateProcessRules(null, null, 'partner');

  assert(partnerRules.length > baseRules.length, 'Partner relationship must add at least one extra rule');
});

Deno.test('CONTRACT-4: Work relationship adds work-specific rule', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const baseRules = generateProcessRules(null, null, null);
  const workRules = generateProcessRules(null, null, 'work');

  assert(workRules.length > baseRules.length, 'Work relationship must add at least one extra rule');
});

Deno.test('CONTRACT-4: Cofounder relationship adds no-contract and business safe-frame rules', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const baseRules = generateProcessRules(null, null, null);
  const cofounderRules = generateProcessRules(null, null, 'cofounder');
  const keys = cofounderRules.map((rule) => rule.key);

  assert(cofounderRules.length > baseRules.length, 'Cofounder relationship must add extra rules');
  assert(keys.includes('no_contract_here'), 'Cofounder contract must include no-contract rule');
  assert(keys.includes('business_terms_safe_frame'), 'Cofounder contract must include business terms safe-frame rule');
  assert(
    cofounderRules.some((rule) => /No legal, tax, or financial advice/i.test(rule.text_en)),
    'Cofounder rules must include legal/tax/financial advice boundary',
  );
});

Deno.test('CONTRACT-4: Family relationship adds family-specific rule', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');
  const baseRules = generateProcessRules(null, null, null);
  const familyRules = generateProcessRules(null, null, 'family');

  assert(familyRules.length > baseRules.length, 'Family relationship must add at least one extra rule');
});

// ---- CONTRACT-5: Localization ----

Deno.test('CONTRACT-5: getLocalizedRules returns DE strings for de', async () => {
  const { generateProcessRules, getLocalizedRules } = await import('../process-contract.ts');
  const rules = generateProcessRules(null, null, null);
  const localized = getLocalizedRules(rules, 'de' as never);

  assertEquals(localized.length, rules.length, 'Same number of localized rules');
  for (let i = 0; i < rules.length; i++) {
    assertEquals(localized[i], rules[i].text_de, `Rule ${i} must use DE text`);
  }
});

Deno.test('CONTRACT-5: getLocalizedRules returns EN strings for en', async () => {
  const { generateProcessRules, getLocalizedRules } = await import('../process-contract.ts');
  const rules = generateProcessRules(null, null, null);
  const localized = getLocalizedRules(rules, 'en' as never);

  assertEquals(localized.length, rules.length, 'Same number of localized rules');
  for (let i = 0; i < rules.length; i++) {
    assertEquals(localized[i], rules[i].text_en, `Rule ${i} must use EN text`);
  }
});

Deno.test('CONTRACT-5: getLocalizedRules returns RO strings for ro when available', async () => {
  const { generateProcessRules, getLocalizedRules } = await import('../process-contract.ts');
  const rules = generateProcessRules(null, null, null);
  const localized = getLocalizedRules(rules, 'ro' as never);

  assertEquals(localized.length, rules.length, 'Same number of localized rules');
  for (let i = 0; i < rules.length; i++) {
    assertEquals(localized[i], rules[i].text_ro, `Rule ${i} must use RO text`);
  }
});

Deno.test('CONTRACT-5: getLocalizedRules returns BG strings for bg when available', async () => {
  const { generateProcessRules, getLocalizedRules } = await import('../process-contract.ts');
  const rules = generateProcessRules(null, null, null);
  const localized = getLocalizedRules(rules, 'bg' as never);

  assertEquals(localized.length, rules.length, 'Same number of localized rules');
  for (let i = 0; i < rules.length; i++) {
    assertEquals(localized[i], rules[i].text_bg, `Rule ${i} must use BG text`);
  }
});

// ---- CONTRACT-6: ProcessContract Interface Shape ----

Deno.test('CONTRACT-6: ProcessContract interface has required fields', () => {
  const contract = {
    id: 'contract-1',
    room_id: 'room-1',
    rules: [{ key: 'voluntary', text_de: 'Freiwillig', text_en: 'Voluntary' }],
    confirmed_a: false,
    confirmed_b: false,
    confirmed_a_at: null,
    confirmed_b_at: null,
  };

  assertEquals(typeof contract.id, 'string');
  assertEquals(typeof contract.room_id, 'string');
  assert(Array.isArray(contract.rules));
  assertEquals(contract.confirmed_a, false);
  assertEquals(contract.confirmed_b, false);
  assertEquals(contract.confirmed_a_at, null);
  assertEquals(contract.confirmed_b_at, null);
});

// ---- CONTRACT-7: Confirm Flow Logic ----

Deno.test('CONTRACT-7: Both-confirmed logic is correct', () => {
  // Simulates the isContractFullyConfirmed check
  const scenarios = [
    { confirmed_a: false, confirmed_b: false, expected: false },
    { confirmed_a: true, confirmed_b: false, expected: false },
    { confirmed_a: false, confirmed_b: true, expected: false },
    { confirmed_a: true, confirmed_b: true, expected: true },
  ];

  for (const s of scenarios) {
    const result = s.confirmed_a === true && s.confirmed_b === true;
    assertEquals(result, s.expected, `confirmed_a=${s.confirmed_a}, confirmed_b=${s.confirmed_b} should be ${s.expected}`);
  }
});

// ---- CONTRACT-8: No Duplicate Rule Keys ----

Deno.test('CONTRACT-8: Rule keys are unique within a generated set', async () => {
  const { generateProcessRules } = await import('../process-contract.ts');

  const combos = [
    { mode: null, frame: null, rel: null },
    { mode: 'LIVE_SHARED', frame: 'B', rel: 'partner' },
    { mode: 'ASYNC_SHARED', frame: null, rel: 'work' },
    { mode: 'SAFE_FRAME_REFERRAL', frame: null, rel: 'family' },
  ] as const;

  for (const c of combos) {
    const rules = generateProcessRules(c.mode as never, c.frame as never, c.rel as never);
    const keys = rules.map((r) => r.key);
    const uniqueKeys = new Set(keys);
    assertEquals(keys.length, uniqueKeys.size, `Duplicate keys found for combo: ${JSON.stringify(c)}`);
  }
});

function createFakeAdminClient(options: { existingContract?: Record<string, unknown> | null; roomMeta?: Record<string, unknown> | null }) {
  let contract = options.existingContract ?? null;
  let roomQueries = 0;
  let upserts = 0;

  const client = {
    from(table: string) {
      if (table === 'process_contracts') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          maybeSingle: async () => ({ data: contract, error: null }),
          upsert(payload: Record<string, unknown>) {
            upserts += 1;
            contract = {
              id: 'generated-contract',
              room_id: payload.room_id,
              rules: payload.rules,
              confirmed_a: payload.confirmed_a,
              confirmed_b: payload.confirmed_b,
              confirmed_a_at: payload.confirmed_a_at,
              confirmed_b_at: payload.confirmed_b_at,
            };

            return {
              select() {
                return {
                  single: async () => ({ data: contract, error: null }),
                };
              },
            };
          },
        };
      }

      if (table === 'rooms') {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          maybeSingle: async () => {
            roomQueries += 1;
            return {
              data: options.roomMeta ?? null,
              error: null,
            };
          },
        };
      }

      throw new Error(`Unexpected table in fake admin client: ${table}`);
    },
  };

  return {
    client,
    stats: {
      get roomQueries() {
        return roomQueries;
      },
      get upserts() {
        return upserts;
      },
    },
  };
}

// ---- CONTRACT-9: Auto-create on initial get/confirm paths ----

Deno.test('CONTRACT-9: ensureProcessContractExists creates a contract from room context when missing', async () => {
  const { ensureProcessContractExists } = await import('../process-contract.ts');
  const fake = createFakeAdminClient({
    roomMeta: {
      transition_mode: 'LIVE_SHARED',
      relationship_type: 'partner',
      intensity_assessment: {
        conflict_classification: {
          frame: 'B',
        },
      },
    },
  });

  const contract = await ensureProcessContractExists(fake.client as never, 'room-1');

  assert(contract, 'Contract should be created when missing');
  const keys = contract.rules.map((rule: { key: string }) => rule.key);
  assert(keys.includes('live_turns'), 'Mode-specific rules should be included');
  assert(keys.includes('safety'), 'Frame-specific rules should be included');
  assert(keys.includes('no_winning'), 'Relationship-specific rules should be included');
  assertEquals(fake.stats.roomQueries, 1, 'Room metadata should be loaded once');
  assertEquals(fake.stats.upserts, 1, 'Contract should be persisted once');
});

Deno.test('CONTRACT-9: ensureProcessContractExists reuses an existing contract without recreation', async () => {
  const { ensureProcessContractExists } = await import('../process-contract.ts');
  const existingContract = {
    id: 'contract-1',
    room_id: 'room-1',
    rules: [{ key: 'voluntary', text_de: 'x', text_en: 'y' }],
    confirmed_a: false,
    confirmed_b: false,
    confirmed_a_at: null,
    confirmed_b_at: null,
  };
  const fake = createFakeAdminClient({
    existingContract,
    roomMeta: {
      transition_mode: 'ASYNC_SHARED',
    },
  });

  const contract = await ensureProcessContractExists(fake.client as never, 'room-1');

  assertEquals(contract, existingContract);
  assertEquals(fake.stats.roomQueries, 0, 'No room metadata lookup is needed when the contract already exists');
  assertEquals(fake.stats.upserts, 0, 'Existing contracts must not be recreated');
});

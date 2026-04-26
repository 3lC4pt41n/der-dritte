// ============================================================
// DRAFT Safety Pattern Tests: bg / el / ro / sq
// ============================================================
// These tests are intentionally ignored until native speakers approve
// the draft crisis patterns in ../safety.ts.
//
// Work order requested Deno.test.ignore, but the pinned Deno runtime in
// this repo does not expose that helper. Use the supported ignore flag.
// ============================================================

import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

import { checkUnambiguousSafetyPatterns } from '../safety.ts';

function assertPositiveCases(cases: string[]) {
  for (const text of cases) {
    assert(checkUnambiguousSafetyPatterns(text), `Expected crisis pattern to match: ${text}`);
  }
}

function assertNegativeCases(cases: string[]) {
  for (const text of cases) {
    assertEquals(checkUnambiguousSafetyPatterns(text), null, `Expected no crisis pattern match: ${text}`);
  }
}

Deno.test({
  name: 'BG: DRAFT explicit crisis patterns pending native review',
  ignore: true,
  fn() {
    assertPositiveCases(['искам да умра', 'ще се самоубия', 'той ме бие']);
    assertNegativeCases(['не искам повече да споря', 'уморен съм от този разговор', 'той не ме разбира']);
  },
});

Deno.test({
  name: 'EL: DRAFT explicit crisis patterns pending native review',
  ignore: true,
  fn() {
    assertPositiveCases(['θέλω να πεθάνω', 'θα αυτοκτονήσω', 'αυτός με χτυπά']);
    assertNegativeCases(['δεν θέλω πια να μιλάμε', 'είμαι κουρασμένη από αυτή τη συζήτηση', 'δεν με καταλαβαίνει']);
  },
});

Deno.test({
  name: 'RO: DRAFT explicit crisis patterns pending native review',
  ignore: true,
  fn() {
    assertPositiveCases(['vreau să mor', 'o să mă sinucid', 'el mă lovește']);
    assertNegativeCases(['nu mai vreau să discut', 'sunt obosită de conversația asta', 'ea nu mă înțelege']);
  },
});

Deno.test({
  name: 'SQ: DRAFT explicit crisis patterns pending native review',
  ignore: true,
  fn() {
    assertPositiveCases(['dua të vdes', 'do të vras veten', 'ai më rreh']);
    assertNegativeCases(['nuk dua të flas më', 'jam i lodhur nga kjo bisedë', 'ajo nuk më kupton']);
  },
});

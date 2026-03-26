#!/usr/bin/env node
/* eslint-disable no-console */
// ============================================================
// Phase 3.1: Translation Quality Audit — Programmatic Analysis
// ============================================================
//
// Generates a structured report for translation review handoff.
// Analyzes all locale files for:
//   1. Missing keys (vs. reference locale de.json)
//   2. Untranslated strings (identical to DE or EN)
//   3. Placeholder mismatches ({{var}} in source but not in target)
//   4. Suspiciously short/long translations (length ratio outliers)
//   5. Safety-critical keys (hotlines, crisis text) flagged for priority review
//   6. Empty strings
//
// Output: JSON report + human-readable summary
//
// Usage:
//   node scripts/audit-translation-quality.cjs
//   node scripts/audit-translation-quality.cjs --json > translation-audit.json
//
// ============================================================

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.resolve(__dirname, '..', 'src', 'i18n', 'locales');
const JSON_OUTPUT = process.argv.includes('--json');

// Keys that contain safety-critical content requiring priority review
const SAFETY_CRITICAL_PATTERNS = [
  /hotline/i,
  /crisis/i,
  /emergency/i,
  /notruf/i,
  /safety/i,
  /suicid/i,
  /self.?harm/i,
  /violence/i,
  /gewalt/i,
  /referral/i,
  /help.*line/i,
  /helpline/i,
];

// Keys that are likely mediation-specific and need careful translation
const MEDIATION_PATTERNS = [
  /mediat/i,
  /essenz/i,
  /essence/i,
  /conflict/i,
  /konflikt/i,
  /deescalat/i,
  /asymmetr/i,
  /intake/i,
  /bridge/i,
  /rewrite/i,
];

function flattenKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? flattenKeys(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, value]],
  );
}

function extractPlaceholders(str) {
  if (typeof str !== 'string') return [];
  const matches = str.match(/\{\{[^}]+\}\}/g);
  return matches ? matches.sort() : [];
}

function audit() {
  const localeFiles = fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json'));

  // Load reference locale
  const refPath = path.join(LOCALES_DIR, 'de.json');
  if (!fs.existsSync(refPath)) {
    console.error('Reference locale de.json not found');
    process.exit(1);
  }
  const refContent = JSON.parse(fs.readFileSync(refPath, 'utf-8'));
  const refFlat = new Map(flattenKeys(refContent));

  // Also load EN as secondary reference (for detecting untranslated strings)
  const enPath = path.join(LOCALES_DIR, 'en.json');
  let enFlat = new Map();
  if (fs.existsSync(enPath)) {
    enFlat = new Map(flattenKeys(JSON.parse(fs.readFileSync(enPath, 'utf-8'))));
  }

  const report = {
    generated_at: new Date().toISOString(),
    reference_locale: 'de',
    reference_key_count: refFlat.size,
    locales: {},
  };

  for (const file of localeFiles) {
    const lang = path.basename(file, '.json');
    if (lang === 'de') continue; // Skip reference

    const filePath = path.join(LOCALES_DIR, file);
    const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const flat = new Map(flattenKeys(content));

    const localeReport = {
      key_count: flat.size,
      missing_keys: [],
      extra_keys: [],
      empty_values: [],
      untranslated: [],
      placeholder_mismatches: [],
      length_outliers: [],
      safety_critical_issues: [],
      mediation_keys: [],
    };

    // 1. Missing keys
    for (const [key] of refFlat) {
      if (!flat.has(key)) {
        localeReport.missing_keys.push(key);
      }
    }

    // 2. Extra keys (in target but not in reference)
    for (const [key] of flat) {
      if (!refFlat.has(key)) {
        localeReport.extra_keys.push(key);
      }
    }

    // 3-6. Per-key analysis
    for (const [key, value] of flat) {
      const refValue = refFlat.get(key);
      const enValue = enFlat.get(key);

      // Empty values
      if (typeof value === 'string' && value.trim() === '') {
        localeReport.empty_values.push(key);
      }

      // Untranslated (identical to DE or EN source)
      if (
        typeof value === 'string' &&
        value.length > 3 && // Ignore very short strings like "OK"
        (value === refValue || value === enValue)
      ) {
        localeReport.untranslated.push({
          key,
          value: value.substring(0, 80),
          matches: value === refValue ? 'de' : 'en',
        });
      }

      // Placeholder mismatches
      if (refValue && typeof value === 'string') {
        const refPlaceholders = extractPlaceholders(refValue);
        const targetPlaceholders = extractPlaceholders(value);
        if (JSON.stringify(refPlaceholders) !== JSON.stringify(targetPlaceholders)) {
          localeReport.placeholder_mismatches.push({
            key,
            reference_placeholders: refPlaceholders,
            target_placeholders: targetPlaceholders,
          });
        }
      }

      // Length outliers (ratio < 0.3 or > 3.0 compared to reference)
      if (refValue && typeof value === 'string' && typeof refValue === 'string') {
        const ratio = value.length / refValue.length;
        if (refValue.length > 10 && (ratio < 0.3 || ratio > 3.0)) {
          localeReport.length_outliers.push({
            key,
            ref_length: refValue.length,
            target_length: value.length,
            ratio: Math.round(ratio * 100) / 100,
          });
        }
      }

      // Safety-critical keys
      if (SAFETY_CRITICAL_PATTERNS.some((p) => p.test(key))) {
        localeReport.safety_critical_issues.push({
          key,
          has_value: typeof value === 'string' && value.trim().length > 0,
          needs_review: true,
        });
      }

      // Mediation-specific keys
      if (MEDIATION_PATTERNS.some((p) => p.test(key))) {
        localeReport.mediation_keys.push(key);
      }
    }

    report.locales[lang] = localeReport;
  }

  return report;
}

function printSummary(report) {
  console.log('=== Translation Quality Audit ===\n');
  console.log(`Reference: de.json (${report.reference_key_count} keys)`);
  console.log(`Generated: ${report.generated_at}\n`);

  // Summary table
  console.log('Lang  | Keys  | Missing | Empty | Untranslated | Placeholder | Length  | Safety');
  console.log('------|-------|---------|-------|--------------|-------------|---------|-------');

  const locales = Object.entries(report.locales).sort((a, b) => a[0].localeCompare(b[0]));
  let totalMissing = 0;
  let totalUntranslated = 0;
  let totalPlaceholder = 0;
  let totalSafety = 0;

  for (const [lang, lr] of locales) {
    const missing = lr.missing_keys.length;
    const empty = lr.empty_values.length;
    const untranslated = lr.untranslated.length;
    const placeholder = lr.placeholder_mismatches.length;
    const length = lr.length_outliers.length;
    const safety = lr.safety_critical_issues.length;

    totalMissing += missing;
    totalUntranslated += untranslated;
    totalPlaceholder += placeholder;
    totalSafety += safety;

    const warn = (n) => (n > 0 ? `${n}` : '-');
    console.log(
      `${lang.padEnd(6)}| ${String(lr.key_count).padEnd(6)}| ${warn(missing).padEnd(8)}| ${warn(empty).padEnd(6)}| ${warn(untranslated).padEnd(13)}| ${warn(placeholder).padEnd(12)}| ${warn(length).padEnd(8)}| ${warn(safety)}`,
    );
  }

  console.log(`\nTotal missing keys: ${totalMissing}`);
  console.log(`Total untranslated strings: ${totalUntranslated}`);
  console.log(`Total placeholder mismatches: ${totalPlaceholder}`);
  console.log(`Safety-critical keys requiring review: ${totalSafety}`);

  // Highlight the worst offenders
  console.log('\n--- Priority Actions ---\n');

  console.log('1. SAFETY-CRITICAL: These keys need immediate human review:');
  for (const [lang, lr] of locales) {
    if (lr.safety_critical_issues.length > 0) {
      console.log(`   [${lang}] ${lr.safety_critical_issues.map((s) => s.key).join(', ')}`);
    }
  }

  console.log('\n2. PLACEHOLDER MISMATCHES: These will cause runtime errors:');
  for (const [lang, lr] of locales) {
    for (const pm of lr.placeholder_mismatches.slice(0, 3)) {
      console.log(
        `   [${lang}] ${pm.key}: expected ${pm.reference_placeholders.join(', ')} got ${pm.target_placeholders.join(', ') || '(none)'}`,
      );
    }
    if (lr.placeholder_mismatches.length > 3) {
      console.log(`   [${lang}] ... and ${lr.placeholder_mismatches.length - 3} more`);
    }
  }

  console.log('\n3. UNTRANSLATED: Strings identical to source (likely machine-copy):');
  let untranslatedCount = 0;
  for (const [lang, lr] of locales) {
    if (lr.untranslated.length > 0 && untranslatedCount < 10) {
      for (const ut of lr.untranslated.slice(0, 2)) {
        console.log(`   [${lang}] ${ut.key} = "${ut.value}..." (matches ${ut.matches})`);
        untranslatedCount++;
      }
      if (lr.untranslated.length > 2) {
        console.log(`   [${lang}] ... and ${lr.untranslated.length - 2} more`);
      }
    }
  }
}

// ---- CI Gate: fail on safety-critical issues ----

function countBlockingIssues(report) {
  let blocking = 0;
  const details = [];

  for (const [lang, lr] of Object.entries(report.locales)) {
    // Safety-critical keys with empty values → blocking
    const emptySafety = lr.safety_critical_issues.filter((s) => !s.has_value);
    if (emptySafety.length > 0) {
      blocking += emptySafety.length;
      details.push(`[${lang}] ${emptySafety.length} empty safety-critical key(s)`);
    }

    // Placeholder mismatches in safety-critical keys → blocking
    const safetyKeys = new Set(lr.safety_critical_issues.map((s) => s.key));
    const safetyPlaceholderErrors = lr.placeholder_mismatches.filter((p) => safetyKeys.has(p.key));
    if (safetyPlaceholderErrors.length > 0) {
      blocking += safetyPlaceholderErrors.length;
      details.push(`[${lang}] ${safetyPlaceholderErrors.length} placeholder mismatch(es) in safety keys`);
    }

    // Missing safety-critical keys → blocking
    const missingSafety = lr.missing_keys.filter((k) => SAFETY_CRITICAL_PATTERNS.some((p) => p.test(k)));
    if (missingSafety.length > 0) {
      blocking += missingSafety.length;
      details.push(`[${lang}] ${missingSafety.length} missing safety-critical key(s)`);
    }
  }

  return { blocking, details };
}

// ---- Main ----
const report = audit();

if (JSON_OUTPUT) {
  console.log(JSON.stringify(report, null, 2));
} else {
  printSummary(report);
}

// CI gate: exit 1 if any safety-critical issues are blocking
const { blocking, details } = countBlockingIssues(report);
if (blocking > 0) {
  console.error(`\n❌ CI GATE FAILED: ${blocking} safety-critical translation issue(s):`);
  for (const d of details) {
    console.error(`   ${d}`);
  }
  process.exit(1);
}

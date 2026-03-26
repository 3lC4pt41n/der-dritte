#!/usr/bin/env node
/* eslint-disable no-console */
// ============================================================
// Phase 3.2: Pluralization Audit
// ============================================================
//
// Scans all locale JSON files for keys that use {{count}} interpolation
// and checks whether proper i18next plural suffixes exist.
//
// i18next plural suffixes by language:
//   - Most languages: _one, _other
//   - PL: _one, _few, _many, _other (3 forms + other)
//   - AR: _zero, _one, _two, _few, _many, _other (6 forms)
//   - RU, UK: _one, _few, _many, _other (3 forms + other)
//
// Usage:
//   node scripts/audit-pluralization.cjs
//   node scripts/audit-pluralization.cjs --fix  (adds placeholder plural keys)
//
// Exit codes:
//   0 = all good (or --fix applied)
//   1 = missing plural forms found
// ============================================================

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.resolve(__dirname, '..', 'src', 'i18n', 'locales');

// i18next v4 plural rules (CLDR-based)
// Maps language code -> required plural suffixes
const PLURAL_RULES = {
  // Two forms (singular + other)
  de: ['_one', '_other'],
  en: ['_one', '_other'],
  es: ['_one', '_other'],
  fr: ['_one', '_other'],
  it: ['_one', '_other'],
  pt: ['_one', '_other'],
  tr: ['_one', '_other'],
  hi: ['_one', '_other'],
  bn: ['_one', '_other'],
  nl: ['_one', '_other'],
  da: ['_one', '_other'],
  id: ['_other'], // Indonesian has no singular form
  ja: ['_other'], // Japanese has no singular form
  ko: ['_other'], // Korean has no singular form
  zh: ['_other'], // Chinese has no singular form
  fa: ['_one', '_other'],
  he: ['_one', '_two', '_other'],
  // Three forms (one + few + many + other)
  ru: ['_one', '_few', '_many', '_other'],
  uk: ['_one', '_few', '_many', '_other'],
  pl: ['_one', '_few', '_many', '_other'],
  // Six forms
  ar: ['_zero', '_one', '_two', '_few', '_many', '_other'],
  // Urdu
  ur: ['_one', '_other'],
};

function flattenKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? flattenKeys(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, value]],
  );
}

function findCountKeys(flatEntries) {
  return flatEntries
    .filter(([, value]) => typeof value === 'string' && value.includes('{{count}}'))
    .map(([key]) => key);
}

function getBaseKey(key) {
  // Strip plural suffix to get the base key
  return key.replace(/_(zero|one|two|few|many|other)$/, '');
}

function audit(fix = false) {
  const localeFiles = fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json'));
  const issues = [];
  let totalCountKeys = 0;
  let totalMissing = 0;

  for (const file of localeFiles) {
    const lang = path.basename(file, '.json');
    const filePath = path.join(LOCALES_DIR, file);
    const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const flat = flattenKeys(content);
    const countKeys = findCountKeys(flat);

    if (countKeys.length === 0) continue;

    totalCountKeys += countKeys.length;
    const allKeys = new Set(flat.map(([k]) => k));
    const requiredSuffixes = PLURAL_RULES[lang] || ['_one', '_other'];

    for (const key of countKeys) {
      const base = getBaseKey(key);
      const missingSuffixes = requiredSuffixes.filter((suffix) => !allKeys.has(`${base}${suffix}`));

      if (missingSuffixes.length > 0) {
        totalMissing += missingSuffixes.length;
        issues.push({
          lang,
          key: base,
          existing: key,
          missing: missingSuffixes.map((s) => `${base}${s}`),
          requiredSuffixes,
        });
      }
    }
  }

  // Report
  console.log('=== Pluralization Audit ===\n');
  console.log(`Locale files scanned: ${localeFiles.length}`);
  console.log(`Keys using {{count}}: ${totalCountKeys}`);
  console.log(`Missing plural forms: ${totalMissing}\n`);

  if (issues.length === 0) {
    console.log('✓ No missing plural forms found.\n');
    console.log('NOTE: Currently found keys using {{count}}:');
    for (const file of localeFiles) {
      const lang = path.basename(file, '.json');
      const filePath = path.join(LOCALES_DIR, file);
      const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      const flat = flattenKeys(content);
      const countKeys = findCountKeys(flat);
      if (countKeys.length > 0) {
        console.log(`  ${lang}: ${countKeys.join(', ')}`);
      }
    }
    console.log('\nThese keys are currently NOT using i18next plural suffixes (_one, _other).');
    console.log('Consider migrating them to proper plural forms for correct pluralization.');
    return 0;
  }

  console.log('Issues found:\n');
  for (const issue of issues) {
    console.log(`  [${issue.lang}] ${issue.key}`);
    console.log(`    Existing: ${issue.existing}`);
    console.log(`    Missing:  ${issue.missing.join(', ')}`);
    console.log(`    Required suffixes for ${issue.lang}: ${issue.requiredSuffixes.join(', ')}`);
  }

  if (fix) {
    console.log('\n--fix mode: Adding placeholder plural keys...\n');
    // Group by file
    const byLang = {};
    for (const issue of issues) {
      if (!byLang[issue.lang]) byLang[issue.lang] = [];
      byLang[issue.lang].push(issue);
    }

    for (const [lang, langIssues] of Object.entries(byLang)) {
      const filePath = path.join(LOCALES_DIR, `${lang}.json`);
      const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

      for (const issue of langIssues) {
        for (const missingKey of issue.missing) {
          // Navigate to nested position and add key
          const parts = missingKey.split('.');
          let obj = content;
          for (let i = 0; i < parts.length - 1; i++) {
            if (!obj[parts[i]]) obj[parts[i]] = {};
            obj = obj[parts[i]];
          }
          const leafKey = parts[parts.length - 1];
          if (!obj[leafKey]) {
            obj[leafKey] = ''; // Empty placeholder
            console.log(`  Added: ${lang}/${missingKey}`);
          }
        }
      }

      fs.writeFileSync(filePath, JSON.stringify(content, null, 2) + '\n');
    }

    console.log('\n✓ Placeholder keys added. Fill in translations and re-run without --fix.');
    return 0;
  }

  return 1;
}

// ---- Main ----
const fix = process.argv.includes('--fix');
const exitCode = audit(fix);
process.exit(exitCode);

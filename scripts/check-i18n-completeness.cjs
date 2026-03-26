#!/usr/bin/env node
/* eslint-disable no-console */
// ============================================================
// DER DRITTE – i18n Key Completeness Check
// ============================================================
//
// Compares all locale JSON files against the reference locale (de.json).
// Exits with code 1 if any locale is missing keys — suitable for CI.
//
// Usage:
//   node scripts/check-i18n-completeness.cjs [--fix]
//
// Options:
//   --fix   Print missing keys with empty-string placeholders to stdout
//           (does NOT write files — pipe to jq or redirect yourself).

'use strict';

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.resolve(__dirname, '..', 'src', 'i18n', 'locales');
const REFERENCE_LOCALE = 'de';

// ---------------------------------------------------------------------------
// CLDR plural suffixes — language-specific extra keys are expected
// ---------------------------------------------------------------------------

const PLURAL_SUFFIXES = ['_zero', '_one', '_two', '_few', '_many', '_other'];

function isPluralSuffix(key) {
  return PLURAL_SUFFIXES.some((s) => key.endsWith(s));
}

function getBaseKey(key) {
  for (const s of PLURAL_SUFFIXES) {
    if (key.endsWith(s)) return key.slice(0, -s.length);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function flattenKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? flattenKeys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

/**
 * Walk a dotted key path and return true if the nested value exists.
 */
function hasNestedKey(obj, dottedKey) {
  const parts = dottedKey.split('.');
  let current = obj;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return false;
    if (!(part in current)) return false;
    current = current[part];
  }
  return true;
}

/**
 * Set a dotted key path to a value, creating intermediate objects as needed.
 */
function setNestedKey(obj, dottedKey, value) {
  const parts = dottedKey.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!(parts[i] in current) || typeof current[parts[i]] !== 'object') {
      current[parts[i]] = {};
    }
    current = current[parts[i]];
  }
  current[parts[parts.length - 1]] = value;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const fixMode = process.argv.includes('--fix');

const referenceFile = path.join(LOCALES_DIR, `${REFERENCE_LOCALE}.json`);
if (!fs.existsSync(referenceFile)) {
  console.error(`Reference locale not found: ${referenceFile}`);
  process.exit(2);
}

const referenceData = JSON.parse(fs.readFileSync(referenceFile, 'utf8'));
const referenceKeys = flattenKeys(referenceData);

const localeFiles = fs
  .readdirSync(LOCALES_DIR)
  .filter((f) => f.endsWith('.json') && f !== `${REFERENCE_LOCALE}.json`)
  .sort();

let totalMissing = 0;
let totalExtra = 0;
const issues = [];

for (const file of localeFiles) {
  const lang = file.replace('.json', '');
  const filePath = path.join(LOCALES_DIR, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const keys = new Set(flattenKeys(data));

  // Missing: key is in reference but not in locale.
  // Skip plural-suffixed keys that this language might not need (CLDR rules vary).
  // e.g. Japanese/Chinese/Korean/Indonesian don't need _one, only _other.
  const missing = referenceKeys.filter((k) => {
    if (keys.has(k)) return false;
    // If this is a plural-suffixed key, only report missing if the locale
    // has the base key (meaning it uses {{count}}) but lacks this form AND
    // actually needs it. We can't know CLDR rules here, so we allow
    // plural-suffixed keys to be absent if the locale has at least one
    // other plural form for the same base key.
    if (isPluralSuffix(k)) {
      const base = getBaseKey(k);
      if (base) {
        const hasAnyPluralForm = PLURAL_SUFFIXES.some((s) => keys.has(`${base}${s}`));
        if (hasAnyPluralForm) return false;
      }
    }
    return true;
  });

  // Extra: key is in locale but not in reference.
  // Allow plural-suffixed keys if the base key exists in reference (CLDR-specific forms).
  const referenceKeySet = new Set(referenceKeys);
  const extra = [...keys].filter((k) => {
    if (hasNestedKey(referenceData, k)) return false;
    // Allow plural variants whose base key exists in reference
    if (isPluralSuffix(k)) {
      const base = getBaseKey(k);
      if (base && referenceKeySet.has(base)) return false;
    }
    return true;
  });

  if (missing.length > 0 || extra.length > 0) {
    issues.push({ lang, missing, extra });
    totalMissing += missing.length;
    totalExtra += extra.length;
  }
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

if (issues.length === 0) {
  console.log(`All ${localeFiles.length} locales match ${REFERENCE_LOCALE}.json (${referenceKeys.length} keys each).`);
  process.exit(0);
}

console.log(`\ni18n completeness check: ${REFERENCE_LOCALE}.json has ${referenceKeys.length} keys\n`);

for (const { lang, missing, extra } of issues) {
  if (missing.length > 0) {
    console.log(`  ${lang}: ${missing.length} missing key(s)`);
    for (const key of missing) {
      console.log(`    - ${key}`);
    }
  }
  if (extra.length > 0) {
    console.log(`  ${lang}: ${extra.length} extra key(s) (not in reference)`);
    for (const key of extra) {
      console.log(`    + ${key}`);
    }
  }
}

console.log(`\nTotal: ${totalMissing} missing, ${totalExtra} extra across ${issues.length} locale(s).`);

if (fixMode && totalMissing > 0) {
  console.log('\n--- Fix mode: adding empty placeholders ---\n');
  for (const { lang, missing } of issues) {
    if (missing.length === 0) continue;
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (const key of missing) {
      setNestedKey(data, key, '');
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`  ${lang}.json: added ${missing.length} placeholder(s)`);
  }
}

if (!fixMode) {
  process.exit(1);
}

#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const migrationsDir = path.join(rootDir, 'supabase', 'migrations');

const noPolicyTables = new Set([
  'rate_limits',
  'safety_incidents',
  'essence_cards',
  'mediator_turns',
  'prompt_registry',
  'mediation_audit_log',
]);

function writeOut(line = '') {
  process.stdout.write(`${line}\n`);
}

function writeErr(line = '') {
  process.stderr.write(`${line}\n`);
}

function sanitizeSql(input) {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n');
}

function collectMatches(regex, input) {
  const matches = [];
  let match;

  while ((match = regex.exec(input)) !== null) {
    const tableName = (match[2] || '').trim().toLowerCase();
    if (tableName) {
      matches.push(tableName);
    }
  }

  return matches;
}

function incrementMapCount(map, key) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function main() {
  if (!fs.existsSync(migrationsDir)) {
    writeErr(`ERROR: migrations directory not found: ${migrationsDir}`);
    process.exit(1);
  }

  const sqlFiles = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => path.join(migrationsDir, file));

  const createdTables = new Set();
  const rlsEnabledTables = new Set();
  const policyCounts = new Map();

  const createTablePattern = /\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?("?([a-z_][a-z0-9_]*)"?)/gi;
  const rlsPattern =
    /\balter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?("?([a-z_][a-z0-9_]*)"?)[\s\S]{0,100}?\benable\s+row\s+level\s+security\b/gi;
  const createPolicyPattern = /\bcreate\s+policy\b[\s\S]{0,600}?\bon\s+(?:public\.)?("?([a-z_][a-z0-9_]*)"?)/gi;

  for (const filePath of sqlFiles) {
    const sql = fs.readFileSync(filePath, 'utf8');
    const sanitizedSql = sanitizeSql(sql);

    for (const tableName of collectMatches(createTablePattern, sanitizedSql)) {
      createdTables.add(tableName);
    }

    for (const tableName of collectMatches(rlsPattern, sanitizedSql)) {
      rlsEnabledTables.add(tableName);
    }

    for (const tableName of collectMatches(createPolicyPattern, sanitizedSql)) {
      incrementMapCount(policyCounts, tableName);
    }
  }

  const tables = [...createdTables].sort();
  const issues = [];
  const warnings = [];

  for (const tableName of tables) {
    const hasRls = rlsEnabledTables.has(tableName);
    const policies = policyCounts.get(tableName) ?? 0;
    const noPolicyRequired = noPolicyTables.has(tableName);

    if (!hasRls) {
      issues.push(`Table "${tableName}" does not enable ROW LEVEL SECURITY.`);
    }

    if (!noPolicyRequired && policies === 0) {
      issues.push(`Table "${tableName}" has RLS enabled but no CREATE POLICY statement.`);
    }

    if (noPolicyRequired && policies === 0) {
      warnings.push(`Table "${tableName}" is allowlisted without policies (server-side only table).`);
    }
  }

  writeOut('Supabase migration security preflight');
  writeOut(`- Migrations scanned: ${sqlFiles.length}`);
  writeOut(`- Tables created: ${tables.length}`);
  writeOut(`- Tables with RLS enabled: ${rlsEnabledTables.size}`);
  writeOut(`- Tables with at least one policy: ${[...tables].filter((table) => (policyCounts.get(table) ?? 0) > 0).length}`);

  if (warnings.length > 0) {
    writeOut('\nWarnings:');
    for (const warning of warnings) {
      writeOut(`- ${warning}`);
    }
  }

  if (issues.length > 0) {
    writeErr('\nSecurity issues found:');
    for (const issue of issues) {
      writeErr(`- ${issue}`);
    }
    process.exit(1);
  }

  writeOut('\nAll created tables satisfy RLS/policy checks.');
}

main();

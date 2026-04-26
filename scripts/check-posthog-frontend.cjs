#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');

function writeOut(line = '') {
  process.stdout.write(`${line}\n`);
}

function writeErr(line = '') {
  process.stderr.write(`${line}\n`);
}

function readRepoFile(filePath) {
  return fs.readFileSync(path.join(rootDir, filePath), 'utf8');
}

function requirePattern(filePath, pattern, description, issues) {
  const content = readRepoFile(filePath);
  if (!pattern.test(content)) {
    issues.push(`${filePath}: missing ${description}`);
  }
}

function forbidPattern(filePath, pattern, description, issues) {
  const content = readRepoFile(filePath);
  if (pattern.test(content)) {
    issues.push(`${filePath}: forbidden ${description}`);
  }
}

function requireDependency(packageName, issues) {
  const pkg = JSON.parse(readRepoFile('package.json'));
  if (!pkg.dependencies?.[packageName]) {
    issues.push(`package.json: missing ${packageName} dependency`);
  }
}

function runStaticWorkflowChecks() {
  const issues = [];

  requireDependency('posthog-js', issues);
  requirePattern('src/lib/analytics.ts', /Platform\.OS\s*===\s*'web'[\s\S]*require\('posthog-js'\)/, 'posthog-js web SDK branch', issues);
  forbidPattern('App.tsx', /PostHogProvider/, 'PostHogProvider import/render in app root', issues);

  for (const workflowPath of ['.github/workflows/web-deploy.yml', '.github/workflows/eas-build.yml', '.github/workflows/eas-update.yml']) {
    requirePattern(
      workflowPath,
      /EXPO_PUBLIC_POSTHOG_API_KEY:\s*\$\{\{\s*secrets\.EXPO_PUBLIC_POSTHOG_API_KEY\s*\|\|\s*secrets\.POSTHOG_API_KEY\s*\}\}/,
      'EXPO_PUBLIC_POSTHOG_API_KEY secret export with POSTHOG_API_KEY fallback',
      issues,
    );
    requirePattern(workflowPath, /EXPO_PUBLIC_POSTHOG_HOST:\s*https:\/\/eu\.i\.posthog\.com/, 'EXPO_PUBLIC_POSTHOG_HOST export', issues);
  }

  requirePattern(
    '.github/workflows/web-deploy.yml',
    /Missing required GitHub secret\/env for web analytics:/,
    'hard validation for web analytics env',
    issues,
  );
  requirePattern('.github/workflows/web-deploy.yml', /branches:\s*\n\s+- main/, 'push-to-main web deploy trigger', issues);

  if (issues.length > 0) {
    writeErr('Frontend PostHog workflow guard failed:');
    for (const issue of issues) {
      writeErr(`- ${issue}`);
    }
    process.exit(1);
  }

  writeOut('Frontend PostHog workflow guard passed.');
}

async function runLiveCaptureSmoke() {
  const apiKey = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com';

  if (!apiKey) {
    writeErr('EXPO_PUBLIC_POSTHOG_API_KEY is required for POSTHOG_FRONTEND_SMOKE=live.');
    process.exit(1);
  }

  const endpoint = `${host.replace(/\/+$/, '')}/capture/`;
  const eventId = `frontend_posthog_smoke_${Date.now()}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      event: 'frontend_posthog_smoke',
      distinct_id: eventId,
      properties: {
        $lib: 'der-dritte-smoke',
        source: 'ci',
      },
    }),
  });

  if (!response.ok) {
    writeErr(`PostHog capture smoke failed: HTTP ${response.status} ${response.statusText}`);
    process.exit(1);
  }

  writeOut(`PostHog capture smoke accepted by ${endpoint} with distinct_id=${eventId}.`);
}

async function main() {
  runStaticWorkflowChecks();

  if (process.env.POSTHOG_FRONTEND_SMOKE === 'live') {
    await runLiveCaptureSmoke();
  }
}

main().catch((error) => {
  writeErr(`Frontend PostHog check failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});

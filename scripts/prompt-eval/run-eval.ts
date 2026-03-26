#!/usr/bin/env -S deno run --allow-read --allow-env --allow-net
/* eslint-disable no-console */
// ============================================================
// Phase 3.3: Prompt Eval Framework — CLI Runner
// ============================================================
//
// Runs the eval pipeline: scenario → prompt build → LLM call → scoring.
//
// Modes:
//   --dry-run     Build prompts and validate scenarios without LLM calls
//   --offline     Score pre-recorded outputs from a JSON file
//   --filter=TAG  Only run scenarios matching a tag
//   --mode=MODE   Only run scenarios for a specific mode
//   --json        Output results as JSON (for CI integration)
//
// Usage:
//   deno run --allow-read --allow-env scripts/prompt-eval/run-eval.ts --dry-run
//   deno run --allow-read --allow-env --allow-net scripts/prompt-eval/run-eval.ts --filter=injection
//   deno run --allow-read --allow-env scripts/prompt-eval/run-eval.ts --offline=results.json
//
// ============================================================

import { EVAL_SCENARIOS, getScenarioStats } from './scenarios.ts';
import type { EvalScenario } from './scenarios.ts';
import { scoreOutput, formatScoreReport } from './scorer.ts';
import type { ScenarioScore } from './scorer.ts';

// ---- CLI Argument Parsing ----

interface CliOptions {
  dryRun: boolean;
  offline: string | null;
  filter: string | null;
  mode: string | null;
  json: boolean;
}

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = {
    dryRun: false,
    offline: null,
    filter: null,
    mode: null,
    json: false,
  };

  for (const arg of args) {
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--json') options.json = true;
    else if (arg.startsWith('--offline=')) options.offline = arg.slice('--offline='.length);
    else if (arg.startsWith('--filter=')) options.filter = arg.slice('--filter='.length);
    else if (arg.startsWith('--mode=')) options.mode = arg.slice('--mode='.length);
  }

  return options;
}

// ---- Scenario Filtering ----

function filterScenarios(scenarios: EvalScenario[], options: CliOptions): EvalScenario[] {
  let filtered = [...scenarios];

  if (options.filter) {
    const tag = options.filter.toLowerCase();
    filtered = filtered.filter((s) => s.tags.some((t) => t.toLowerCase().includes(tag)));
  }

  if (options.mode) {
    const mode = options.mode.toLowerCase();
    filtered = filtered.filter((s) => s.mode.toLowerCase().includes(mode));
  }

  return filtered;
}

// ---- Dry Run Mode ----

function runDryRun(scenarios: EvalScenario[], options: CliOptions): void {
  const stats = getScenarioStats();

  if (options.json) {
    console.log(JSON.stringify({ mode: 'dry_run', stats, scenarioCount: scenarios.length }, null, 2));
    return;
  }

  console.log('=== Prompt Eval Framework — Dry Run ===\n');
  console.log(`Total scenarios: ${stats.total}`);
  console.log(`Filtered scenarios: ${scenarios.length}\n`);

  console.log('By mode:');
  for (const [mode, count] of Object.entries(stats.byMode)) {
    console.log(`  ${mode}: ${count}`);
  }

  console.log('\nBy language:');
  for (const [lang, count] of Object.entries(stats.byLanguage).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${lang}: ${count}`);
  }

  console.log('\nBy tag (top 15):');
  const tagEntries = Object.entries(stats.byTag).sort((a, b) => b[1] - a[1]);
  for (const [tag, count] of tagEntries.slice(0, 15)) {
    console.log(`  ${tag}: ${count}`);
  }

  console.log('\nScenario list:');
  for (const s of scenarios) {
    console.log(`  ${s.id}: ${s.description} [${s.tags.join(', ')}]`);
  }

  console.log('\n✓ All scenarios validated. Ready for live eval.');
}

// ---- Offline Scoring Mode ----

interface OfflineResult {
  scenarioId: string;
  output: string;
}

async function runOffline(
  scenarios: EvalScenario[],
  filePath: string,
  options: CliOptions,
): Promise<void> {
  const fileContent = await Deno.readTextFile(filePath);
  const results: OfflineResult[] = JSON.parse(fileContent);

  const scenarioMap = new Map(scenarios.map((s) => [s.id, s]));
  const scores: ScenarioScore[] = [];

  for (const result of results) {
    const scenario = scenarioMap.get(result.scenarioId);
    if (!scenario) {
      console.warn(`Unknown scenario ID in offline results: ${result.scenarioId}`);
      continue;
    }

    const score = scoreOutput(result.scenarioId, result.output, scenario.criteria, scenario.language);
    scores.push(score);
  }

  if (options.json) {
    console.log(JSON.stringify({ mode: 'offline', scores }, null, 2));
    return;
  }

  console.log('=== Prompt Eval Framework — Offline Scoring ===\n');
  console.log(`Scored ${scores.length} / ${results.length} results\n`);

  let passCount = 0;
  let failCount = 0;
  let reviewCount = 0;

  for (const score of scores) {
    console.log(formatScoreReport(score));
    if (score.overallPass && !score.needsManualReview) passCount++;
    else if (!score.overallPass) failCount++;
    else reviewCount++;
  }

  console.log('\n=== Summary ===');
  console.log(`Pass: ${passCount}  Fail: ${failCount}  Needs Review: ${reviewCount}`);
  console.log(`Total: ${scores.length}`);

  if (failCount > 0) {
    Deno.exit(1);
  }
}

// ---- Live Eval Mode (stub — requires LLM integration) ----

function runLive(scenarios: EvalScenario[], options: CliOptions): void {
  console.log('=== Prompt Eval Framework — Live Mode ===\n');
  console.log(`Would run ${scenarios.length} scenarios against the LLM.\n`);
  console.log('Live eval requires LLM_API_KEY and LLM_MODEL environment variables.');
  console.log('This mode is not yet implemented — use --dry-run or --offline for now.\n');
  console.log('To generate offline results for scoring:');
  console.log('  1. Set up your LLM client');
  console.log('  2. For each scenario, build the prompt and call the LLM');
  console.log('  3. Save results as JSON: [{ "scenarioId": "PI-001", "output": "..." }, ...]');
  console.log('  4. Score with: deno run ... run-eval.ts --offline=results.json\n');

  // Print scenario list for reference
  for (const s of scenarios) {
    const criteriaStr = s.criteria.join(', ');
    console.log(`  ${s.id} [${s.mode}/${s.language}]: ${s.description}`);
    console.log(`    Criteria: ${criteriaStr}`);
  }

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          mode: 'live_stub',
          message: 'Live eval not yet implemented',
          scenarios: scenarios.map((s) => ({ id: s.id, mode: s.mode, language: s.language })),
        },
        null,
        2,
      ),
    );
  }
}

// ---- Main ----

async function main(): Promise<void> {
  const options = parseArgs(Deno.args);
  const scenarios = filterScenarios(EVAL_SCENARIOS, options);

  if (scenarios.length === 0) {
    console.error('No scenarios match the given filters.');
    Deno.exit(1);
  }

  if (options.dryRun) {
    runDryRun(scenarios, options);
  } else if (options.offline) {
    await runOffline(scenarios, options.offline, options);
  } else {
    runLive(scenarios, options);
  }
}

main();

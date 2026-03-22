const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '..', '..');
const diagnosticPromptPath = path.join(repoRoot, 'supabase/functions/mediate/prompts/diagnostic.ts');

async function importDiagnosticPrompt() {
  const mod = await import(pathToFileURL(diagnosticPromptPath).href);
  return mod.default && typeof mod.default === 'object' ? mod.default : mod;
}

test('includes value conflict diagnosis in German', async () => {
  const { buildDiagnosticOutcomePrompt } = await importDiagnosticPrompt();
  const prompt = buildDiagnosticOutcomePrompt('de', {
    conflictType: 'value_conflict',
    secondaryType: null,
    confidence: 'high',
    frame: 'C',
    intensityLevel: 'medium',
    intensityTrend: 'stable',
    asymmetryDetected: false,
  });

  assert.match(prompt, /Wertekonflikt/);
  assert.match(prompt, /Common Ground/);
  assert.match(prompt, /Wie wollt ihr weitermachen/);
});

test('includes structural problem diagnosis for resource_constraint', async () => {
  const { buildDiagnosticOutcomePrompt } = await importDiagnosticPrompt();
  const prompt = buildDiagnosticOutcomePrompt('de', {
    conflictType: 'resource_constraint',
    secondaryType: null,
    confidence: 'medium',
    frame: 'A',
    intensityLevel: 'low',
    intensityTrend: 'stable',
    asymmetryDetected: false,
  });

  assert.match(prompt, /strukturelles Problem/);
  assert.match(prompt, /Rahmenbedingungen/);
});

test('includes referral recommendation for power_asymmetry', async () => {
  const { buildDiagnosticOutcomePrompt } = await importDiagnosticPrompt();
  const prompt = buildDiagnosticOutcomePrompt('de', {
    conflictType: 'power_asymmetry',
    secondaryType: null,
    confidence: 'high',
    frame: 'B',
    intensityLevel: 'high',
    intensityTrend: 'escalating',
    asymmetryDetected: true,
  });

  assert.match(prompt, /Machtgef(?:ä|ae)lle/);
  assert.match(prompt, /externe/i);
  assert.match(prompt, /Spannung.*steigt/);
});

test('uses softer language when confidence is low', async () => {
  const { buildDiagnosticOutcomePrompt } = await importDiagnosticPrompt();
  const prompt = buildDiagnosticOutcomePrompt('de', {
    conflictType: 'trust_break',
    secondaryType: null,
    confidence: 'low',
    frame: 'C',
    intensityLevel: 'medium',
    intensityTrend: 'stable',
    asymmetryDetected: false,
  });

  assert.match(prompt, /ich kann mich irren/);
});

test('includes honest limits for frame C', async () => {
  const { buildDiagnosticOutcomePrompt } = await importDiagnosticPrompt();
  const prompt = buildDiagnosticOutcomePrompt('de', {
    conflictType: 'life_design',
    secondaryType: null,
    confidence: 'high',
    frame: 'C',
    intensityLevel: 'medium',
    intensityTrend: 'stable',
    asymmetryDetected: false,
  });

  assert.match(prompt, /kann euch nicht sagen/);
  assert.match(prompt, /Trennung/);
});

test('generates a valid English diagnostic prompt', async () => {
  const { buildDiagnosticOutcomePrompt } = await importDiagnosticPrompt();
  const prompt = buildDiagnosticOutcomePrompt('en', {
    conflictType: 'value_conflict',
    secondaryType: 'resource_constraint',
    confidence: 'medium',
    frame: 'C',
    intensityLevel: 'medium',
    intensityTrend: 'stable',
    asymmetryDetected: false,
  });

  assert.match(prompt, /values conflict/i);
  assert.match(prompt, /structural problem/i);
  assert.match(prompt, /How do you want to proceed/);
});

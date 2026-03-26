# Der Dritte — Prompt Architecture

> Last updated: 2026-03-25

## Overview

The mediation LLM receives a **system prompt** that is dynamically assembled from
multiple building blocks depending on the current scope, mode, language, and
runtime signals. This document describes how these pieces fit together.

## Entrypoints

There are two top-level orchestrators that drive prompt construction:

| Function | File | Scope |
|---|---|---|
| `runSingleLanguageFlow()` | `mediation-flow.ts` | Private + shared (monolingual) |
| `runBilingualFlow()` | `mediation-flow.ts` | Shared only (bilingual rooms) |

Both call into `stage-routing.ts` which delegates to the mode-specific prompt
builders.

## Prompt Pipeline

```
                     ┌────────────────────────────┐
                     │ mediation-flow.ts           │
                     │ runSingleLanguageFlow()     │
                     │ or runBilingualFlow()       │
                     └─────────┬──────────────────┘
                               │
                               ▼
                     ┌────────────────────────────┐
                     │ stage-routing.ts            │
                     │ buildSingleLanguagePrompt() │
                     │ or buildBilingualPrompts()  │
                     └─────────┬──────────────────┘
                               │ selects mode:
                               │
          ┌────────────────────┼────────────────────┐
          │                    │                     │
          ▼                    ▼                     ▼
   ┌──────────────┐  ┌─────────────────┐  ┌──────────────────┐
   │ PRIVATE modes │  │ SHARED_BRIDGE   │  │ DEESCALATE       │
   │ prompts/      │  │ prompts/        │  │ _REWRITE         │
   │ private.ts    │  │ shared.ts       │  │ prompts/shared.ts│
   └──────────────┘  └─────────────────┘  └──────────────────┘
```

## Modes

| Mode | Scope | Trigger | Prompt Builder |
|---|---|---|---|
| `PRIVATE_INTAKE` | private | First 1-2 messages from a user | `buildPrivateIntakePrompt()` |
| `PRIVATE_CLARIFY` | private | Messages 3+ before readiness | (uses intake prompt with different routing) |
| `PRIVATE_PREPARE_SHARED` | private | Readiness signals detected | `buildPrivatePrepareSharedPrompt()` |
| `DIAGNOSTIC_OUTCOME` | private | After transition evaluation | `buildDiagnosticOutcomePrompt()` |
| `SHARED_BRIDGE` | shared | All shared-room mediation turns | `buildSharedBridgePrompt()` |
| `DEESCALATE_REWRITE` | shared | Escalation detected in shared room | `buildDeescalateRewritePrompt()` |

## Prompt Building Blocks (Shared Bridge)

`buildSharedBridgePrompt()` in `prompts/shared.ts` assembles the system prompt
from these components:

```
 ┌─────────────────────────────────────────────────┐
 │ System Identity                                  │
 │   buildSystemIdentity(lang) or                   │
 │   buildSystemIdentityEnglish(lang)               │
 ├─────────────────────────────────────────────────┤
 │ Scope Declaration                                │
 │   "Du befindest dich im GEMEINSAMEN RAUM..."     │
 │   + visibility/quoting rules                     │
 ├─────────────────────────────────────────────────┤
 │ Async Header (conditional)                       │
 │   getAsyncOverlay(lang, intensityLevel)          │
 ├─────────────────────────────────────────────────┤
 │ Asymmetry Rule                                   │
 │   SHARED_ASYMMETRY_RULE_DE / _EN                 │
 ├─────────────────────────────────────────────────┤
 │ Conflict Frame Guidance (conditional)            │
 │   buildConflictFrameGuidance(lang, options)      │
 ├─────────────────────────────────────────────────┤
 │ Strategy Overlay                                 │
 │   buildSharedStrategyOverlay(lang, intensity,    │
 │   transitionMode)                                │
 ├─────────────────────────────────────────────────┤
 │ Frame Endpoints                                  │
 │   FRAME_ENDPOINTS_DE / _EN                       │
 ├─────────────────────────────────────────────────┤
 │ Systemic Seeing                                  │
 │   SYSTEMIC_SEEING_DE / _EN                       │
 ├─────────────────────────────────────────────────┤
 │ Tempo Sensing                                    │
 │   TEMPO_SENSING_DE / _EN                         │
 ├─────────────────────────────────────────────────┤
 │ Essence Introduction                             │
 │   ESSENCE_INTRODUCTION_DE / _EN                  │
 ├─────────────────────────────────────────────────┤
 │ Phase Transparency                               │
 │   PHASE_TRANSPARENCY_DE / _EN                    │
 ├─────────────────────────────────────────────────┤
 │ Task Instructions (variant-dependent)            │
 │   - Post-deescalation: 5 steps                   │
 │   - Opening (≤4 msgs): 7-8 steps + two-step rule │
 │   - Follow-up (>4 msgs): bullet-point guidance    │
 ├─────────────────────────────────────────────────┤
 │ Step Tag Instruction                             │
 │   STEP_TAG_INSTRUCTION_DE / _EN                  │
 │   <!-- step:true/false --> marker                 │
 ├─────────────────────────────────────────────────┤
 │ Structured Output Format (S6-light)              │
 │   STRUCTURED_OUTPUT_DE / _EN                     │
 │   JSON envelope: target, content,                │
 │   internal_reasoning                             │
 └─────────────────────────────────────────────────┘
```

### Variant Selection

The shared bridge prompt has **three variants** per language, selected by:

1. `lastModeWasDeescalate === true` → Post-deescalation variant (shorter, warmer)
2. `messageCount <= 4` → Opening variant (full task list, higher word limit)
3. `messageCount > 4` → Follow-up variant (lighter guidance, lower word limit)

### Dynamic Inputs

| Input | Source | Effect |
|---|---|---|
| `language` | User profile / detection | DE or EN prompt base |
| `messageCount` | Context builder | Variant selection |
| `lastModeWasDeescalate` | Previous message metadata | Variant selection |
| `bridgeStrategy` | `situation-gate.ts` | `standard` / `two_step` / `frame_only` |
| `intensityLevel` | `assessIntensity()` | Overlay content + token budget |
| `transitionMode` | Room state | `LIVE_SHARED` / `ASYNC_SHARED` |
| `conflictClassification` | `assessIntensity()` | Frame guidance (A/B/C) |

## Overlay System

Overlays are additional prompt blocks injected between the base instructions:

| Overlay | When Applied | Source |
|---|---|---|
| Async Overlay | `asyncMode === true` | `getAsyncOverlay()` |
| Strategy Overlay | Always (shared bridge) | `buildSharedStrategyOverlay()` |
| Structure Surfacing | Private mode, structure detected | `buildStructureSurfacingOverlay()` |
| Memory Overlay | Memory context available | `buildMemoryOverlay()` |
| Exit Gate Override | Exit assessment suggests soft impulse | `evaluateSharedExit()` |

## Guardrails

### Forbidden Output Patterns
140 regex patterns across 22 languages in `config/forbidden-patterns.ts`.
Checked via `enforceOutputRules()` after every LLM call. Violation triggers
a single retry at temperature 0.2 with a language-specific reminder.

### Safety Classification
Two-stage system in `safety-classifier.ts` + `safety-handler.ts`:
1. Rule-based keyword detection (fast, synchronous)
2. LLM-based ambiguity classification (gpt-4.1-mini)

Fail-safe: all error paths default to `crisis: true`.

### Structured Output (S6-light)
Shared bridge responses are wrapped in a JSON envelope:
```json
{
  "target": "both | person_a | person_b",
  "content": "visible mediator text",
  "internal_reasoning": "audit-only reasoning"
}
```
Parser falls back to raw freitext if JSON parsing fails.

## Prompt Versioning

Version strings are tracked in `mediation-flow.ts`:

```typescript
const PROMPT_VERSIONS = {
  PRIVATE_INTAKE: 'private_intake:v2.1',
  PRIVATE_PREPARE_SHARED: 'private_prepare:v2.1',
  DIAGNOSTIC_OUTCOME: 'diagnostic_outcome:v1.0',
  PRIVATE_CLARIFY: 'private_clarify:v2.1',
  SHARED_BRIDGE: 'shared_bridge:v2.1',
  DEESCALATE_REWRITE: 'deescalate:v2.1',
};
```

Every mediation turn logs its prompt version via `logMediationTurn()`.

## File Map

| File | Lines | Purpose |
|---|---|---|
| `prompts/shared.ts` | ~1,900 | Shared bridge + deescalation prompts |
| `prompts/private.ts` | ~560 | Private room prompts |
| `prompts/essence.ts` | ~230 | GFK essence generation prompts |
| `prompts/diagnostic.ts` | ~210 | Diagnostic outcome prompts |
| `prompts/memory.ts` | ~130 | Memory overlay prompts |
| `prompts/referral.ts` | ~60 | Safe frame referral prompts |
| `prompts/shared-exit.ts` | ~55 | Exit/pause prompts |
| `stage-routing.ts` | ~350 | Mode selection + prompt orchestration |
| `mediation-flow.ts` | ~1,000 | Flow orchestration + turn logging |
| `config/forbidden-patterns.ts` | ~240 | Output guardrail patterns |
| `safety-classifier.ts` | ~200 | LLM-based safety classification |
| `safety-handler.ts` | ~250 | Two-stage safety gate |
| `prompt-registry.ts` | ~134 | Runtime prompt block reader with DB fallback |
| `__tests__/prompt-invariants.test.ts` | ~283 | CI guardrails for prompt properties |
| `__tests__/injection-hardening.test.ts` | ~370 | Adversarial injection resistance tests |
| `__tests__/safety-failsafe.test.ts` | ~100 | Safety fail-safe behavior tests |

### Quality & Eval Tooling

| File | Purpose |
|---|---|
| `scripts/prompt-eval/scenarios.ts` | 50 eval scenarios across all modes + languages |
| `scripts/prompt-eval/scorer.ts` | Automated output scoring (20 quality criteria) |
| `scripts/prompt-eval/run-eval.ts` | CLI runner (dry-run, offline, live modes) |
| `scripts/prompt-eval/eval-framework.test.ts` | Self-tests for scenario + scorer validation |
| `scripts/audit-pluralization.cjs` | Plural form audit for all 22 locales |
| `scripts/audit-translation-quality.cjs` | Translation gap analysis for reviewer handoff |
| `scripts/check-i18n-completeness.cjs` | CI: missing key detection across locales |

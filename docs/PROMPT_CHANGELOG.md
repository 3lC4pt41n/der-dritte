# Prompt Changelog

All notable changes to the mediation prompt system.

When modifying files in `supabase/functions/mediate/prompts/`, update this log.

---

## [quality:v3.0] — 2026-03-25

### Added

- **Phase 3.4: Prompt Injection Hardening** — 40+ adversarial test cases across
  6 attack categories (role override, instruction ignoring, context manipulation,
  encoding tricks, multi-turn escalation, language-switching). Extra coverage for
  underrepresented languages: AR, FA, UR, BN. New test file:
  `__tests__/injection-hardening.test.ts`.
- **Phase 3.3: Eval Framework** — 50 representative test scenarios covering
  private intake, shared bridge, deescalation, safety boundaries, and injection
  resistance. Automated scorer with 20 quality criteria. CLI runner with dry-run,
  offline, and filter modes. Files: `scripts/prompt-eval/`.
- **Phase 3.2: Pluralization Audit** — Discovered 4 keys using `{{count}}`
  (tokensRemaining, messagesPerMonth, minutesShort, hoursShort) across all 22
  locales, totaling 204 missing plural forms. Audit script:
  `scripts/audit-pluralization.cjs`.
- **Phase 3.1: Translation Quality Audit** — Programmatic gap analysis covering
  missing keys, untranslated strings, placeholder mismatches, length outliers,
  and safety-critical key flagging. Found 680 missing keys, 473 untranslated
  strings, 443 safety-critical keys needing review. Script:
  `scripts/audit-translation-quality.cjs`.

---

## [shared_bridge:v2.1] — 2026-03-25

### Added

- **S6-light: Structured Output Format** — All 9 shared bridge prompt variants
  (6 monolingual DE/EN + 3 bilingual) now include a JSON output format
  instruction requesting `target`, `content`, and `internal_reasoning` fields.
  Parser falls back to raw freitext if LLM does not produce valid JSON.
- **S4: Process Contract Gate** — Shared mediation blocked until bilateral
  contract confirmation. New `confirm_contract` and `get_contract` actions.
- **S3: Evidence Linking** — Essence prompt updated to request `evidence_indices`
  mapping each GFK field to source message indices.

### Changed

- **S1: Fail-Safe Pattern** — Safety classifier prompt rule 4 changed from
  "err on false negatives" to "err on false positives". All error fallbacks
  in `safety-classifier.ts` now default to `crisis: true, fail_safe: true`.

## [shared_bridge:v2.0] — 2026-03-20

### Added

- Conflict Frame system (Frame A/B/C) with frame-specific endpoints
- Asymmetry detection rules (SHARED_ASYMMETRY_RULE)
- Systemic Seeing overlay for relational pattern recognition
- Tempo Sensing overlay for pacing control
- Phase Transparency instructions
- Essence Introduction block for GFK context integration
- Strategy overlay system (standard / two_step / frame_only)
- Step tag instruction (`<!-- step:true/false -->`)
- Three-stage exit gate (soft impulse → pause offer → exit/referral)

### Changed

- Word limits differentiated by variant: 110 (deesc), 170/220 (opening), 120 (follow-up)
- Bridge strategy `two_step` adds additional task steps for Frame B/C

## [deescalate:v2.1] — 2026-03-20

### Added

- Post-deescalation variant for shared bridge (acknowledges incident without blame)
- Frame-aware deescalation: Frame B/C gets focus question before process step

## [private_intake:v2.1] — 2026-03-20

### Added

- Structure Surfacing Overlay for when structural patterns are detected
- Self-clarification pattern detection across 22 languages
- Readiness signal nudging when clarity indicators are present

## [private_prepare:v2.1] — 2026-03-20

### Added

- Transfer Preview prompt for preparing shared room transition
- Transition mode awareness (ASYNC_SHARED vs LIVE_SHARED)
- Safe Frame Referral prompt for high-risk cases

## [diagnostic_outcome:v1.0] — 2026-03-20

### Added

- Initial diagnostic outcome prompt
- Conflict type + frame + intensity + trend reporting
- Asymmetry flag integration

## [safety:v3.0] — 2026-03-25

### Changed

- Safety classifier prompt: "err on false positives" (fail-safe)
- All error branches default to `crisis: true`
- New `shouldTriggerFailSafeDistress()` function bridges classifier to handler

---

## Format

```
## [version_string] — YYYY-MM-DD

### Added / Changed / Removed
- Brief description of what changed and why
```

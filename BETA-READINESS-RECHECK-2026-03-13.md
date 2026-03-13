# Der Dritte - Beta Readiness Re-Check (2026-03-13)

## Kontext

- Anlass: Re-Check nach den letzten Umsetzungs-Commits (`feat: implement Beta-Readiness Phase 1-3`, `ci: add EAS Build workflow for Expo`).
- Ziel: Aktuellen Reifegrad neu bewerten und klar benennen, was bis **10/10** fehlt.

## Ausgefuehrte Verifikation (lokal)

- `npm run typecheck` -> **PASS**
- `npm run test:unit` -> **PASS** (8/8 Tests)
- `npm run build:check` -> **PASS**
- `npm run format:check` -> **PASS**
- `npm run lint` -> **nicht belastbar pruefbar** (Umgebungsbedingter Netzwerkfehler beim nativen Resolver-Download)
- `npm run test:e2e:headless` -> **FAIL in Umgebung** (Maestro CLI fehlt lokal)

## Gesamtbewertung (neu)

- **Aktuelle Gesamtwertung: 8.4 / 10**
- **Closed Beta:** GO mit Auflagen
- **10/10 Release Readiness:** NO-GO bis die unten genannten Punkte erledigt sind

| Kategorie                    | Score |
| ---------------------------- | ----: |
| Code/Architektur             |   8.8 |
| Sicherheit/Datenschutz       |   8.2 |
| Tests                        |   6.8 |
| Funktionale Vollstaendigkeit |   8.9 |
| UX/Onboarding                |   8.4 |
| CI/CD                        |   7.8 |
| Monitoring/Observability     |   7.2 |
| Rechtliches/Compliance       |   8.6 |

## Wichtigste Luecken bis 10/10

### 1) E2E-Tests teils defekt und zu schmal

- Logout-Selector veraltet: Test nutzt `home-logout-button`, UI hat `home-settings-button`, Logout liegt in Settings.
- Belege:
  - `tests/e2e/flows/auth.test.yaml:13`
  - `src/screens/HomeScreen.tsx:152`
  - `src/screens/SettingsScreen.tsx:110`

### 2) Supabase Deploy-Pipeline deployed `delete-account` nicht

- Workflows deployen aktuell nur `mediate`.
- Belege:
  - `.github/workflows/supabase-deploy.yml:66`
  - `.github/workflows/supabase-deploy-staging.yml:117`

### 3) EAS Submit-Konfiguration noch mit Platzhaltern

- `ascAppId` / `appleTeamId` sind nicht gesetzt.
- Belege:
  - `eas.json:28`
  - `eas.json:29`

### 4) Rate Limiting ist in-memory (nicht instanzuebergreifend)

- Prozeslokale Map statt verteilter Begrenzung.
- Beleg:
  - `supabase/functions/mediate/index.ts:1350`

### 5) LLM-Aufruf ohne dediziertes Timeout/Retry

- `callLLM` nutzt direkten `fetch` ohne Abort/Retry-Strategie.
- Beleg:
  - `supabase/functions/mediate/index.ts:1214`

### 6) Passwort-Recovery nicht Ende-zu-Ende

- Reset-Mail wird ausgelost, aber kein kompletter In-App-Recovery-Flow (Deep Link + Password Update) nachweisbar.
- Belege:
  - `src/screens/AuthScreen.tsx:73`
  - `App.tsx:56`

### 7) Legal-Delivery fragil + Inkonsistenz in Rechtsdokumenten

- Hardcoded Legal-Base-URL.
- Namensinkonsistenz `Ergenthaler` vs `Mergenthaler`.
- Belege:
  - `src/screens/LegalScreen.tsx:8`
  - `docs/legal/terms.html:181`
  - `docs/legal/privacy.html:181`

### 8) Typinkonsistenz nach Account-Deletion-Migration

- DB erlaubt `rooms.created_by = NULL`, TypeScript-Modell weiterhin `string`.
- Belege:
  - `supabase/migrations/009_account_deletion.sql:50`
  - `src/types/index.ts:26`

## 5-Tage-Plan auf 10/10 (PR-Schnitt + DoD)

| Tag | PR                                      | Scope                                                             | Hauptdateien                                                                                     | DoD                                                                      | Wer            | Aufwand |
| --- | --------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | -------------- | ------- |
| 1   | `codex/beta-deploy-parity`              | Supabase Deploy parity: `delete-account` mitdeployen + Smoke-Test | `.github/workflows/supabase-deploy.yml`, `.github/workflows/supabase-deploy-staging.yml`         | Beide Workflows deployen `mediate` + `delete-account`, Smoke-Tests gruen | Codex          | 2-3h    |
| 1   | `codex/beta-eas-release-ready`          | EAS Submit produktionsfaehig (ohne Platzhalter) + Preflight       | `eas.json`, `scripts/validate-build.sh`, `.env.example`                                          | Keine `YOUR_*` Platzhalter, Build-Check failt bei fehlenden Release-IDs  | Codex + Mensch | 2-4h    |
| 2   | `codex/beta-distributed-rate-limit`     | Instanzuebergreifendes Rate Limit (DB/RPC-basiert)                | `supabase/functions/mediate/index.ts`, `supabase/migrations/*`                                   | Kein In-Memory-Limiter mehr, stabil bei parallelen Instanzen             | Codex          | 6-8h    |
| 2   | `codex/beta-llm-timeout-retry`          | `callLLM` hardenen (Timeout + Retry + Error-Telemetrie)           | `supabase/functions/mediate/index.ts`, `supabase/functions/_shared/sentry.ts`                    | Kontrollierte Timeouts/Retry, keine haengenden Requests                  | Codex          | 3-5h    |
| 3   | `codex/beta-password-recovery-complete` | Vollstaendiger Passwort-Recovery-Flow                             | `App.tsx`, `src/navigation/AppNavigator.tsx`, `src/screens/AuthScreen.tsx`, `src/types/index.ts` | Deep-Link-Recovery + Passwort-Update Ende-zu-Ende                        | Codex          | 5-7h    |
| 3   | `codex/beta-type-nullability-fix`       | TS-Nullability an DB anpassen                                     | `src/types/index.ts`, `src/lib/db/rooms.ts`                                                      | Kein Typdrift zu `rooms.created_by`                                      | Codex          | 1-2h    |
| 4   | `codex/beta-legal-hardening`            | Legal robust machen + Namensfix in Dokumenten                     | `src/screens/LegalScreen.tsx`, `.env.example`, `docs/legal/*.html`                               | Keine hardcoded URL-Abhaengigkeit, konsistente Rechtsangaben             | Codex + Mensch | 3-4h    |
| 5   | `codex/beta-e2e-stabilization`          | E2E reparieren + kritische Journeys erweitern                     | `tests/e2e/flows/*.yaml`, `scripts/run-maestro.sh`, `tests/README.md`                            | Auth/Settings/Onboarding/Legal/Shared-Translation/Paywall E2E gruen      | Codex + Mensch | 1 Tag   |
| 5   | `codex/beta-observability-closeout`     | Analytics-Events auf Kernfunnel + Alerting-Runbook                | `src/lib/analytics.ts`, `App.tsx`, `src/screens/HomeScreen.tsx`, `src/screens/PaywallScreen.tsx` | Events fuer zentrale Funnel-Schritte + dokumentiertes Alerting           | Codex + Mensch | 4-6h    |

## Exit-Gate fuer 10/10

1. `typecheck`, `unit`, `build:check`, `format:check` gruen.
2. E2E im CI mit Secrets stabil gruen.
3. Supabase Staging/Prod deployen beide Edge Functions inkl. Smoke-Tests.
4. Keine Release-Platzhalter in `eas.json`.
5. Passwort-Recovery Ende-zu-Ende verifiziert.
6. Verteilter Rate-Limiter + LLM Timeout/Retry aktiv.

## Hinweis zur Pruefbarkeit

- Runtime-Verhalten in echten Stores/realen Endgeraeten und externen Dashboards (Sentry/PostHog/RevenueCat-Backend) wurde in diesem lokalen Re-Check nicht live verifiziert.

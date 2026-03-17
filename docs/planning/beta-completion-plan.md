# Beta-Completion-Plan — "Der Dritte"

**Erstellt:** 13. März 2026
**Basis:** Beta-Readiness-Recheck (8.4/10 → Ziel: 10/10)
**Status:** Closed Beta GO mit Auflagen — diese 8 Lücken schließen für vollen Release

---

## Ausgangslage

Phase 1–3 des ursprünglichen Beta-Launch-Plans sind komplett. Der Recheck vom 13.03. bestätigt 8.4/10 und identifiziert 8 verbleibende Lücken. Keine davon ist architektonisch — alles sind gezielte Fixes auf einem soliden Fundament.

---

## 5-Tage-Plan

### Tag 1 — Deploy-Parity + EAS Release-Ready

#### PR 1: `codex/beta-deploy-parity`

**Problem:** Supabase-Workflows deployen nur `mediate`, nicht `delete-account`.
**Scope:** Beide Deploy-Workflows um `delete-account` erweitern + Smoke-Test.

| Datei                                           | Änderung                              |
| ----------------------------------------------- | ------------------------------------- |
| `.github/workflows/supabase-deploy.yml`         | `delete-account` Deploy-Step ergänzen |
| `.github/workflows/supabase-deploy-staging.yml` | `delete-account` Deploy-Step ergänzen |

**DoD:** Beide Workflows deployen `mediate` + `delete-account`. Smoke-Tests grün.
**Wer:** Codex | **Aufwand:** 2–3h

#### PR 2: `codex/beta-eas-release-ready`

**Problem:** `eas.json` enthält Platzhalter für `ascAppId` und `appleTeamId`.
**Scope:** Platzhalter entfernen, Preflight-Validierung einbauen.

| Datei                       | Änderung                                             |
| --------------------------- | ---------------------------------------------------- |
| `eas.json`                  | Platzhalter durch echte Werte ersetzen (Tim liefert) |
| `scripts/validate-build.sh` | Check: Build failt bei fehlenden Release-IDs         |
| `.env.example`              | Dokumentation der benötigten Werte                   |

**DoD:** Keine `YOUR_*` Platzhalter. Build-Check failt bei fehlenden Release-IDs.
**Wer:** Codex + Tim | **Aufwand:** 2–4h

---

### Tag 2 — Backend-Hardening

#### PR 3: `codex/beta-distributed-rate-limit`

**Problem:** Rate Limiting ist prozesslokal (In-Memory-Map). Bei mehreren Edge-Function-Instanzen greift es nicht.
**Scope:** DB/RPC-basiertes Rate Limiting.

| Datei                                       | Änderung                                        |
| ------------------------------------------- | ----------------------------------------------- |
| `supabase/functions/mediate/index.ts`       | In-Memory-Limiter durch DB-Call ersetzen        |
| `supabase/migrations/010_rate_limiting.sql` | Neue Tabelle + RPC für verteiltes Rate Limiting |

**DoD:** Kein In-Memory-Limiter mehr. Stabil bei parallelen Instanzen.
**Wer:** Codex | **Aufwand:** 6–8h

#### PR 4: `codex/beta-llm-timeout-retry`

**Problem:** `callLLM` nutzt direkten `fetch` ohne Abort/Retry.
**Scope:** Timeout + Retry + Error-Telemetrie für LLM-Aufrufe.

| Datei                                  | Änderung                                       |
| -------------------------------------- | ---------------------------------------------- |
| `supabase/functions/mediate/index.ts`  | `AbortController` + Retry-Logik in `callLLM()` |
| `supabase/functions/_shared/sentry.ts` | Error-Telemetrie für LLM-Timeouts              |

**DoD:** Kontrollierte Timeouts (30s), max 2 Retries, keine hängenden Requests. Sentry-Breadcrumbs bei Timeout/Retry.
**Wer:** Codex | **Aufwand:** 3–5h

---

### Tag 3 — Auth + Types

#### PR 5: `codex/beta-password-recovery-complete`

**Problem:** Reset-Mail wird ausgelöst, aber kein Deep-Link-Handling für den Recovery-Flow.
**Scope:** Vollständiger In-App Password-Recovery-Flow.

| Datei                                 | Änderung                                     |
| ------------------------------------- | -------------------------------------------- |
| `App.tsx`                             | Deep-Link-Handling für Supabase Recovery-URL |
| `src/navigation/AppNavigator.tsx`     | PasswordResetScreen in Navigation            |
| `src/screens/AuthScreen.tsx`          | Recovery-State-Handling                      |
| `src/screens/PasswordResetScreen.tsx` | Neuer Screen: Neues Passwort setzen          |
| i18n-Dateien (6 Sprachen)             | Übersetzungen für Recovery-Flow              |

**DoD:** Deep-Link öffnet App → User kann neues Passwort setzen → Login mit neuem Passwort.
**Wer:** Codex | **Aufwand:** 5–7h

#### PR 6: `codex/beta-type-nullability-fix`

**Problem:** DB erlaubt `rooms.created_by = NULL` (nach Account-Deletion), TypeScript-Typ sagt `string`.
**Scope:** TS-Typen an DB-Schema anpassen.

| Datei                 | Änderung                                            |
| --------------------- | --------------------------------------------------- |
| `src/types/index.ts`  | `created_by: string` → `created_by: string \| null` |
| `src/lib/db/rooms.ts` | Null-Checks wo `created_by` verwendet wird          |

**DoD:** Kein Typdrift zwischen DB und TypeScript. `typecheck` grün.
**Wer:** Codex | **Aufwand:** 1–2h

---

### Tag 4 — Legal-Hardening

#### PR 7: `codex/beta-legal-hardening`

**Problem:** Hardcoded Legal-Base-URL + Namensinkonsistenz (`Ergenthaler` vs `Mergenthaler`).
**Scope:** Legal-URLs konfigurierbar machen, Namen korrigieren.

| Datei                         | Änderung                                   |
| ----------------------------- | ------------------------------------------ |
| `src/screens/LegalScreen.tsx` | Base-URL aus Config/Env statt hardcoded    |
| `.env.example`                | `EXPO_PUBLIC_LEGAL_BASE_URL` dokumentieren |
| `docs/legal/terms.html`       | Name korrigieren → `Mergenthaler`          |
| `docs/legal/privacy.html`     | Name korrigieren → `Mergenthaler`          |

**DoD:** Keine hardcoded URL-Abhängigkeit. Konsistente Rechtsangaben. Alle Dokumente sagen `Mergenthaler`.
**Wer:** Codex + Tim (Prüfung) | **Aufwand:** 3–4h

---

### Tag 5 — Tests + Observability

#### PR 8: `codex/beta-e2e-stabilization`

**Problem:** E2E-Tests nutzen veraltete Selektoren (z.B. `home-logout-button` statt `home-settings-button`). Zu wenige Flows.
**Scope:** Bestehende E2E reparieren + kritische Journeys ergänzen.

| Datei                            | Änderung                                                    |
| -------------------------------- | ----------------------------------------------------------- |
| `tests/e2e/flows/auth.test.yaml` | Logout-Selector fix (Settings → Logout)                     |
| `tests/e2e/flows/*.yaml`         | Neue Flows: Onboarding, Legal, Settings, Shared-Translation |
| `scripts/run-maestro.sh`         | Maestro-Runner-Script für lokale + CI-Ausführung            |
| `tests/README.md`                | Test-Dokumentation                                          |

**DoD:** Auth/Settings/Onboarding/Legal E2E grün. Maestro-Setup dokumentiert.
**Wer:** Codex + Tim (Maestro-Setup) | **Aufwand:** ~1 Tag

#### PR 9: `codex/beta-observability-closeout`

**Problem:** Analytics-Events decken den Kernfunnel nicht ab. Kein Alerting-Runbook.
**Scope:** Funnel-Events + Alerting-Dokumentation.

| Datei                           | Änderung                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/lib/analytics.ts`          | Events: `room_created`, `message_sent`, `mediation_received`, `paywall_viewed`, `purchase_completed` |
| `App.tsx`                       | App-Lifecycle-Events                                                                                 |
| `src/screens/HomeScreen.tsx`    | Room-Created-Event                                                                                   |
| `src/screens/PaywallScreen.tsx` | Paywall-Events                                                                                       |
| `docs/ALERTING-RUNBOOK.md`      | Dokumentiertes Alerting für Sentry + PostHog                                                         |

**DoD:** Events für alle Funnel-Schritte. Alerting-Runbook vorhanden.
**Wer:** Codex + Tim (PostHog-Dashboard) | **Aufwand:** 4–6h

---

## Exit-Gate für 10/10

Alle diese Kriterien müssen erfüllt sein:

1. `npm run typecheck` ✅
2. `npm run test:unit` ✅
3. `npm run build:check` ✅
4. `npm run format:check` ✅
5. E2E im CI mit Secrets stabil grün
6. Supabase Staging + Prod deployen **beide** Edge Functions (`mediate` + `delete-account`) inkl. Smoke-Tests
7. Keine Release-Platzhalter in `eas.json`
8. Passwort-Recovery Ende-zu-Ende verifiziert (Deep Link → neues Passwort → Login)
9. Verteilter Rate-Limiter aktiv (kein In-Memory)
10. LLM Timeout/Retry aktiv
11. Legal-Dokumente konsistent (`Mergenthaler`), URLs konfigurierbar
12. `rooms.created_by` Nullability in TS und DB synchron

---

## Aufgabenverteilung

| Wer          | Tasks                                                                                                                   | Aufwand |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- | ------- |
| **Codex/AI** | PR 1, 3, 4, 5, 6 (komplett), PR 2, 7, 8, 9 (Code-Anteil)                                                                | ~30–40h |
| **Tim**      | Apple Team ID + ASC App ID liefern, Namenskorrektur prüfen, Maestro lokal einrichten, PostHog-Dashboard, Secrets setzen | ~4–6h   |

---

## Secrets-Checkliste (Tim — Supabase Dashboard + EAS)

| Secret                              | Wo                                                       | Status   |
| ----------------------------------- | -------------------------------------------------------- | -------- |
| `SENTRY_DSN`                        | Supabase Secrets + EAS Secret (`EXPO_PUBLIC_SENTRY_DSN`) | ⬜ Offen |
| `EXPO_PUBLIC_POSTHOG_API_KEY`       | EAS Secret                                               | ⬜ Offen |
| `POSTHOG_API_KEY`                   | Supabase Secrets (falls Edge Functions tracken)          | ⬜ Offen |
| `SAFETY_ALERT_WEBHOOK_URL`          | Supabase Secrets                                         | ⬜ Offen |
| `SAFETY_ALERT_WEBHOOK_BEARER_TOKEN` | Supabase Secrets                                         | ⬜ Offen |
| `CORS_ALLOWED_ORIGINS`              | Supabase Secrets                                         | ⬜ Offen |
| Apple Team ID                       | `eas.json`                                               | ⬜ Offen |
| ASC App ID                          | `eas.json`                                               | ⬜ Offen |
| RevenueCat API Keys                 | `.env` / EAS Secrets                                     | ⬜ Offen |

---

_Erstellt: 13. März 2026 — basierend auf Beta-Readiness-Recheck (8.4/10)_

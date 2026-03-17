# Beta-Readiness Re-Audit - Der Dritte (2026-03-14)

## Scope und Methodik

- Datum: 2026-03-14
- Audit-Typ: Vollstaendiger Re-Audit nach den letzten Umsetzungen
- Geprueft: App-Code, Supabase-Migrations, Edge Functions, Tests, CI/CD, Legal-Artefakte
- Wichtig: Binardateien (`Der_Dritte_Pitch_Deck.pptx`, `Der_Dritte_Pitch_Deck.pdf`) sind nicht sinnvoll code-auditierbar.

## Frische technische Verifikation (lokal)

- `npm run typecheck` -> PASS
- `npm run lint` -> PASS
- `npm run test:unit` -> PASS (8/8)
- `npm run build:check` -> PASS
- `npm run test:e2e:headless` -> FAIL lokal (Maestro CLI fehlt), laut Script erwartbar (`scripts/run-maestro.sh:12-19`)

## Delta zu den letzten Reports

- Gegenueber `BETA-READINESS-AUDIT-v4.md` sind viele vormals fehlende Punkte inzwischen umgesetzt (Password Reset, SSO, Legal, Monitoring-Basis, Staging/Deploy-Hardening).
- Gegenueber `docs/AUDIT-V5-POST-FIX.md` (10/10-Claim) bleibt ein kritischer Security-Blocker offen: RPC-Berechtigungen fuer Token-Minting sind nicht vollstaendig gehaertet (Details in Kategorie 2).

---

## TEIL 1: Bewertung nach Kategorie (1-10)

### Kategorie 1: Code-Qualitaet & Architektur - 8/10

Kurzfazit: Gute Trennung und saubere TS-Basis, aber mit Architektur- und Wartungsrisiken.

- TypeScript strict aktiv und aktuell gruen: `tsconfig.json:3-8`, `tsconfig.app.json:2-7`, `package.json:15`, lokaler Lauf PASS.
- Sehr gute Trennung im Chat-Flow durch DI und pure function: `src/hooks/chatRoom/sendMessageFlow.ts:13-63`, Nutzung in `src/hooks/useChatRoom.ts:226-310`.
- Error Boundary + Retry vorhanden: `src/components/ScreenErrorBoundary.tsx:17-53`.
- Konsistente Fehlerpfade im Send-Flow: `src/hooks/chatRoom/sendMessageFlow.ts:64-147`.
- Architektur-Risiko: monolithische Edge Function (`2058` Zeilen) mit sehr vielen Verantwortlichkeiten: `supabase/functions/mediate/index.ts:1-2058`.
- Wichtiger Scope-Gap: App-Typecheck schliesst Edge Functions aus (`supabase/**`), dadurch keine TS-Sicherheitsgarantie fuer den zentralen Backend-Path in CI: `tsconfig.app.json:7`.
- Dead/unused code Hinweise:
- Unbenutzte Exports: `src/lib/db/messages.ts:49`, `src/lib/db/rooms.ts:175`, `src/types/index.ts:77-107`.
- Unbenutzter Style-Key: `src/screens/HomeScreen.tsx:229`.
- i18n-`mediation` Block aktuell nicht referenziert im App-Code: `src/i18n/locales/en.json:242-250`.

### Kategorie 2: Sicherheit & Datenschutz - 6/10

Kurzfazit: RLS/Safety/Auth insgesamt stark, aber ein kritischer RPC-Berechtigungsfehler blockiert Beta.

#### RLS-Status ueber alle Tabellen/Migrations

| Tabelle              | RLS aktiv | Evidenz                                                                                                         |
| -------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| `profiles`           | Ja        | `supabase/migrations/001_initial_schema.sql:20`                                                                 |
| `rooms`              | Ja        | `supabase/migrations/001_initial_schema.sql:66`                                                                 |
| `room_participants`  | Ja        | `supabase/migrations/001_initial_schema.sql:83`                                                                 |
| `threads`            | Ja        | `supabase/migrations/001_initial_schema.sql:131`                                                                |
| `messages`           | Ja        | `supabase/migrations/001_initial_schema.sql:198`, Update fuer `target_user_id` in `006_dual_language.sql:36-74` |
| `essences`           | Ja        | `supabase/migrations/001_initial_schema.sql:274`                                                                |
| `user_tokens`        | Ja        | `supabase/migrations/002_token_system.sql:19`                                                                   |
| `token_transactions` | Ja        | `supabase/migrations/002_token_system.sql:56`                                                                   |
| `safety_incidents`   | Ja        | `supabase/migrations/007_safety_incidents.sql:19`                                                               |
| `rate_limits`        | Ja        | `supabase/migrations/010_rate_limiting.sql:16`                                                                  |

#### Kritischer Blocker

- `add_tokens_internal` und `refill_subscription_tokens` sind `SECURITY DEFINER`, aber es wird nur von `anon`/`authenticated` revoked, nicht von `PUBLIC`: `supabase/migrations/003_fixes.sql:92-126`.
- Bei Postgres-Default-Privilegien bedeutet fehlendes `REVOKE ... FROM PUBLIC` typischerweise weiterhin ausfuehrbar fuer Client-Rollen.
- Impact: potenzielles unautorisiertes Token-Minting per RPC (Monetization-Bypass / Abuse).

#### Positiv umgesetzt

- Rate-Limit-Hardening fuer `check_rate_limit`/`cleanup_rate_limits` jetzt sauber mit `PUBLIC/anon/authenticated` revoke und service_role-only grant: `supabase/migrations/011_harden_rate_limit_permissions.sql:7-22`.
- Fail-closed Rate-Limit in Edge Function (kein Bypass bei RPC-Fehler): `supabase/functions/mediate/index.ts:1395-1416`, Handler `1484-1495`.
- Auth/JWT abgesichert:
- Function config: `supabase/config.toml:19-23`.
- Runtime-Auth-Checks: `supabase/functions/mediate/index.ts:1437-1462`, `supabase/functions/delete-account/index.ts:29-51`.
- CORS-Allowlist umgesetzt: `supabase/functions/_shared/cors.ts:10-29`, Block disallowed origin in Functions (`mediate`: `1433-1435`, `delete-account`: `20-22`).
- Safety-System robust:
- Pattern-Erkennung: `supabase/functions/mediate/index.ts:836-881`.
- Lokalisierte Safety-Responses: `883-969`.
- Incident-Logging + Webhook-Delivery-Tracking: `1619-1675`.
- Client-Hotlines in 6 Sprachen: `src/lib/safetyContacts.ts:15-115`.

#### Secrets Management

- `.env`/`.env.local` sind gitignored: `.gitignore:9-12`.
- Service-Schluessel nur aus Env in Edge: `supabase/functions/mediate/index.ts:1443-1445`, `supabase/functions/delete-account/index.ts:36-39`.
- Harte DSN-Fallback im Client vorhanden: `src/lib/sentry.ts:11-13` (kein klassischer Secret-Leak, aber Governance/Privacy-Risiko).

### Kategorie 3: Test-Abdeckung - 6/10

Kurzfazit: Kern-Unit-Flow gut, E2E-Breite verbessert, aber zentrale Risiko-Pfade fehlen weiterhin.

- Unit-Tests fuer sendMessageFlow sind sauber und decken Kernstatus ab: `tests/unit/sendMessageFlow.test.js:133-299`.
- Edge-Unit fuer Thread-Scope vorhanden: `supabase/functions/mediate/threadAccess.test.ts:4-19`.
- E2E-Flows vorhanden fuer Auth/Onboarding/Navigation/Legal/Settings/Core:
- `tests/e2e/flows/auth.test.yaml:1-23`
- `tests/e2e/flows/onboarding.test.yaml:1-22`
- `tests/e2e/flows/navigation.test.yaml:1-27`
- `tests/e2e/flows/legal.test.yaml:1-38`
- `tests/e2e/flows/settings.test.yaml:1-27`
- `tests/e2e/flows/core-feature.test.yaml:1-44`
- Gaps:
- Keine E2E fuer Private/Shared Chat-Ende-zu-Ende inkl. LLM-Antwortpfad.
- Keine E2E fuer Paywall/Purchase/Restore.
- Keine E2E fuer Translation-Button-Flow.
- Keine E2E fuer Safety-Trigger + Banner.
- Lokal konnte Maestro nicht ausgefuehrt werden (CLI fehlt): `scripts/run-maestro.sh:12-19`.

### Kategorie 4: Funktionale Vollstaendigkeit (MVP) - 9/10

| Kernfunktion                      | Status | Evidenz                                                                                                                                                                                                                                   |
| --------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth (Registrierung/Login/Logout) | ✅     | `src/screens/AuthScreen.tsx:37-68`, Logout `src/screens/SettingsScreen.tsx:23-31`                                                                                                                                                         |
| Passwort-Reset                    | ✅     | Reset-Mail `src/screens/AuthScreen.tsx:96-114`, Deep-Link Routing `src/navigation/AppNavigator.tsx:43-50,71-77`, Reset-Screen `src/screens/PasswordResetScreen.tsx:30-63`                                                                 |
| Room erstellen / beitreten        | ✅     | `src/screens/RoomSetupScreen.tsx:33-45`, `src/screens/JoinRoomScreen.tsx:49-66`, RPC `supabase/migrations/004_join_room_error_precision.sql:6-63`                                                                                         |
| PRIVATE_CLARIFY                   | ✅     | Moduswahl `supabase/functions/mediate/index.ts:1731-1737`, Prompt `478-510`                                                                                                                                                               |
| SHARED_BRIDGE                     | ✅     | Moduswahl `1731-1737`, Prompt `512-618`, bilingual variant `638-706`                                                                                                                                                                      |
| DEESCALATE_REWRITE                | ✅     | Erkennung `1709-1716`, Moduswahl `1733-1735`, Prompt `620-636`, bilingual `708-719`                                                                                                                                                       |
| Essence-System (alle Typen)       | ✅     | Type inkl. `post_conflict_summary` `supabase/functions/mediate/index.ts:1280`, Insert-Pfade `1859-1863`, `1890-1895`, `1916-1918`, `2008-2013`, `2034-2036`; DB enum update `supabase/migrations/005_post_conflict_summary_essence.sql:6` |
| Token/Credit-System + RevenueCat  | ⚠️     | Implementiert `src/lib/purchases.ts:46-226`, Paywall `src/screens/PaywallScreen.tsx:22-253`, aber kritische RPC-Permission-Luecke in DB (siehe Kategorie 2)                                                                               |
| Dual-Language Shared Room         | ✅     | Participant-Languages `134-162`, bilingual path `1930-2046`, targeted messages `1971-1986`                                                                                                                                                |
| Message Translation               | ✅     | Action `translate` `1548-1604`, UI trigger `src/screens/SharedRoomScreen.tsx:179-226,254-265`                                                                                                                                             |
| Paywall / Subscription            | ✅     | `src/screens/PaywallScreen.tsx:169-243`, Hook `src/hooks/usePurchases.ts:47-156`                                                                                                                                                          |
| i18n (6 Sprachen UI + Edge)       | ✅     | UI-Locales `src/i18n/index.ts:6-20,61-68`; Edge localized errors `supabase/functions/mediate/index.ts:281-396`                                                                                                                            |

Zusatzcheck: Key-Paritaet ueber alle 6 Locale-Dateien ist vollstaendig (213/213 je Sprache, lokal per Script verifiziert).

### Kategorie 5: UX & Onboarding - 8/10

Kurzfazit: Solider UX-Basisflow, aber Accessibility-Basics sind unvollstaendig.

- First-use Flow vorhanden:
- Language Picker: `App.tsx:104-111`, `src/screens/LanguagePickerScreen.tsx:11-47`.
- Onboarding: `App.tsx:113-120`, `src/screens/OnboardingScreen.tsx:17-85`.
- User-freundliche/lokalisierte Fehler:
- Auth + reset errors: `src/screens/AuthScreen.tsx:63-65,109-111`.
- Chat errors/read-only: `src/screens/PrivateRoomScreen.tsx:82-98`, `src/screens/SharedRoomScreen.tsx:152-171`.
- Loading/Empty states vorhanden:
- `App.tsx:91-102`, `HomeScreen.tsx:139-144,198-211`, `PaywallScreen.tsx:99-105,130-166`.
- Navigation ohne Sackgassen wirkt stimmig: `src/navigation/AppNavigator.tsx:106-142`.
- Accessibility-Einschraenkung:
- Viele `testID`s vorhanden (gut fuer E2E), z. B. `AuthScreen.tsx:129,169,221`.
- Aber kaum explizite `accessibilityLabel`/`accessibilityRole` fuer Screenreader.

### Kategorie 6: CI/CD & Deployment - 8/10

Kurzfazit: Gut ausgebaut, inkl. Staging und Smoke-Tests, aber Runtime-Zuverlaessigkeit nicht lokal verifizierbar.

- CI vorhanden mit Lint/Format/Type/Unit/Build + E2E-Gating: `.github/workflows/ci.yml:22-180`.
- Supabase Deploy automatisiert (prod + staging), inkl. Funktion-Deploy fuer `mediate` und `delete-account`:
- prod: `.github/workflows/supabase-deploy.yml:64-69`
- staging: `.github/workflows/supabase-deploy-staging.yml:115-120`
- Smoke-Tests fuer beide Functions vorhanden:
- prod: `supabase-deploy.yml:82-134`
- staging: `supabase-deploy-staging.yml:154-205`
- EAS Build + Submit Workflow vorhanden: `.github/workflows/eas-build.yml:1-113`.
- OTA Update Workflow vorhanden: `.github/workflows/eas-update.yml:1-81`.
- Build-Validation lokal reproduzierbar via `scripts/validate-build.sh:7-39`.
- Nicht abschliessend pruefbar im lokalen Audit: tatsaechliche GH-Workflow-Reliability/Flakiness und Store-Submit-Lauf.

### Kategorie 7: Monitoring & Observability - 7/10

Kurzfazit: Gute Basis (Sentry + PostHog + Safety-Runbooks), aber Alerting/SLO/Performance noch nicht operationalisiert.

- Client Sentry integriert: `src/lib/sentry.ts:20-57`.
- Edge Sentry integriert: `supabase/functions/_shared/sentry.ts:36-111`.
- Analytics (PostHog HTTP) integriert: `src/lib/analytics.ts:22-87`.
- Safety-Alerting-Runbooks vorhanden:
- `docs/ALERTING-RUNBOOK.md:11-20,56-96`
- `docs/SAFETY-ALERTING-RUNBOOK.md:9-63`
- Luecken:
- Keine im Repo erzwungene Alert-IaC (nur dokumentiert).
- Keine klaren SLOs/Error-Budgets im Code/CI.
- Keine expliziten Metriken fuer LLM-Latenz-Aggregation, nur punktuelle Logs/Exceptions (`mediate`/`callLLM`).

### Kategorie 8: Rechtliches & Compliance - 9/10

Kurzfazit: Fuer Beta sehr stark, inklusive AI-Transparenz und Loeschpfad.

- Privacy Policy vorhanden und in App verlinkt:
- Screen: `src/screens/LegalScreen.tsx:27-35`
- Dokument: `docs/legal/privacy.html:177-381`
- Terms of Service vorhanden:
- Screen-Link: `src/screens/LegalScreen.tsx:37-45`
- Dokument: `docs/legal/terms.html:177-320`
- Impressum vorhanden:
- Screen-Link: `src/screens/LegalScreen.tsx:47-55`
- Dokument: `docs/legal/impressum.html:170-184`
- DSGVO-Rechte inkl. Loeschung beschrieben: `docs/legal/privacy.html:258-266,365-373`.
- KI-Transparenz klar ausgewiesen: `docs/legal/privacy.html:271-274,378-381`, `docs/legal/terms.html:192,271`.
- In-App Account Deletion umgesetzt: `src/screens/SettingsScreen.tsx:56-95`, Edge Function `supabase/functions/delete-account/index.ts:65-83`.
- Restrisiko: Store-spezifische Formulare/Review-Kommunikation (Apple/Google) sind prozessual und nicht rein aus Repo garantiert verifizierbar.

---

## TEIL 2: Beta-Blocker (Go/No-Go)

| #   | Blocker                                                                                                                 | Kategorie         | Schwere  | Aufwand   | Kann Codex/AI das loesen? |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ----------------- | -------- | --------- | ------------------------- |
| 1   | `add_tokens_internal`/`refill_subscription_tokens` nicht von `PUBLIC` revoked -> potenzieller Token-Minting-Bypass      | Sicherheit        | Critical | 1-2h      | Ja                        |
| 2   | Keine E2E-Abdeckung fuer kritische RevenueCat/Paywall/Translation/Safety-Journeys                                       | Tests             | High     | 1-2 Tage  | Teilweise                 |
| 3   | Kein TS-Compile-Gate fuer `supabase/functions/**` in CI (zentraler Backend-Pfad untyped im Gate)                        | Code-Qualitaet/CI | High     | 0.5-1 Tag | Ja                        |
| 4   | Accessibility-Basics (Screenreader labels/roles) fehlen weitgehend                                                      | UX/Compliance     | Medium   | 1-2 Tage  | Ja                        |
| 5   | Monitoring-Runbooks vorhanden, aber Alert-Regeln nicht als laufender, verifizierter Betriebszustand im Repo abgesichert | Observability     | Medium   | 0.5-1 Tag | Teilweise                 |
| 6   | Doku-Drift bei Security-Details (z. B. veralteter Hinweis zu Rate-Limit-Verhalten) kann Fehlkonfigurationen verursachen | CI/CD/Operations  | Medium   | 2-4h      | Ja                        |

Beleg fuer Blocker #1:

- Funktionen: `supabase/migrations/003_fixes.sql:92-126`
- Fehlendes `REVOKE ... FROM PUBLIC` dort
- Vergleich korrekt gehaertetes Muster: `supabase/migrations/011_harden_rate_limit_permissions.sql:7-13`

---

## TEIL 3: Pre-Beta Checkliste

### 1) Sofort (vor Beta-Start) - echte Blocker

- [ ] RPC-Permissions fuer Token-Minting final haerten: `REVOKE EXECUTE ... FROM PUBLIC` fuer `add_tokens_internal` und `refill_subscription_tokens`, danach nur gezielte Grants setzen
- Wer: Codex
- Aufwand: 1-2h
- Dateien: `supabase/migrations/` (neue Migration), optional `README.md` Security-Kapitel

- [ ] Schnelltest gegen Staging: RPC-Aufruf mit anon/authenticated explizit verifizieren (muss denied sein)
- Wer: Mensch + Supabase Dashboard / SQL Editor
- Aufwand: 0.5h
- Dateien: keine Code-Aenderung, ggf. Runbook-Notiz in `docs/ALERTING-RUNBOOK.md`

### 2) Erste Beta-Woche - wichtig, nicht blockierend

- [ ] E2E-Flows erweitern: Shared/Private Chat, Translation-Button, Safety-Flag, Paywall Error/Empty/Success path
- Wer: Codex
- Aufwand: 1-2 Tage
- Dateien: `tests/e2e/flows/*.yaml`, `tests/README.md`

- [ ] CI um Edge-Function-Typecheck erweitern (separates TS-Config fuer `supabase/functions/**`)
- Wer: Codex
- Aufwand: 0.5-1 Tag
- Dateien: `tsconfig.*`, `package.json`, `.github/workflows/ci.yml`

- [ ] Accessibility-Basis nachziehen (`accessibilityLabel`, `accessibilityRole`, Fokus-Reihenfolge) fuer Auth/Home/Chat/Settings
- Wer: Codex
- Aufwand: 1-2 Tage
- Dateien: `src/screens/*.tsx`, `src/components/*.tsx`

### 3) Vor Public Launch - Pflicht fuer GA

- [ ] Alerting operationalisieren: konkrete Sentry/PostHog Alerts aktiv schalten und dokumentiert als "done" markieren
- Wer: Mensch (Sentry/PostHog Dashboard) + Codex (Doku)
- Aufwand: 0.5-1 Tag
- Dateien: `docs/ALERTING-RUNBOOK.md`, ggf. `HANDOFF.md`

- [ ] Performance-Metriken definieren (LLM p50/p95, error rate, timeout rate) und in Monitoring-Playbook verankern
- Wer: Mensch + Codex
- Aufwand: 1 Tag
- Dateien: `docs/ALERTING-RUNBOOK.md`, optional Logging-Erweiterung in `supabase/functions/mediate/index.ts`

- [ ] Doku konsolidieren (Security/Setup/Secrets/Rate-Limit Verhalten) und Drift zu aktuellem Code schliessen
- Wer: Codex
- Aufwand: 2-4h
- Dateien: `README.md`, `setup.sh`, `BETA-*.md`

---

## TEIL 4: Gesamtbewertung

| Kategorie                    | Note (1-10) | Status fuer Beta |
| ---------------------------- | ----------: | :--------------: |
| Code-Qualitaet & Architektur |           8 |        ⚠️        |
| Sicherheit & Datenschutz     |           6 |        ❌        |
| Test-Abdeckung               |           6 |        ⚠️        |
| Funktionale Vollstaendigkeit |           9 |        ✅        |
| UX & Onboarding              |           8 |        ⚠️        |
| CI/CD & Deployment           |           8 |        ⚠️        |
| Monitoring & Observability   |           7 |        ⚠️        |
| Rechtliches & Compliance     |           9 |        ✅        |
| **GESAMT**                   |     **7.6** |    **NO-GO**     |

## GO / NO-GO Empfehlung

**NO-GO** fuer Beta in aktuellem Stand, bis Blocker #1 behoben und gegen Staging verifiziert ist.

Begruendung: Monetization-/Abuse-Sicherheit ist nicht ausreichend abgesichert, solange Token-Minting-RPC-Berechtigungen nicht eindeutig auf serverseitige Rollen begrenzt sind.

## Risiko-Einschaetzung fuer Beta

- Hauptrisiko: wirtschaftlicher Missbrauch (illegitimes Token-Crediting).
- Sekundaerrisiken: mangelnde E2E-Abdeckung in kritischen Revenue/Safety-Flows und fehlender Edge-Typecheck im CI.
- Positiv: Kernproduktfunktionalitaet, RLS-Basis, Safety-Mechanik, Legal-Basis und Deployment-Pipeline sind insgesamt reif.

## Empfohlene Timeline bis Beta-Launch

- Minimum fuer verantwortbares Beta-GO: **2-4 Tage**
- Tag 1: Security-Fix (RPC-Permissions) + Staging-Verifikation
- Tag 2-3: E2E-Abdeckung fuer kritische Flows
- Tag 3-4: Edge-Typecheck in CI + kleine Doc-Drift-Korrektur

## Was fehlt fuer 10/10

- Security: RPC-Monetization-Permissions mathematisch dicht (kein PUBLIC execute auf sensitiven SECURITY DEFINER Funktionen)
- Quality Gate: Edge Functions im CI typ- und testbar machen
- Testing: Kritische User-Journeys (Safety/Translation/Paywall) in E2E stabil abdecken
- Accessibility: Baseline fuer Screenreader in Kernscreens
- Operations: Alerting/SLO-Status nicht nur dokumentieren, sondern als aktiv verifiziert nachweisen

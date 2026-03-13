# Handoff — Der Dritte

> **Stand:** 13. März 2026
> **Letzter Bearbeiter:** Claude Opus 4.6 (Cowork)
> **Zweck:** Dieses Dokument gibt den aktuellen Projektstand an die nächste Claude-Session weiter.

---

## Was ist "Der Dritte"?

React Native (Expo SDK 55) Mediation-App. Zwei Personen erstellen einen gemeinsamen Room und bekommen einen KI-Mediator, der bei Konflikten hilft. Tech-Stack: Supabase (Auth, Postgres, Realtime, RLS, Edge Functions), LLM API (OpenAI-kompatibel), RevenueCat, i18n in 6 Sprachen (de, en, es, fr, it, ru).

---

## Arbeitsweise & Regeln

### Lokale Commits

Ab sofort wird **lokal committet und über GitHub Desktop gepusht**. Die GitHub-API (`push_files`, `create_or_update_file`) hat in der Vergangenheit Dateien truncated und sollte nur im Notfall verwendet werden.

### Supabase Deploys

Supabase-Deploys (Migrations + Edge Functions) werden **automatisch über GitHub Actions** ausgelöst:

- **Production:** `.github/workflows/supabase-deploy.yml` — triggert bei Push auf `main` mit Änderungen unter `supabase/**`
- **Staging:** `.github/workflows/supabase-deploy-staging.yml` — triggert bei PRs mit Änderungen unter `supabase/**`
- Enthält Recovery-Logik für Out-of-Order-Migration-Historien (Repair 001-004, dann Retry)

Niemals manuell `supabase db push` auf Production laufen lassen, wenn es vermeidbar ist.

### README und HANDOFF pflegen

- **`README.md`** wird bei strukturellen Änderungen (neue Screens, neue Workflows, neue Migrations, neue Dependencies) aktualisiert
- **`HANDOFF.md`** (dieses Dokument) wird am Ende jeder Session aktualisiert mit dem aktuellen Stand der offenen Tasks
- Beides muss im selben Commit wie die zugehörige Änderung mitgepflegt werden

### Code-Qualität

- **Prettier:** `.prettierrc.json` — `singleQuote: true, semi: true, trailingComma: "all", printWidth: 140, arrowParens: "always"`
- **Vor jedem Commit:** `npm run format` laufen lassen, sonst failt CI
- **CI-Pipeline:** `.github/workflows/ci.yml` — Lint, Format Check, Typecheck, Unit Tests, Build Validation, E2E (Maestro)
- **Auto-Format Workflow:** `.github/workflows/auto-format.yml` — läuft Prettier automatisch und committet mit `[skip ci]`
- **Conventional Commits:** Commit-Messages folgen dem Format `type: description` (feat, fix, docs, style, chore, etc.)

---

## Beta-Readiness Audit — Aktueller Stand

Zwei unabhängige Audits (Claude Opus v4 + OpenAI Codex) kamen zum identischen Ergebnis: **6.0/10, NO-GO → GO nach Fixes.**

Die technische Basis ist stark (Architektur, RLS, Safety, i18n). Die Lücken liegen in Legal/Compliance, Monitoring und Release-Readiness.

Vollständige Audit-Dokumente:

- `BETA-READINESS-AUDIT-v4.md` — Detaillierter Audit-Report mit Bewertungen nach 8 Kategorien
- `BETA-LAUNCH-PLAN.md` — 10-Tage-Implementierungsplan mit konkreten Tasks
- `docs/BETA-READINESS-AUDIT-PROMPT.md` — Wiederverwendbarer Audit-Prompt für zukünftige Audits

### Phase 1: CRITICAL BLOCKER (Tag 1–3) — Ohne diese kein Beta-Launch

| #   | Task                                           | Status      | Hinweise                                                                                                                                                                                         |
| --- | ---------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.1 | Privacy Policy erstellen und verlinken         | ✅ erledigt | `docs/legal/privacy.html` + `docs/legal/impressum.html` — Name korrigiert (Tim Mergenthaler), Adresse (Mindener Straße 24, 10589 Berlin) in allen 6 Sprachen ergänzt, TODO-Platzhalter entfernt. |
| 1.2 | AGB / Terms of Service erstellen und verlinken | ✅ erledigt | `docs/legal/terms.html` auf GitHub Pages + In-App WebView via `LegalWebViewScreen.tsx`.                                                                                                          |
| 1.3 | Account-Löschung implementieren                | ✅ erledigt | Edge Function `delete-account`, Migration `009_account_deletion.sql` (FK-Kaskaden), `SettingsScreen.tsx` mit Doppel-Bestätigung, i18n 6 Sprachen. HomeScreen hat jetzt Settings-Button.          |
| 1.4 | Impressum (DACH-Pflicht)                       | ✅ erledigt | `docs/legal/impressum.html` auf GitHub Pages + In-App WebView via `LegalWebViewScreen.tsx`.                                                                                                      |

### Phase 2: HIGH-PRIORITY FIXES (Tag 3–5)

| #   | Task                                 | Status       | Hinweise                                                                                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1 | Passwort-Reset                       | ✅ erledigt  | "Passwort vergessen?" Link in `AuthScreen.tsx`, `supabase.auth.resetPasswordForEmail()`, i18n in 6 Sprachen.                                                                                                                                                                                                                                     |
| 2.2 | setup.sh Security Fix (LLM-Key Leak) | ✅ erledigt  | `EXPO_PUBLIC_LLM_*` Zeilen entfernt, LLM-Keys bleiben nur als Supabase Secrets. `delete-account` Deploy ergänzt.                                                                                                                                                                                                                                 |
| 2.3 | EAS Project ID + RevenueCat Key      | ✅ teilweise | Expo-Config fertig: `app.json` (slug, owner, updates, plugins, Project ID `312fa8ba-...`), `eas.json` (dev/preview/prod builds, submit config), Placeholder-Assets. **Offen:** Apple Team ID + ASC App ID in `eas.json`, RevenueCat API Keys.                                                                                                    |
| 2.4 | CORS in Production einschränken      | ✅ erledigt  | Shared `_shared/cors.ts` Modul erstellt. `mediate` und `delete-account` nutzen jetzt beide `CORS_ALLOWED_ORIGINS` aus Supabase Secrets. Ohne Secret = `*` (Dev). In Prod: `supabase secrets set CORS_ALLOWED_ORIGINS="..."`                                                                                                                      |
| 2.5 | Error Tracking (Sentry)              | ✅ erledigt  | Client: `@sentry/react-native ~6.6.0`, `src/lib/sentry.ts` (init, user context, beforeSend-Redaction), `Sentry.wrap(App)`. Edge Functions: `_shared/sentry.ts` (lightweight HTTP envelope API). DSN via `EXPO_PUBLIC_SENTRY_DSN` (Client) + `SENTRY_DSN` (Edge). **Setup:** Sentry-Projekt anlegen, DSN als EAS Secret + Supabase Secret setzen. |

### Phase 3: QUALITY & HARDENING (Tag 6–8)

| #   | Task                               | Status      | Hinweise                                                                                                                                                                                                            |
| --- | ---------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1 | Auth Listener Cleanup in App.tsx   | ✅ erledigt | `onAuthStateChange` Subscription wird jetzt in useEffect-Cleanup unsubscribed.                                                                                                                                      |
| 3.2 | LLM_API_KEY Validierung            | ✅ erledigt | Non-null assertion `!` entfernt, expliziter Check mit hilfreicher Fehlermeldung in `callLLM()`.                                                                                                                     |
| 3.3 | Dead Code entfernen                | ✅ erledigt | `MessageBubble.tsx`, leeres `server/`, `AUDIT-REPORT*.md` gelöscht.                                                                                                                                                 |
| 3.4 | Safety Alert Webhook konfigurieren | ✅ erledigt | Code war bereits komplett (Payload-Builder, Timeout, Bearer-Token, Retry-Logik). Aktivierung: `supabase secrets set SAFETY_ALERT_WEBHOOK_URL="..." SAFETY_ALERT_WEBHOOK_BEARER_TOKEN="..."`                         |
| 3.5 | Onboarding-Screens                 | ✅ erledigt | 3-Step-Swipeable `OnboardingScreen.tsx` (Neutral Companion → Two Rooms → Building Bridges). Gezeigt nach Language Picker, vor Navigator. AsyncStorage Flag `@derdritte/onboarding_completed`. i18n in 6 Sprachen.   |
| 3.6 | Analytics-Integration              | ✅ erledigt | `src/lib/analytics.ts` — PostHog HTTP API (kein SDK). `track()`, `identify()`, `resetAnalytics()`. Ohne `EXPO_PUBLIC_POSTHOG_API_KEY` → Console-only (Dev). Events: `onboarding_completed`, User Identify bei Auth. |

---

## Wichtige Dateien & Verzeichnisse

| Pfad                                           | Beschreibung                                                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `supabase/functions/mediate/index.ts`          | Edge Function Monolith (2042 Zeilen) — Prompts, Safety, LLM, Essences, Rate Limiting               |
| `src/hooks/chatRoom/sendMessageFlow.ts`        | Kern-Send-Flow mit Dependency Injection, Unit-getestet                                             |
| `src/screens/AuthScreen.tsx`                   | Auth-Screen (Login/Signup) mit Passwort-Reset                                                      |
| `src/screens/LegalWebViewScreen.tsx`           | In-App WebView für Legal-Seiten (Privacy, Terms, Impressum)                                        |
| `src/screens/SettingsScreen.tsx`               | Settings: Sprache, Legal, Logout, Account-Löschung (Doppel-Bestätigung)                            |
| `src/lib/sentry.ts`                            | Sentry-Client-Init, User Context, beforeSend-Redaction                                             |
| `src/lib/analytics.ts`                         | Analytics-Abstraktion (PostHog HTTP API), track/identify/reset                                     |
| `src/screens/OnboardingScreen.tsx`             | 3-Step-Swipeable Onboarding nach Registrierung                                                     |
| `supabase/functions/_shared/cors.ts`           | Shared CORS-Modul: Origin-Allowlist via `CORS_ALLOWED_ORIGINS` Secret, Preflight, JSON-Response    |
| `supabase/functions/_shared/sentry.ts`         | Lightweight Sentry für Edge Functions (HTTP Envelope API, kein SDK nötig)                          |
| `supabase/functions/delete-account/index.ts`   | Edge Function für Account-Löschung (service_role, JWT-verifiziert)                                 |
| `supabase/migrations/009_account_deletion.sql` | FK-Kaskaden für saubere Account-Löschung                                                           |
| `src/screens/HomeScreen.tsx`                   | Room-Liste mit Settings-Button — Empty State fehlt                                                 |
| `src/navigation/AppNavigator.tsx`              | Stack-basierte Navigation                                                                          |
| `docs/legal/`                                  | GitHub Pages Legal-Seiten (terms, privacy, impressum, index) in 6 Sprachen mit JS-Sprachumschalter |
| `.github/workflows/ci.yml`                     | CI: Lint, Format, Typecheck, Unit Tests, Build, E2E                                                |
| `.github/workflows/supabase-deploy.yml`        | Auto-Deploy bei Supabase-Änderungen                                                                |
| `.prettierrc.json`                             | Prettier-Config (printWidth 140, singleQuote, semi, trailingComma all)                             |
| `tests/unit/sendMessageFlow.test.js`           | 8 Unit Tests für den kritischen Send-Flow                                                          |
| `tests/e2e/flows/`                             | Maestro E2E-Flows (auth, core-feature, navigation)                                                 |

---

## Bekannte Probleme & Lessons Learned

1. **GitHub API `push_files` truncated große Dateien.** Niemals mehrere große Dateien gleichzeitig über `push_files` pushen. Stattdessen lokal committen oder `create_or_update_file` einzeln verwenden.

2. **`package-lock.json` war truncated** (enthielt literal `FILE_CONTENT_EXCEEDS_LIMIT`). Wurde aus Git-History (`a8ea984`) wiederhergestellt. Bei Problemen mit `npm ci` immer zuerst `package-lock.json` prüfen.

3. **CI failt bei Markdown-Dateien** wenn Prettier-Formatierung fehlt (Leerzeilen nach Headings, Tabellen-Alignment). Immer `npm run format` vor Commit.

4. **GitHub Pages** serviert die Legal-Seiten direkt aus `docs/` auf dem `main`-Branch. Kein separater `gh-pages`-Branch.

5. **Git Lock Files** können bei abgebrochenen Operationen entstehen. Fix: `rm -f .git/index.lock`

---

## Nächste Schritte (Priorität)

1. **CI grün bekommen** — `package-lock.json` wurde lokal restored, muss noch gepusht und CI verifiziert werden
2. **Phase 1 Critical Blocker** — ✅ Alle erledigt
3. **Phase 2 High-Priority** — ✅ Alle erledigt, nur 2.3 teilweise (Apple Team ID + RevenueCat Keys offen)
4. **Phase 3 Quality & Hardening** — ✅ Alle erledigt (3.1–3.6)
5. **Verbleibende Arbeit:** Secrets in Prod setzen (Sentry DSN, PostHog Key, Webhook URL, CORS Origins), Apple Team ID + RevenueCat Keys, `npm install` + Build testen
6. Am Ende jeder Session: **Dieses HANDOFF.md aktualisieren**

---

_Zuletzt aktualisiert: 13. März 2026, Session 9 — Phase 3 komplett (3.2, 3.4, 3.5, 3.6)_

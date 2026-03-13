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

| #   | Task                                           | Status       | Hinweise                                                                                                                              |
| --- | ---------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | Privacy Policy erstellen und verlinken         | ❌ offen     | DE + EN, Screen `PrivacyPolicyScreen.tsx`, Link in Auth + Settings. GitHub Pages hat schon `docs/legal/privacy.html` als Platzhalter. |
| 1.2 | AGB / Terms of Service erstellen und verlinken | ✅ teilweise | `docs/legal/terms.html` existiert auf GitHub Pages (6 Sprachen). In-App-Screen fehlt noch.                                            |
| 1.3 | Account-Löschung implementieren                | ❌ offen     | Apple-Pflicht seit 2022, DSGVO Art. 17. Supabase Edge Function/RPC + UI nötig.                                                        |
| 1.4 | Impressum (DACH-Pflicht)                       | ✅ teilweise | `docs/legal/impressum.html` existiert auf GitHub Pages. In-App-Screen fehlt.                                                          |

### Phase 2: HIGH-PRIORITY FIXES (Tag 3–5)

| #   | Task                                 | Status   | Hinweise                                                          |
| --- | ------------------------------------ | -------- | ----------------------------------------------------------------- |
| 2.1 | Passwort-Reset                       | ❌ offen | Link in `AuthScreen.tsx`, `supabase.auth.resetPasswordForEmail()` |
| 2.2 | setup.sh Security Fix (LLM-Key Leak) | ❌ offen | `EXPO_PUBLIC_LLM_*` Zeilen Z.128-130 entfernen                    |
| 2.3 | EAS Project ID + RevenueCat Key      | ❌ offen | `app.json` Z.29 ist Platzhalter. Tim muss EAS-Projekt erstellen.  |
| 2.4 | CORS in Production einschränken      | ❌ offen | `CORS_ALLOWED_ORIGINS` als Supabase Secret setzen                 |
| 2.5 | Error Tracking (Sentry)              | ❌ offen | Kein Crash-Reporting vorhanden                                    |

### Phase 3: QUALITY & HARDENING (Tag 6–8)

| #   | Task                               | Status   | Hinweise                                                  |
| --- | ---------------------------------- | -------- | --------------------------------------------------------- |
| 3.1 | Auth Listener Cleanup in App.tsx   | ❌ offen | `onAuthStateChange` Subscription wird nie unsubscribed    |
| 3.2 | LLM_API_KEY Validierung            | ❌ offen | Non-null assertion in Edge Function Z.1257                |
| 3.3 | Dead Code entfernen                | ❌ offen | `MessageBubble.tsx`, leeres `server/`, alte Audit-Reports |
| 3.4 | Safety Alert Webhook konfigurieren | ❌ offen | Nur DB-Logging, keine Benachrichtigung                    |
| 3.5 | Onboarding-Screens                 | ❌ offen | Kein Tutorial nach Registrierung                          |
| 3.6 | Analytics-Integration              | ❌ offen | Kein PostHog/Mixpanel/Amplitude                           |

---

## Wichtige Dateien & Verzeichnisse

| Pfad                                    | Beschreibung                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `supabase/functions/mediate/index.ts`   | Edge Function Monolith (2042 Zeilen) — Prompts, Safety, LLM, Essences, Rate Limiting               |
| `src/hooks/chatRoom/sendMessageFlow.ts` | Kern-Send-Flow mit Dependency Injection, Unit-getestet                                             |
| `src/screens/AuthScreen.tsx`            | Auth-Screen (Login/Signup) — Passwort-Reset fehlt hier                                             |
| `src/screens/HomeScreen.tsx`            | Room-Liste, Logout-Button — Empty State fehlt                                                      |
| `src/navigation/AppNavigator.tsx`       | Stack-basierte Navigation                                                                          |
| `docs/legal/`                           | GitHub Pages Legal-Seiten (terms, privacy, impressum, index) in 6 Sprachen mit JS-Sprachumschalter |
| `.github/workflows/ci.yml`              | CI: Lint, Format, Typecheck, Unit Tests, Build, E2E                                                |
| `.github/workflows/supabase-deploy.yml` | Auto-Deploy bei Supabase-Änderungen                                                                |
| `.prettierrc.json`                      | Prettier-Config (printWidth 140, singleQuote, semi, trailingComma all)                             |
| `tests/unit/sendMessageFlow.test.js`    | 8 Unit Tests für den kritischen Send-Flow                                                          |
| `tests/e2e/flows/`                      | Maestro E2E-Flows (auth, core-feature, navigation)                                                 |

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
2. **Phase 1 Critical Blocker** abarbeiten — Privacy Policy, Account-Löschung, In-App Legal Screens
3. **Phase 2 High-Priority** — Passwort-Reset, setup.sh Fix, Sentry
4. Am Ende jeder Session: **Dieses HANDOFF.md aktualisieren**

---

_Zuletzt aktualisiert: 13. März 2026, 20:40 Uhr_

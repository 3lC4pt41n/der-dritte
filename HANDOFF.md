# Handoff — Der Dritte

> **Stand:** 14. März 2026 (nach Session 17 + Codex-Nacharbeit)
> **Letzter Bearbeiter:** Codex (GPT-5)
> **Zweck:** Dieses Dokument gibt den aktuellen Projektstand an die nächste Claude-Session weiter.

---

## Was ist "Der Dritte"?

React Native (Expo SDK 55, React Native 0.83.2) Mediation-App. Zwei Personen erstellen einen gemeinsamen Room und bekommen einen KI-Mediator, der bei Konflikten hilft. Tech-Stack: Supabase (Auth, Postgres, Realtime, RLS, Edge Functions), LLM API (OpenAI-kompatibel), RevenueCat, i18n in 6 Sprachen (de, en, es, fr, it, ru).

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
- **CI-Pipeline:** `.github/workflows/ci.yml` — Lint, Format Check, DB-Security-Preflight, Typecheck, Edge-Typecheck, Unit Tests, Build Validation, E2E (Maestro)
- **Auto-Format Workflow:** `.github/workflows/auto-format.yml` — läuft Prettier automatisch und committet mit `[skip ci]`
- **Conventional Commits:** Commit-Messages folgen dem Format `type: description` (feat, fix, docs, style, chore, etc.)

---

## Beta-Readiness — Aktueller Stand

### Gesamtbewertung

| Datum               |      Score | Quelle                             | Entscheidung                     |
| ------------------- | ---------: | ---------------------------------- | -------------------------------- |
| 13. März (Audit v4) |     6.0/10 | Claude Opus + OpenAI Codex         | NO-GO                            |
| 13. März (Recheck)  | **8.4/10** | Lokale Verifikation nach Phase 1–3 | **Closed Beta: GO mit Auflagen** |

### Scores nach Kategorie (Recheck)

| Kategorie                   | Score |
| --------------------------- | ----: |
| Code/Architektur            |   8.8 |
| Funktionale Vollständigkeit |   8.9 |
| Rechtliches/Compliance      |   8.6 |
| UX/Onboarding               |   8.4 |
| Sicherheit/Datenschutz      |   8.2 |
| CI/CD                       |   7.8 |
| Monitoring/Observability    |   7.2 |
| Tests                       |   6.8 |

### Erledigte Phasen (alles ✅)

**Phase 1 — Critical Blocker:** Privacy Policy, AGB/Terms, Account-Löschung, Impressum
**Phase 2 — High Priority:** Passwort-Reset, setup.sh Security Fix, EAS Project ID (teilweise — Apple Team ID + RevenueCat Keys offen), CORS, Sentry
**Phase 3 — Quality & Hardening:** Auth Listener Cleanup, LLM-Key Validierung, Dead Code, Safety Alert Webhook, Onboarding-Screens, Analytics

### Statusupdate Codex (14. März 2026)

- ✅ CI: Edge-Function-Typecheck (`npm run test:edge`) integriert inkl. Deno-Setup
- ✅ CI: Supabase-Migration Security-Preflight (`npm run test:db:security`) integriert
- ✅ E2E: Paywall-Basisflow ergänzt (`tests/e2e/flows/paywall.test.yaml`)
- ✅ A11y-Baseline auf Kernscreens ergänzt (`accessibilityRole`/`accessibilityLabel` + zusätzliche `testID`s)
- ✅ EAS-Workflow auf Multi-Job-Schema umgestellt (`lint` → `test` → `build-android/build-ios` → `submit-*`)
- ✅ `supabase/functions/mediate/index.ts` Typecheck-Regressions behoben (Join-Typen, `captureException`-Context, Supabase-Client-Typen, Version-Parsing)

Relevante Commits:

- `3b9338f` — CI Edge-Check + Paywall E2E
- `35e4ad5` — DB Security Preflight + Accessibility Baseline
- `d37b5d9` — EAS Build/Submit Workflow in getrennte Jobs
- `1821b27` — Mediate Typecheck Regressions gefixt

### Verbleibende 8 Lücken bis 10/10 — Status nach Session 10

Details → `BETA-COMPLETION-PLAN.md`

| #   | Lücke                                                    | Status      | Was gemacht                                                                         |
| --- | -------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------- |
| 1   | E2E-Tests defekt + zu schmal                             | ✅ Erledigt | Logout-Selector gefixt, Onboarding-Skip, 3 neue Flows (legal, settings, onboarding) |
| 2   | Supabase Deploy-Pipeline deployed `delete-account` nicht | ✅ Erledigt | Beide Workflows + Smoke-Tests erweitert                                             |
| 3   | EAS Submit mit Platzhaltern (Apple Team ID, ASC App ID)  | ✅ Erledigt | `eas.json` aktualisiert: Team ID `2B8N88X5M8`, ASC App ID `6760568568`              |
| 4   | Rate Limiting in-memory statt instanzübergreifend        | ✅ Erledigt | Migration 010 + DB-RPC `check_rate_limit`, fail-open                                |
| 5   | LLM-Aufruf ohne Timeout/Retry                            | ✅ Erledigt | 30s AbortController + max 2 Retries + Sentry                                        |
| 6   | Passwort-Recovery nicht Ende-zu-Ende                     | ✅ Erledigt | `PasswordResetScreen`, Deep-Link (scheme `derdritte://`), i18n 6 Sprachen           |
| 7   | Legal-Delivery fragil + Namensinkonsistenz               | ✅ Erledigt | `Ergenthaler` → `Mergenthaler` in terms.html, URL konfigurierbar via Env            |
| 8   | Typinkonsistenz `rooms.created_by`                       | ✅ Erledigt | `string` → `string \| null` in types                                                |

**Store-IDs (eingetragen am 13. März 2026):**

- **Apple Team ID:** `2B8N88X5M8`
- **Apple ASC App ID:** `6760568568` (Bundle: `com.derdritte.app`)
- **Google Play App:** `com.derdritte.app` (Entwicklerkonto: ElCaptain, Konto-ID: `5789227369169506686`)

**Sentry (konfiguriert am 14. März 2026, gefixt Session 16):**

- **Org:** `digitaler-gaertner` (Region: `de.sentry.io`), **Projekt:** `der-dritte`
- **DSN:** `https://82cc03fe6f050a6a80d7cf7babbe8f72@o4510994144493568.ingest.de.sentry.io/4511039659376720`
- Session Replay (10% normal, 100% bei Fehler), Feedback via `Sentry.captureFeedback()` API
- Source Maps Upload via `@sentry/react-native/expo` Plugin in `app.json` — **aktiviert** (`uploadSourceMaps: true`)
- `@sentry/react-native` Version: `~7.11.0` (nach Expo SDK 55 Kompatibilitäts-Fix in Session 16)
- EAS Secret `SENTRY_DISABLE_AUTO_UPLOAD=true` kann gelöscht werden (war nur Workaround, jetzt korrekt konfiguriert)
- **TODO:** `SENTRY_DISABLE_AUTO_UPLOAD` EAS Secret entfernen, damit Source Maps tatsächlich hochgeladen werden

**iOS Ad-Hoc Credentials (eingerichtet am 14. März 2026):**

- Distribution Certificate: `773783931B10916EB739B2A367EFF5AE` (shared mit digitaler-gaertner)
- Provisioning Profile: `TTCSL9B82C` (Ad Hoc, com.derdritte.app)
- Registriertes Gerät: MacBook Pro (`00006040-001C01C634A3801C`)

**RevenueCat (konfiguriert am 14. März 2026, Session 13):**

- **Projekt:** Der Dritte (ID: `82ee3b24`)
- **iOS App:** Der Dritte (App Store) — API Key: `appl_EYryiNstrpAHJshqcoCMnbYJqxM`
- **Android App:** Der Dritte (Play Store) — API Key: `goog_VCnmxQnCJBNzmzpBNHXtAcMQvWl`, Package: `com.derdritte.app`
- **Google Service Account:** `derdritte-revenuecat@digitaler-gaertner-app.iam.gserviceaccount.com` (JSON-Key: `digitaler-gaertner-app-a381d333bd91.json`)
- **Google Cloud Projekt:** `digitaler-gaertner-app` (shared mit Gärtner-App)
- **Aktivierte APIs:** Google Play Android Developer API, Cloud Pub/Sub API
- **Play Console Berechtigungen (Kontoberechtigungen):** App-Informationen ansehen, Informationen zur App-Qualität ansehen, Finanzdaten/Bestellungen/Kündigungsumfrage ansehen, Bestellungen und Abos verwalten
- **Entitlement:** `mediation_access` mit 3 Subscription-Products
- **Offering:** `default` — 6 Packages (tokens_starter, tokens_standard, tokens_pro, sub_basis, sub_plus, sub_premium)
- **Code:** `purchases.ts` nutzt plattform-spezifische Keys via `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY` / `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY`
- Apple In-App-Purchase Key: `TPHPXY3N5B`, ASC API Key: `VQF5PUJ7FN` (developer-scoped, geteilt mit Gaertner-App)

**Analytics-Events (hinzugefügt in Session 14):**

- `login_success`, `signup_success` (AuthScreen)
- `logout`, `account_deleted` (SettingsScreen)
- `room_joined` (JoinRoomScreen)
- `room_created`, `message_sent`, `mediation_received` (bereits vorhanden)
- `paywall_viewed`, `purchase_completed` (bereits vorhanden)
- `onboarding_completed` (bereits vorhanden)

**Google & Apple Single Sign-On (eingerichtet in Session 17):**

- **Google Sign-In:** `@react-native-google-signin/google-signin` → native idToken → `supabase.auth.signInWithIdToken({ provider: 'google' })`
- **Apple Sign-In:** `expo-apple-authentication` + `expo-crypto` (SHA256 Nonce) → `supabase.auth.signInWithIdToken({ provider: 'apple' })` — nur iOS
- **Code:** `src/lib/sso.ts` (signInWithGoogle, signInWithApple, isAppleSignInAvailable)
- **AuthScreen:** SSO-Buttons oben, "oder mit E-Mail"-Divider, i18n in 6 Sprachen
- **app.json Plugins:** `expo-apple-authentication`, `@react-native-google-signin/google-signin` (Hinweis: `expo-crypto` braucht keinen Plugin-Eintrag, ist built-in)
- **Google Cloud Console** (Projekt: `digitaler-gaertner-app`, shared mit Gärtner-App):
  - Web OAuth Client: "Der Dritte Supabase" — `620599136159-e5720i4i7b9abifsdpej6k9hh5sjji91.apps.googleusercontent.com` (Redirect: Supabase Callback)
  - iOS OAuth Client: "Der Dritte iOS" — `620599136159-he3ol9eiu1222l033qgqrukvjgra9u23.apps.googleusercontent.com` (Bundle: `com.derdritte.app`)
  - OAuth Consent Screen: Status "Testing" — **Tim muss sich als Test-User hinzufügen** (oder auf "In production" umstellen)
- **Supabase Dashboard:**
  - Google Provider: aktiviert mit Client ID + Secret, "Skip nonce checks" = ein (nötig für iOS)
  - Apple Provider: aktiviert mit Client ID `com.derdritte.app` (native iOS, kein Secret nötig)

**CI/CD Workflows & EAS Channels (Session 17):**

- **`.github/workflows/eas-build.yml`:**
  - Multi-Job Workflow analog Gärtner-App:
  - `lint`
  - `test`
  - `build-android` / `build-ios` (mit `--wait`)
  - `submit-android` / `submit-ios` (getrennte Jobs)
  - Version-Tag `v*` → Production Build + Submit
  - `workflow_dispatch` erlaubt `platform`, `profile`, `auto_submit`
- **`.github/workflows/eas-update.yml`:** OTA-Updates bei Push auf `main` (`eas update --branch production`)
- **EAS Channels in `eas.json`:**
  - `preview` Profil → `channel: "preview"`
  - `production` Profil → `channel: "production"`
  - Channels werden beim Build eingebettet — bestehende Builds ohne Channel bekommen keine OTA-Updates
- **OTA-Update-Pfad:** JS-only Änderungen → `eas update --branch production` → sofort an installierte Apps (kein Store-Review nötig)

**Sentry Error Reporting (erweitert in Session 14):**

- RevenueCat: init, getOfferings, purchase, getCustomerInfo, restore — alle mit `module: 'purchases'` Tag
- Token-Consume-Warning nach Mediation → `Sentry.captureMessage` mit Level `warning`
- Account-Deletion-Fehler → `Sentry.captureException`
- Mediation-API-Fehler: jetzt mit HTTP-Status und Response-Body (bis 200 Zeichen)

**EAS Submit — Android (konfiguriert in Session 15):**

- `eas.json` → `serviceAccountKeyPath: ./google-service-account.json`
- Datei `google-service-account.json` in `.gitignore` (wird nie committed)
- JSON-Key lokal ins Projekt-Root kopieren: `cp ~/Downloads/digitaler-gaertner-app-a381d333bd91.json ./google-service-account.json`
- Alternativ als EAS Secret: `eas secret:create --scope project --name GOOGLE_SERVICE_ACCOUNT_KEY --type file --value ~/Downloads/digitaler-gaertner-app-a381d333bd91.json`

**Android Build & Play Store (Session 16):**

- **Erster Android Build erfolgreich** — AAB in Play Console Internal Testing Track hochgeladen
- **Build-Probleme gelöst:**
  - Kotlin-Compiler-Bug (`source must not be null` in `ReactSettingsExtension.kt`) → Ursache: Expo SDK 55 mit React Native 0.79.2 (Mismatch). Fix: `npx expo install --fix` → RN 0.83.2, Kotlin 2.1.20
  - Sentry Source Maps Upload fehlgeschlagen → Organisation-Name falsch (`timergenthaler` statt `digitaler-gaertner`), Auth Token fehlte. Temporär deaktiviert.
- **Versions-Upgrade (Session 16):** RN 0.79.2 → 0.83.2, react-native-purchases 8.2.0 → 9.12.0, @sentry/react-native 6.6.0 → ~7.11.0, react-native-screens 4.24.0 → 4.23.0, async-storage 3.0.1 → 2.2.0
- **versionCode:** 6 (nach mehreren Build-Versuchen hochgezählt)
- **Play Console Status:** Erster Release in Internal Testing eingereicht, wartet auf Google-Prüfung

**Verbleibend für Tim:**

- **Monitoring (offen, Dashboard-only):**
  - Sentry Alert Rules aktivieren und Test-Alert auslösen
  - PostHog Dashboard (DAU/Funnel/Paywall) final aufsetzen
  - Safety Webhook Alert-Channel (Slack/Ops) End-to-End testen
- **Security-Verifikation (offen, Dashboard/SQL):**
  - Produktions-/Staging-DB: RPC Grants/RLS live verifizieren (inkl. `add_tokens_internal`, `refill_subscription_tokens`, `check_rate_limit`)
- **Store/Ops (offen):**
  - Google OAuth Consent: Test-User hinzufügen oder auf Production umstellen
  - `SENTRY_DISABLE_AUTO_UPLOAD` EAS Secret entfernen (falls noch vorhanden)
  - Zahlungsprofil in Play Console einrichten
  - Store-Products (6) in ASC/Play final anlegen und mit RevenueCat synchronisieren
  - Internal-Testing Tester-Liste in Play Console pflegen
- **Hinweis:** `google-service-account.json` muss für CI nicht im Repo liegen; `submit-android` erzeugt die Datei aus `GOOGLE_SERVICE_ACCOUNT_JSON` Secret.

---

## Wichtige Dateien & Verzeichnisse

| Pfad                                           | Beschreibung                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| `supabase/functions/mediate/index.ts`          | Edge Function Monolith (2042 Zeilen) — Prompts, Safety, LLM, Essences, Rate Limiting |
| `src/hooks/chatRoom/sendMessageFlow.ts`        | Kern-Send-Flow mit Dependency Injection, Unit-getestet                               |
| `src/screens/AuthScreen.tsx`                   | Auth-Screen (Login/Signup) mit SSO (Google/Apple) und Passwort-Reset                 |
| `src/lib/sso.ts`                               | Google & Apple Sign-In Helpers (signInWithGoogle, signInWithApple)                   |
| `src/screens/LegalWebViewScreen.tsx`           | In-App WebView für Legal-Seiten (Privacy, Terms, Impressum)                          |
| `src/screens/SettingsScreen.tsx`               | Settings: Sprache, Legal, Logout, Account-Löschung (Doppel-Bestätigung)              |
| `src/lib/sentry.ts`                            | Sentry-Client-Init, User Context, beforeSend-Redaction                               |
| `src/lib/analytics.ts`                         | Analytics-Abstraktion (PostHog HTTP API), track/identify/reset                       |
| `src/screens/OnboardingScreen.tsx`             | 3-Step-Swipeable Onboarding nach Registrierung                                       |
| `supabase/functions/_shared/cors.ts`           | Shared CORS-Modul: Origin-Allowlist via `CORS_ALLOWED_ORIGINS` Secret                |
| `supabase/functions/_shared/sentry.ts`         | Lightweight Sentry für Edge Functions (HTTP Envelope API)                            |
| `supabase/functions/delete-account/index.ts`   | Edge Function für Account-Löschung (service_role, JWT-verifiziert)                   |
| `supabase/migrations/009_account_deletion.sql` | FK-Kaskaden für saubere Account-Löschung                                             |
| `src/screens/HomeScreen.tsx`                   | Room-Liste mit Settings-Button                                                       |
| `src/navigation/AppNavigator.tsx`              | Stack-basierte Navigation                                                            |
| `docs/legal/`                                  | GitHub Pages Legal-Seiten (terms, privacy, impressum) in 6 Sprachen                  |
| `.github/workflows/ci.yml`                     | CI: Lint, Format, DB-Security, Typecheck, Edge-Typecheck, Unit Tests, Build, E2E     |
| `.github/workflows/eas-build.yml`              | EAS Build & Submit als Multi-Job-Pipeline (`lint/test/build*/submit*`)               |
| `.github/workflows/eas-update.yml`             | OTA-Updates: `eas update --branch production` bei Push auf main                      |
| `.github/workflows/supabase-deploy.yml`        | Auto-Deploy bei Supabase-Änderungen                                                  |
| `.prettierrc.json`                             | Prettier-Config (printWidth 140, singleQuote, semi, trailingComma all)               |
| `tests/unit/sendMessageFlow.test.js`           | 8 Unit Tests für den kritischen Send-Flow                                            |
| `tests/e2e/flows/`                             | Maestro E2E-Flows (auth, onboarding, navigation, legal, settings, core, paywall)     |
| `BETA-READINESS-RECHECK-2026-03-13.md`         | Aktueller Recheck-Report (8.4/10)                                                    |
| `BETA-COMPLETION-PLAN.md`                      | 5-Tage-Plan für die letzten 8 Lücken                                                 |

---

## Bekannte Probleme & Lessons Learned

1. **GitHub API `push_files` truncated große Dateien.** Niemals mehrere große Dateien gleichzeitig über `push_files` pushen. Stattdessen lokal committen oder `create_or_update_file` einzeln verwenden.

2. **`package-lock.json` war truncated** (enthielt literal `FILE_CONTENT_EXCEEDS_LIMIT`). Wurde aus Git-History (`a8ea984`) wiederhergestellt. Bei Problemen mit `npm ci` immer zuerst `package-lock.json` prüfen.

3. **CI failt bei Markdown-Dateien** wenn Prettier-Formatierung fehlt (Leerzeilen nach Headings, Tabellen-Alignment). Immer `npm run format` vor Commit.

4. **GitHub Pages** serviert die Legal-Seiten direkt aus `docs/` auf dem `main`-Branch. Kein separater `gh-pages`-Branch.

5. **Git Lock Files** können bei abgebrochenen Operationen entstehen. Fix: `rm -f .git/index.lock`

6. **Expo SDK / React Native Version Mismatch:** Expo SDK 55 erwartet React Native 0.83. Mit RN 0.79 gab es einen Kotlin-Compiler-Bug (`source must not be null` in `ReactSettingsExtension.kt`). Fix: `npx expo install --fix` richtet alle Versionen korrekt aus.

7. **EAS Build Workflow nutzt `--wait`** — die Build-Jobs warten 30–90 Min. auf EAS Completion, damit die Submit-Jobs danach laufen können. Das verbraucht GitHub Actions Minutes. Falls das zum Problem wird, auf `--no-wait` umstellen und Submit manuell oder per separatem Workflow triggern.

---

## Nächste Schritte (Priorität)

1. **Tim (Dashboard): Monitoring live scharf schalten**
   - Sentry Alerts aktivieren + Testalarm
   - PostHog Dashboard finalisieren
   - Safety-Webhook Delivery-Test durchführen
2. **Tim (Supabase SQL Editor): Security live verifizieren**
   - RPC/Revoke-Status und RLS gegen Staging + Production prüfen
3. **Tim (Store Operations): Monetization finalisieren**
   - Google Play Händlerkonto
   - 6 Produkte in ASC/Play
   - RevenueCat Produkt-Import + Mapping final prüfen
4. **Tim: OAuth Consent finalisieren**
   - Test-User eintragen oder Consent auf Production umstellen
5. **Tim: Sentry Secret Cleanup**
   - `SENTRY_DISABLE_AUTO_UPLOAD` entfernen, sofern noch gesetzt
6. **Tim + Codex: Finales Re-Audit fahren**
   - Nach Dashboard-/Store-Änderungen einmal kompletter Beta-Gate-Check
7. Am Ende jeder Session: **Dieses HANDOFF.md aktualisieren**

---

_Zuletzt aktualisiert: 14. März 2026, Codex-Nacharbeit — CI (DB-Security + Edge-Typecheck), E2E Paywall-Flow, A11y-Baseline + PasswordReset/ScreenErrorBoundary, EAS Build/Submit Multi-Job-Workflow, Mediate-Typecheck-Regression gefixt._

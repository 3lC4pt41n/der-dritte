# Der Dritte

Ein gemeinsamer digitaler Freund zur Verstaendigung zwischen Menschen.
Kein Therapeut, kein Ratgeber, kein Richter. Die App begleitet ruhig, neutral und klar.

## Architektur

```text
React Native (Expo SDK 55, CNG)
  -> Supabase (Auth, Postgres, Realtime, RLS, Edge Functions)
  -> LLM API (OpenAI-kompatibel, mit Timeout + Retry)
  -> Mediation Edge Function (Prompts, Guardrails, Essenz-Extraktion, Rate Limiting)
  -> RevenueCat (In-App Purchases / Paywall)
  -> Sentry (Crash Reporting, Session Replay, User Feedback)
  -> PostHog (Analytics via HTTP API, kein SDK)
  -> i18n (UI + Mediation in 6 Sprachen: de, en, es, fr, it, ru)
```

## Kernfunktionen

- Private Klaerung (`PRIVATE_CLARIFY`): neutrales Spiegeln, Beduerfnisse, Ich-Satz-Vorschlaege.
- Gemeinsame Bruecke (`SHARED_BRIDGE`): verbindende Moderation im Shared Room.
- Deeskalation (`DEESCALATE_REWRITE`): respektvolles Umschreiben eskalierender Formulierungen.
- Dual-Language Shared Room: pro Nutzer eigene Mediator-Antwort in seiner Sprache (targeted messages).
- Message-Translation im Shared Room (nur fremde User-Nachrichten, nicht eigene).
- Essence-System (`needs`, `summary`, `hot_topics`, `agreements`, `bridge`, `post_conflict_summary`) mit Versionierung.
- Token-basierter Send-Flow inkl. Optimistic UI und Realtime-Updates.
- 3-Step Onboarding nach Registrierung mit Skip-Option.
- Passwort-Recovery via Deep-Link (`derdritte://reset-password`).
- Account-Loeschung mit Doppel-Bestaetigung (DSGVO-konform).
- Safety-Flagging mit Eskalationspfad und Kontaktliste.

## Projektstruktur

```text
der-dritte/
├── App.tsx                          # Entry Point
├── app.json                         # Expo Config (scheme: derdritte)
├── eas.json                         # EAS Build + Submit Config
├── metro.config.js                  # Metro + Sentry Source Maps
├── package.json
├── .env.example                     # Alle Env-Variablen dokumentiert
├── .env.local                       # Sentry Auth Token (gitignored)
├── scripts/
│   ├── validate-build.sh
│   └── run-maestro.sh
├── .github/workflows/
│   ├── ci.yml                       # Lint, Format, Typecheck, Tests, E2E
│   ├── lint-pr.yml                  # Schneller PR-Check
│   ├── eas-build.yml                # EAS Build Trigger
│   ├── auto-format.yml              # Prettier Auto-Format + Commit
│   ├── supabase-deploy.yml          # Production Deploy (main)
│   └── supabase-deploy-staging.yml  # Staging Deploy (PRs)
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_token_system.sql
│   │   ├── 003_fixes.sql
│   │   ├── 004_join_room_error_precision.sql
│   │   ├── 005_post_conflict_summary_essence.sql
│   │   ├── 006_dual_language.sql
│   │   ├── 007_safety_incidents.sql
│   │   ├── 008_safety_alert_delivery.sql
│   │   ├── 009_account_deletion.sql       # FK-Kaskaden
│   │   └── 010_rate_limiting.sql          # Distributed Rate Limiting
│   └── functions/
│       ├── _shared/
│       │   ├── cors.ts                    # CORS Allowlist
│       │   └── sentry.ts                  # Lightweight Sentry (HTTP)
│       ├── mediate/index.ts               # Haupt-Edge-Function
│       └── delete-account/index.ts        # Account-Loeschung
├── src/
│   ├── components/
│   │   ├── EssenceCard.tsx
│   │   ├── SafetyBanner.tsx
│   │   └── ScreenErrorBoundary.tsx
│   ├── hooks/
│   │   ├── chatRoom/sendMessageFlow.ts    # Kern-Send-Flow (DI, unit-tested)
│   │   ├── useChatRoom.ts
│   │   └── usePurchases.ts
│   ├── i18n/locales/                      # de, en, es, fr, it, ru
│   ├── lib/
│   │   ├── analytics.ts                   # PostHog HTTP API
│   │   ├── purchases.ts                   # RevenueCat
│   │   ├── sentry.ts                      # Sentry Init + User Context
│   │   ├── supabase.ts
│   │   ├── errors.ts
│   │   ├── safetyContacts.ts
│   │   └── db/                            # DB-Queries
│   ├── services/                          # Service-Layer (UI-zu-API)
│   ├── navigation/AppNavigator.tsx        # Stack Nav + Deep Linking
│   ├── screens/
│   │   ├── AuthScreen.tsx                 # Login/Signup + Passwort-Reset
│   │   ├── PasswordResetScreen.tsx        # Deep-Link Reset Flow
│   │   ├── OnboardingScreen.tsx           # 3-Step Swipeable
│   │   ├── HomeScreen.tsx                 # Room-Liste
│   │   ├── RoomSetupScreen.tsx            # Room erstellen
│   │   ├── JoinRoomScreen.tsx
│   │   ├── RoomOverviewScreen.tsx
│   │   ├── PrivateRoomScreen.tsx
│   │   ├── SharedRoomScreen.tsx
│   │   ├── PaywallScreen.tsx              # RevenueCat Paywall
│   │   ├── SettingsScreen.tsx             # Sprache, Legal, Logout, Account-Loeschung
│   │   ├── LegalScreen.tsx                # Legal-Uebersicht
│   │   ├── LegalWebViewScreen.tsx         # In-App WebView
│   │   └── LanguagePickerScreen.tsx
│   └── types/index.ts
├── tests/
│   ├── unit/sendMessageFlow.test.js       # 8 Unit Tests
│   └── e2e/flows/
│       ├── auth.test.yaml
│       ├── core-feature.test.yaml
│       ├── navigation.test.yaml
│       ├── onboarding.test.yaml
│       ├── legal.test.yaml
│       └── settings.test.yaml
└── docs/
    ├── legal/                             # GitHub Pages (terms, privacy, impressum)
    └── ALERTING-RUNBOOK.md                # Sentry Alerts + PostHog Events
```

## Setup

### 1. Voraussetzungen

- Node.js 20+
- npm
- Expo CLI via `npx expo ...`
- Supabase CLI (fuer Migrations/Functions)
- EAS CLI: `npm install -g eas-cli`

### 2. App konfigurieren

```bash
cp .env.example .env
# Werte in .env ausfuellen (Supabase URL/Key, RevenueCat, etc.)
npm install
npx expo start
```

### 3. Supabase deployen

```bash
supabase link --project-ref <PROJECT_REF>
supabase db push
supabase functions deploy mediate --no-verify-jwt=false
supabase functions deploy delete-account --no-verify-jwt=false
```

### 4. EAS Build

```bash
eas build --platform ios --profile preview
eas build --platform android --profile preview
```

### Umgebungsvariablen

**Client (`.env`):**

| Variable                                | Beschreibung                            |
| --------------------------------------- | --------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`              | Supabase Projekt-URL                    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY`         | Supabase Anon Key                       |
| `EXPO_PUBLIC_API_URL`                   | Edge Function Base URL                  |
| `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY`  | RevenueCat iOS Public API Key           |
| `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY` | RevenueCat Android Public API Key       |
| `EXPO_PUBLIC_SENTRY_DSN`                | Sentry DSN (Fallback hardcoded)         |
| `EXPO_PUBLIC_POSTHOG_API_KEY`           | PostHog API Key                         |
| `EXPO_PUBLIC_LEGAL_BASE_URL`            | Legal Pages URL (Default: GitHub Pages) |

**Edge Function Secrets (Supabase Dashboard):**

| Secret                     | Beschreibung                   |
| -------------------------- | ------------------------------ |
| `LLM_API_KEY`              | OpenAI-kompatibler API Key     |
| `LLM_API_URL`              | LLM Endpoint URL               |
| `LLM_MODEL`                | Modell-Name                    |
| `CORS_ALLOWED_ORIGINS`     | Comma-separated Allowlist      |
| `SAFETY_ALERT_WEBHOOK_URL` | Webhook fuer Safety-Alerts     |
| `SENTRY_DSN`               | Sentry DSN fuer Edge Functions |

## Qualitaet, Build und Tests

```bash
npm run lint          # ESLint
npm run lint:fix      # ESLint Auto-Fix
npm run format        # Prettier (printWidth 140, singleQuote, semi)
npm run format:check  # Prettier Check
npm run test:db:security # Supabase RLS/Policy Preflight
npm run typecheck     # TypeScript
npm run test:unit     # Node Unit Tests
npm run build:check   # Expo Build Validation
npm run test:e2e      # Maestro E2E (Emulator)
```

Teststrategie und Maestro-Flows: `tests/README.md`.

## CI/CD

### `ci.yml` — Hauptpipeline

Trigger: Push auf `main`/`develop`, Pull Requests.

- **Job 1:** Lint + Format Check
- **Job 2:** DB-Security-Preflight + Typecheck + Edge-Typecheck + Unit Tests + Build Validation
- **Job 3:** Maestro E2E (Android Emulator, Artifacts + JUnit Report)

Concurrency aktiviert — alte Runs werden bei Folge-Pushes abgebrochen. E2E wird bei fehlenden Secrets (Dependabot) sauber geskippt.

### `supabase-deploy.yml` / `supabase-deploy-staging.yml`

- **Production:** Deploy bei Push auf `main` mit Aenderungen unter `supabase/**`
- **Staging:** Deploy bei PRs mit Aenderungen unter `supabase/**`
- Deployed: `mediate` + `delete-account` Edge Functions + Smoke Tests
- Recovery-Logik fuer Out-of-Order-Migration-Historien (Repair 001-004, dann Retry)

### `auto-format.yml`

Prettier Auto-Format bei Push, committet mit `[skip ci]`.

### `eas-build.yml`

EAS Build Trigger fuer iOS und Android.

## Sicherheit

- RLS auf allen Kern-Tabellen in Supabase.
- Automatisierter Migrations-Preflight fuer `ENABLE ROW LEVEL SECURITY` + `CREATE POLICY` in CI.
- Output-Validation mit Retry bei Guardrail-Verletzungen.
- Safety-Flagging im Chatverlauf mit Webhook-Eskalation.
- Distributed Rate Limiting via PostgreSQL RPC (instanzuebergreifend, fail-open).
- LLM-Aufrufe mit 30s AbortController Timeout + max 2 Retries (nur 5xx/Timeout).
- Shared Room nutzt nur Essenzen, keine ungefilterten privaten Rohtexte.
- CORS Origin-Allowlist via Supabase Secret.
- Sensitive Header-Redaction in Sentry `beforeSend`.
- Account-Loeschung mit FK-Kaskaden (Migration 009).

## Monitoring & Observability

- **Sentry** (Org: `digitaler-gaertner`, Projekt: `der-dritte`): Crash Reporting, Session Replay (10%/100% on error), User Feedback Widget, Sentry Logs. Source Maps via `metro.config.js`.
- **PostHog** (HTTP API, kein SDK): Events `room_created`, `message_sent`, `mediation_received`, `paywall_viewed`, `purchase_completed`. Kein Session Recording client-seitig.
- **Edge Function Sentry**: Lightweight HTTP Envelope API in `supabase/functions/_shared/sentry.ts`.
- Alert-Regeln und Triage: `docs/ALERTING-RUNBOOK.md`.

## i18n und Dual-Language

- Unterstuetzte Sprachen: `de`, `en`, `es`, `fr`, `it`, `ru`.
- UI-Strings in `src/i18n/locales/*.json`.
- Die Edge Function lokalisiert Prompting, User-facing Fehler und Kontext-Texte pro Sprache.
- Bei bilingualen Shared-Rooms werden zwei Mediator-Nachrichten erzeugt, jeweils zielsprachlich und nutzerspezifisch ausgeliefert.

## Store-Konfiguration

| Store           | ID                                                  | Status                     |
| --------------- | --------------------------------------------------- | -------------------------- |
| Apple App Store | ASC App ID `<ASC-APP-ID-REDACTED>`, Bundle `com.derdritte.app` | Erstellt (In Vorbereitung) |
| Google Play     | Package `com.derdritte.app`, Konto ElCaptain        | Erstellt (Entwurf)         |
| Apple Team ID   | `<APPLE-TEAM-ID-REDACTED>`                                        | In `eas.json`              |

## Rechtliches

Legal-Seiten werden via GitHub Pages aus `docs/legal/` serviert (6 Sprachen). Konfigurierbare Base-URL ueber `EXPO_PUBLIC_LEGAL_BASE_URL`.

- Datenschutzerklaerung (Privacy Policy)
- Allgemeine Geschaeftsbedingungen (Terms)
- Impressum

## Weitergehende Dokumentation

| Dokument                               | Inhalt                                       |
| -------------------------------------- | -------------------------------------------- |
| `HANDOFF.md`                           | Session-Uebergabe mit aktuellem Projektstand |
| `BETA-COMPLETION-PLAN.md`              | 5-Tage-Plan fuer die letzten Beta-Luecken    |
| `BETA-READINESS-RECHECK-2026-03-13.md` | Recheck-Report (8.4/10)                      |
| `docs/ALERTING-RUNBOOK.md`             | Sentry Alerts, PostHog Events, Triage        |
| `tests/README.md`                      | Teststrategie und Maestro-Flows              |

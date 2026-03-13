# Der Dritte

Ein gemeinsamer digitaler Freund zur Verstaendigung zwischen Menschen.
Kein Therapeut, kein Ratgeber, kein Richter. Die App begleitet ruhig, neutral und klar.

## Architektur

```text
React Native (Expo SDK 55)
  -> Supabase (Auth, Postgres, Realtime, RLS, Edge Functions)
  -> LLM API (OpenAI-kompatibel)
  -> Mediation Edge Function (Prompts, Guardrails, Essenz-Extraktion)
  -> i18n (UI + Mediation in 6 Sprachen)
```

## Kernfunktionen

- Private Klaerung (`PRIVATE_CLARIFY`): neutrales Spiegeln, Beduerfnisse, Ich-Satz-Vorschlaege.
- Gemeinsame Bruecke (`SHARED_BRIDGE`): verbindende Moderation im Shared Room.
- Deeskalation (`DEESCALATE_REWRITE`): respektvolles Umschreiben eskalierender Formulierungen.
- Dual-Language Shared Room: pro Nutzer eigene Mediator-Antwort in seiner Sprache (targeted messages).
- Message-Translation im Shared Room (nur fremde User-Nachrichten, nicht eigene).
- Essence-System (`needs`, `summary`, `hot_topics`, `agreements`, `bridge`, `post_conflict_summary`) mit Versionierung.
- Token-basierter Send-Flow inkl. Optimistic UI und Realtime-Updates.

## Projektstruktur

```text
der-dritte/
├── App.tsx
├── package.json
├── .env.example
├── scripts/
│   ├── validate-build.sh
│   └── run-maestro.sh
├── .github/workflows/
│   ├── ci.yml
│   ├── lint-pr.yml
│   └── supabase-deploy.yml
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_token_system.sql
│   │   ├── 003_fixes.sql
│   │   ├── 004_join_room_error_precision.sql
│   │   ├── 005_post_conflict_summary_essence.sql
│   │   ├── 006_dual_language.sql
│   │   └── 20260312*_remote_history_sync.sql
│   └── functions/mediate/index.ts
├── src/
│   ├── i18n/
│   ├── navigation/
│   ├── screens/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   └── types/
└── tests/
    ├── unit/
    ├── e2e/
    └── README.md
```

## Setup

### 1. Voraussetzungen

- Node.js 20+
- npm
- Expo CLI via `npx expo ...`
- Supabase CLI (fuer Migrations/Functions)

### 2. App konfigurieren

```bash
cp .env.example .env
npm install
npx expo start
```

### 3. Supabase deployen

```bash
supabase link --project-ref <PROJECT_REF>
supabase db push
supabase functions deploy mediate --no-verify-jwt=false
```

Edge-Function-Secrets:

- `LLM_API_KEY`
- `LLM_API_URL`
- `LLM_MODEL`
- `CORS_ALLOWED_ORIGINS`

Client-`.env` Variablen (siehe `.env.example`):

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_REVENUECAT_API_KEY`

## Qualitaet, Build und Tests

```bash
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run typecheck
npm run test:unit
npm run build:check
npm run test:e2e
npm run test:e2e:headless
```

Details zu Teststrategie, Maestro-Flows und Artefakten: `tests/README.md`.

## CI/CD

### `.github/workflows/ci.yml`

- Job 1: Lint + Format Check
- Job 2: Typecheck + Unit Tests + Build Validation
- Job 3: Maestro E2E (mit Android Emulator, Artifacts + JUnit Report)

Hinweise:

- Trigger: Push auf `main` und `develop`, plus Pull Requests.
- E2E wird im PR-Kontext ohne Secrets (z. B. Dependabot) automatisch sauber geskippt.
- Concurrency aktiviert, damit alte Runs bei schnellen Folge-Pushes abgebrochen werden.

### `.github/workflows/lint-pr.yml`

- Schneller PR-Check nur fuer Lint + Format.

### `.github/workflows/supabase-deploy.yml`

- Deploy von Migrationen + `mediate` Function auf Push nach `main` bei Aenderungen unter `supabase/**`.
- Enthaltene Recovery-Logik fuer bekannte Out-of-Order-Migration-Historien (Repair 001-004, dann Retry mit `--include-all --yes`).

## i18n und Dual-Language

- Unterstuetzte Sprachen: `de`, `en`, `es`, `fr`, `it`, `ru`.
- UI-Strings liegen in `src/i18n/locales/*.json`.
- Die Edge Function lokalisiert Prompting, User-facing Fehler und Kontext-Texte pro Sprache.
- Bei bilingualen Shared-Rooms werden zwei Mediator-Nachrichten erzeugt, jeweils zielsprachlich und nutzerspezifisch ausgeliefert.

## Sicherheit

- RLS auf Kern-Tabellen in Supabase.
- Output-Validation mit Retry bei Guardrail-Verletzungen.
- Safety-Flagging im Chatverlauf.
- Rate-Limit in der Edge Function gegen Spam und Kosten-Spitzen.
- Shared Room nutzt nur Essenzen, keine ungefilterten privaten Rohtexte.

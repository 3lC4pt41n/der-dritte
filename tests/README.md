# Test Infrastructure

## Test Strategy

Die Test-Infrastruktur ist in mehreren Ebenen aufgebaut:

1. Static checks: ESLint + Prettier mit `--max-warnings=0` fuer saubere, konsistente Codequalitaet.
2. Unit tests: gezielte Business-Logic-Tests fuer den zentralen Chat-Send-Flow (`useChatRoom`).
3. DB security checks: statischer RLS/Policy-Preflight ueber alle Supabase-Migrations (`supabase/migrations/*.sql`).
4. DB state machine tests: pgTAP-Validierung der Room-Statuspfade (`supabase/tests/*.sql`).
5. Edge checks: Deno-Typecheck fuer alle Supabase Edge Functions (`supabase/functions/**/*.ts`).
6. Build validation: TypeScript Strict-Check plus Expo Build-Validierung (`expo config` + `expo export` Dry-Run).
7. E2E flows: Maestro-Tests fuer die wichtigsten User-Journeys auf React Native / Expo.

## Lokale Ausfuehrung

Voraussetzungen:

- Node.js 20+
- `npm install`
- Deno 2.x (fuer Edge-Function-Typecheck)
- Supabase CLI + laufende lokale Supabase-DB (Docker Desktop)
- Maestro CLI installiert ([Install Guide](https://maestro.mobile.dev/getting-started/installing-maestro))
- E2E-User vorhanden (in Supabase Auth) mit gueltigen Credentials

Benutzte Kommandos:

```bash
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run test:db:security
npm run typecheck
npm run test:edge
npm run hooks:install
npm run test:unit
npm run build:check
```

DB-Statuspfad-Tests (pgTAP):

```bash
supabase db start
supabase test db --linked=false
```

E2E lokal:

```bash
export E2E_TEST_USER_EMAIL="test-user@example.com"
export E2E_TEST_USER_PASSWORD="your-password"
npm run test:e2e
```

E2E headless/CI:

```bash
export E2E_TEST_USER_EMAIL="test-user@example.com"
export E2E_TEST_USER_PASSWORD="your-password"
npm run test:e2e:headless
```

Artefakte (Screenshots/Logs/JUnit) werden unter `tests/e2e/artifacts` erzeugt.

## E2E Flows

Die wichtigsten Flows liegen in `tests/e2e/flows/`:

- `auth.test.yaml`: Language Selection, Login, Logout
- `navigation.test.yaml`: Auth-Mode-Umschaltung (Login/Signup)
- `core-feature.test.yaml`: Raum erstellen, Invite-Code anzeigen, Join-Error-Validierung
- `onboarding.test.yaml`: Voller First-Use-Onboarding-Durchlauf
- `settings.test.yaml`: Settings-Eintraege und Logout/Delete-Optionen sichtbar
- `legal.test.yaml`: Privacy/Terms/Impressum aus Auth und Settings erreichbar
- `paywall.test.yaml`: Einstieg in Paywall ueber Token-Bar, Basis-UI sichtbar

## Unit Tests

Die Unit-Tests liegen unter `tests/unit/` und fokussieren aktuell den Send-Flow aus `useChatRoom`:

- `sendMessageFlow.test.js`: alle `SendChatMessageResult`-Pfade (`read_only`, `empty`, `no_tokens`, `sent`, `error`) inkl. Optimistic-Update- und Token-Consumption-Verhalten

Die zugrunde liegende TS-Logik wird vor dem Lauf in `node_modules/.cache/unit-tests/` transpiliert (`tsconfig.unit.json`).

## DB Tests (pgTAP)

Die DB-Tests liegen unter `supabase/tests/`:

- `rooms_status_test.sql`: Struktur-/Vertragschecks (Enums, Trigger, Funktionen, Views)
- `rooms_state_machine_paths_test.sql`: Verhaltenstests fuer Statuspfade:
  - A ready -> B ready -> `ready_phase`
  - Readiness-Ruecknahme -> `private_phase`
  - erneutes Ready -> `ready_phase`
  - `activate_shared_room` -> `shared_active`
  - `pause_room` / `resume_room` inkl. `status_before_pause`
  - Guard-Rails fuer unzulaessige Transitions
- `essence_cards_visibility_test.sql`: Sichtbarkeitsmatrix fuer `essence_cards_view`:
  - Person A sieht A-Observation/Needs/Feelings
  - Person B sieht B-Observation/Needs/Feelings
  - Nicht-Teilnehmende sehen 0 Zeilen

Gemeinsame Utilities:

- `tests/e2e/helpers/login.yaml`: Reusable Login-Step
- `tests/e2e/helpers/test-utils.js`: Dynamische Testdaten (z. B. Raumname)
- `tests/e2e/fixtures/mock-data.json`: Mock-/Fixture-Werte

## Neue Tests hinzufuegen

1. Eindeutige `testID`s in der UI setzen (React Native Komponenten).
2. Neue Flow-Datei unter `tests/e2e/flows/<feature>.test.yaml` anlegen.
3. Setup/Teardown im Flow selbst sicherstellen (`launchApp` mit `clearState`, `stopApp`).
4. Assertions auf Verhalten schreiben (nicht nur "App lebt noch").
5. Falls Wiederverwendung sinnvoll ist: Helpers unter `tests/e2e/helpers/` erweitern.

## CI/CD Pipeline Uebersicht

### `.github/workflows/ci.yml`

- Job 1: `Lint & Format Check` (15 Min)
- Job 2: `Type Check, DB-Security, Edge Check, Unit Tests & Build` (30 Min, nur bei gruenem Job 1)
- Job 3: `E2E Tests (Maestro)` (45 Min, nur bei gruenem Job 1 + 2)

Zusatz:

- Trigger: Push auf `main`/`develop` und alle Pull Requests
- Dependency-Caching: `actions/setup-node` mit npm cache
- Concurrency: cancel-in-progress bei schnellen Folge-Pushes
- E2E wird automatisch geskippt, wenn Secrets fehlen oder der Run von `dependabot[bot]` kommt
- E2E-Artefakte und JUnit-Report werden bei ausgefuehrten E2E-Runs hochgeladen/veroeffentlicht

### `.github/workflows/lint-pr.yml`

Leichtgewichtiger PR-Only Lint/Format-Check fuer schnelles Feedback.

## Bekannte Einschraenkungen / TODOs

- Maestro E2E benoetigt reale Test-User-Credentials (`E2E_TEST_USER_EMAIL`, `E2E_TEST_USER_PASSWORD`).
- Flows laufen aktuell gegen echte Backend-Dienste (kein isolierter API-Mock-Layer).
- Fuer hoehere Stabilitaet kann spaeter ein dedizierter E2E Seed/Reset-Mechanismus in Supabase ergänzt werden.

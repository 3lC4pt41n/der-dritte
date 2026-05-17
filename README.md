# Der Dritte

[![License: BSL 1.1](https://img.shields.io/badge/License-BSL_1.1-orange.svg)](LICENSE)

Stand: 2026-05-20

Ein gemeinsamer digitaler Freund zur Verstaendigung zwischen Menschen.
Kein Therapeut, kein Ratgeber, kein Richter. Die App begleitet ruhig, neutral und klar.

## Status

Active side-project. AI-based mediation app on NVC/GFK foundation.

Pre-beta: App Store submission and production-readiness checks are in progress. The safety layer is hardened iteratively, with Co-Founder / business-partner mediation as the current beta wedge.

Source-available under BSL 1.1. The license converts to MIT on 2030-05-20.

Bandwidth is limited; response when time allows. No support SLA.

## Security

If you find a safety-layer vulnerability, please report responsibly to <tim@contributors.community>.

I aim to respond within 14 days. Responsible disclosure is preferred over public proof-of-concept publication.

## Was das Produkt heute ist

Der Dritte ist eine React-Native-/Expo-App mit Supabase-Backend und einer modularisierten `mediate`-Edge-Function. Zwei Menschen bearbeiten einen Konflikt in getrennten privaten Raeumen und wechseln erst spaeter in einen moderierten gemeinsamen Raum. Die App ist mehrsprachig (26 Locale-Dateien, Kern: `de`, `en`, `es`, `fr`, `it`, `ru`), unterstuetzt dual-language Mediation und kombiniert zweistufige Safety-Checks, strukturierte GFK-Essenzkarten, Token-/Abo-Zugriff und Realtime-Updates.

## Was aktuell im Produkt steckt

- Drei-Stufen-Room-Architektur: `waiting` -> `private_phase` -> `ready_phase` -> `shared_active`, plus `paused`, `closed`, `terminated_safety` und Legacy-`active`.
- Person A bekommt sofort nach `createRoom()` ihren privaten Thread (`private_a`); Person B bekommt `private_b` erst beim Join via Einladungscode.
- Readiness-Flow im Private Room mit `set_ready_for_shared_room()` und `activate_shared_room()`.
- Shared Room mit mediator-zentrierter Darstellung: eigene User-Nachrichten bleiben sichtbar, rohe Nachrichten der Gegenseite werden bewusst ausgeblendet.
- Shared Barrier Gate: Im Shared Room antwortet der Mediator erst substantiell, wenn beide Seiten geantwortet haben. Vorher kommt ein sofortiger ACK in der jeweiligen Sprache.
- Mediation Operating System mit Relationship Presets (`cofounder`, `work`, `friends`, `partner`, `family`), Intensitaetsbewertung (`low`, `medium`, `high`, `critical`) und Transition Modes (`LIVE_SHARED`, `ASYNC_SHARED`, `SAFE_FRAME_REFERRAL`).
- Zweistufige Safety-Detection: unambige Regex-Muster loesen sofortige Eskalation aus; ambige Muster durchlaufen einen LLM-Classifier (`gpt-4.1-mini`). Drei Eskalationsstufen: `distress_pause`, `human_referral`, `hotline_referral`. Session-Level-Termination bei 3+ Incidents in 60 Minuten (Raumstatus wird `terminated_safety`).
- Dreistufiges Exit-Gate (R1): `soft_impulse` -> `pause_offer` -> `exit` mit frame-abhaengigen Schwellenwerten (Frame A/B/C). Concrete-Step-Erkennung setzt das Gate zurueck.
- Strukturierte GFK-Essenzkarten (`essence_cards`) mit `buildGfkEssencePrompt()`. Legacy-`essences` werden automatisch erkannt und konvertiert.
- FORBIDDEN_OUTPUT-Guardrails: 80+ Regex-Muster in 21 Sprachen verhindern Diagnosen, Schuldzuweisungen und direktive Ratschlaege in der LLM-Ausgabe.
- App-State-Reconnect: automatische Realtime-Wiederverbindung und Session-Refresh nach Background-/Idle-Phasen, mit Timeout-Schutz gegen haengende Spinner.
- Email-, Google- und Apple-Sign-In, Passwort-Reset per Deep Link und optionalem Auth-Mail-Hook.
- RevenueCat Paywall mit Token-Paketen und Abos.
- Sentry, PostHog, GitHub Actions, EAS Build und EAS OTA Update.

## Documentation

- [Architecture](ARCHITECTURE.md) — top-level technical architecture and mediation pipeline overview.
- [Vision](VISION.md) — product vision, current Co-Founder beta wedge, principles, roadmap logic.
- [Prompt Changelog](docs/PROMPT_CHANGELOG.md) — prompt-system version history and change notes.
- [Architecture docs](docs/architecture/) — deeper system notes, handoff specs, room model and prompt architecture.
- [Audit reports](docs/audits/) — structured acceptance reports, Codex reviews, safety/quality audits and Co-Founder prompt evaluations.
- [Launch and planning docs](docs/planning/) — launch plans and public-readiness notes that are safe to keep visible.
- [Operations](docs/operations/) — runbooks for alerting, webhooks and production checks.

## Architektur

### System-Ueberblick

```mermaid
flowchart TD
  subgraph Client["Expo / React Native App"]
    App["App.tsx bootstrap"]
    Nav["Navigation + Screens"]
    Chat["useChatRoom + services/mediation.ts"]
    Obs["Sentry + PostHog + RevenueCat"]
    App --> Nav --> Chat
    App --> Obs
  end

  subgraph Backend["Supabase"]
    Auth["Auth + Profiles"]
    DB["Postgres + RLS"]
    RT["Realtime"]
    Views["room_state_view / essence_cards_view / room_events"]
    Edge["Edge Functions"]
    Auth --> DB
    DB --> RT
    DB --> Views
  end

  subgraph EdgeFns["Edge Functions"]
    Mediate["mediate"]
    Delete["delete-account"]
    Mail["send-auth-email (optional auth hook)"]
  end

  subgraph Mediation["mediate internals"]
    Middleware["middleware.ts"]
    Safety["safety.ts + safety-handler.ts + safety-classifier.ts"]
    Barrier["shared-barrier.ts + barrier-ack.ts"]
    Routing["routing.ts + stage-routing.ts"]
    Context["context-builder.ts"]
    Flow["mediation-flow.ts"]
    ExitGate["shared-exit-gate.ts"]
    Essence["essence-generator.ts"]
    LLM["llm.ts"]
    Middleware --> Safety --> Barrier --> Routing --> Context --> Flow --> ExitGate --> Essence
    Flow --> LLM
  end

  Chat --> RT
  Chat --> Views
  Chat --> Edge
  Edge --> Mediate
  Edge --> Delete
  Edge --> Mail
  Mediate --> DB
```

### Wichtige Architekturpunkte

- Client: Expo SDK 55, React 19, React Native 0.83, React Navigation 7, i18next.
- Backend: Supabase Auth, Postgres, Realtime, RLS, RPCs, Security-Definer Views und Edge Functions.
- Mediation: OpenAI-kompatibler Responses-API-Endpoint mit 30s Timeout, Retry auf Timeout/5xx und Output-Guardrails.
- Monetarisierung: RevenueCat fuer Token-Pakete, Abo-Status und Paywall.
- Beobachtbarkeit: Sentry im Client und als lightweight HTTP sender in Edge Functions; PostHog via HTTP API ohne Client-SDK.

## Room Lifecycle

```mermaid
stateDiagram-v2
  [*] --> waiting: createRoom()
  waiting: private_a thread exists

  waiting --> private_phase: join_room_by_code()
  private_phase: private_a + private_b

  private_phase --> ready_phase: both ready_for_shared_room = true
  ready_phase --> private_phase: readiness retracted
  ready_phase --> shared_active: activate_shared_room()
  shared_active: shared thread exists

  private_phase --> paused: pause_room()
  ready_phase --> paused: pause_room()
  shared_active --> paused: pause_room()

  paused --> private_phase: resume_room()
  paused --> ready_phase: resume_room()
  paused --> shared_active: resume_room()

  shared_active --> closed: close / referral / exit gate
  shared_active --> terminated_safety: 3+ safety incidents in 60min
  terminated_safety: room permanently blocked
```

Hinweise:

- Legacy-Raeume mit Status `active` werden im Frontend und in der Edge Function weiterhin akzeptiert.
- `room_state_view` liefert pro Teilnehmer lesbare Readiness- und Partner-Infos ohne RLS-Rekursion.
- `essence_cards_view` zeigt jeder Person nur ihre eigenen Gefuehle/Beduerfnisse, aber gemeinsame Beobachtungen, Common Ground und Next Step in der jeweils passenden Sprache.

## Mediation Operating System

Das Mediation Operating System ist die Routing- und Sicherheitslogik in `supabase/functions/mediate/`. Es entscheidet, wie eine Unterhaltung in den Private Rooms vorbereitet wird, ob ein Shared Room live oder shielded/async laufen sollte und wann ein Referral oder ein kontrollierter Exit noetig ist.

### Kernbausteine

| Ebene                | Aktuelle Implementierung                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Safety-First         | Zweistufig: Regex + LLM-Classifier. Session-Termination bei 3+ Incidents/60min. `terminated_safety` blockiert Room. |
| Relationship Presets | `cofounder`, `work`, `friends`, `partner`, `family`                                                                 |
| Intensitaet          | `low`, `medium`, `high`, `critical` mit Signals + Asymmetrie-Flags                                                  |
| Private Modes        | `PRIVATE_INTAKE`, `PRIVATE_CLARIFY`, `PRIVATE_PREPARE_SHARED`                                                       |
| Shared Modes         | `SHARED_BRIDGE`, `DEESCALATE_REWRITE`                                                                               |
| Transition Modes     | `LIVE_SHARED`, `ASYNC_SHARED`, `SAFE_FRAME_REFERRAL`                                                                |
| Barrier Gate         | Shared Room: Mediator antwortet erst, wenn beide Seiten gesprochen haben                                            |
| Exit-Logik           | R1 Three-Stage Exit Gate: `soft_impulse` -> `pause_offer` -> `exit`, frame-abhaengig                                |
| Output-Guardrails    | `FORBIDDEN_OUTPUT` (80+ Regex, 21 Sprachen) + `validateOutput()` vor Auslieferung                                   |
| Essenz-Ausgabe       | GFK-Karten mit `trigger_phase = after_private \| after_shared \| manual`                                            |

```mermaid
flowchart TD
  Msg["Neue User-Nachricht"] --> TermCheck{"Room terminated?"}
  TermCheck -->|ja| TermMsg["Termination-Nachricht"]
  TermCheck -->|nein| Safety{"Safety-Treffer?"}
  Safety -->|ja| TermCount{"3+ Incidents?"}
  TermCount -->|ja| Terminate["Room -> terminated_safety"]
  TermCount -->|nein| Referral["Referral / Hotline / Webhook"]
  Safety -->|nein| Scope{"Private oder Shared?"}

  Scope -->|private| Intake["PRIVATE_INTAKE"]
  Intake --> Assess["Relationship preset + intensity + asymmetry"]
  Assess --> Hold{"Deep process active?"}
  Hold -->|ja| Clarify["PRIVATE_CLARIFY / PRIVATE_PREPARE_SHARED"]
  Hold -->|nein| Gate["Situation Gate"]
  Clarify --> Gate

  Gate -->|LIVE_SHARED| Live["Live shared bridge"]
  Gate -->|ASYNC_SHARED| Async["Shielded async bridge"]
  Gate -->|SAFE_FRAME_REFERRAL| Referral

  Scope -->|shared| Barrier{"Barrier: beide gesprochen?"}
  Barrier -->|nein| ACK["Sofort-ACK, warte auf andere Seite"]
  Barrier -->|ja| Shared["SHARED_BRIDGE or DEESCALATE_REWRITE"]

  Live --> Exit["Shared exit gate"]
  Async --> Exit
  Shared --> Exit

  Exit -->|weiter| Essence["GFK essence card + transfer preview"]
  Exit -->|pause| Pause["Pause room"]
  Exit -->|referral| Referral
```

Wichtige Produktentscheidungen im OS:

- Partner-Faelle koennen nicht versehentlich in `LIVE_SHARED` landen.
- High-Intensity kann in `ASYNC_SHARED` shielded laufen.
- `SAFE_FRAME_REFERRAL` schliesst den Room kontrolliert und zeigt stattdessen einen sicheren Weiterverweis.
- Im Shared Room werden keine ungefilterten privaten Rohtexte der anderen Person angezeigt.

## Repo-Struktur

```text
.
├── App.tsx
├── app.json
├── eas.json
├── src/
│   ├── components/              # UI building blocks (EssenceCard, ReadinessCard, SafetyBanner, ...)
│   ├── hooks/                   # useChatRoom, sendMessageFlow, useAppStateReconnect
│   ├── i18n/                    # 6 Locales
│   ├── lib/                     # Supabase, purchases, analytics, sentry, db helpers, SSO
│   ├── navigation/              # AppNavigator + deep linking
│   ├── screens/                 # Auth, Home, PrivateRoom, SharedRoom, Timeline, Settings, ...
│   ├── services/                # Mediation service client
│   └── types/
├── supabase/
│   ├── config.toml
│   ├── functions/
│   │   ├── mediate/             # Routing, prompts, safety, LLM, persistence, essence generation
│   │   ├── delete-account/
│   │   ├── send-auth-email/
│   │   └── _shared/
│   ├── migrations/
│   └── tests/                   # pgTAP tests
├── tests/
│   ├── e2e/                     # Maestro flows
│   └── unit/                    # prompt/routing/send-flow regression tests
├── docs/
│   ├── architecture/
│   ├── operations/
│   ├── legal/
│   └── ...
└── emails/                      # localized email content previews
```

## Lokale Entwicklung

### Voraussetzungen

- Node.js 20+
- npm
- Deno 2.x
- Supabase CLI
- Docker Desktop fuer `supabase db start` / `supabase test db`
- Java 17 + Maestro CLI fuer E2E
- Expo via `npx expo ...`
- Optional: `eas-cli` fuer Cloud Builds / Submit

### Betriebssysteme

- macOS ist der reibungsloseste Weg und fuer lokale iOS-Simulatoren/-Builds erforderlich.
- Linux funktioniert fuer JS-, Supabase-, Android- und CI-nahe Arbeit gut.
- Windows ist nicht first-class dokumentiert; falls noetig, WSL2 fuer CLI-Tools und Android Studio auf dem Host verwenden.

### Schnellstart

```bash
npm install
cp .env.example .env
npm run hooks:install
# .env ausfuellen
npx expo start
```

Nuetzliche Startkommandos:

```bash
npm run ios
npm run android
npm run web
```

## Umgebungsvariablen

### Client (`.env`)

| Variable                                | Pflicht             | Zweck                                                         |
| --------------------------------------- | ------------------- | ------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`              | ja                  | Supabase Projekt-URL                                          |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY`         | ja                  | Public Anon Key                                               |
| `EXPO_PUBLIC_API_URL`                   | ja                  | Edge-Function-Basis-URL, meist `${SUPABASE_URL}/functions/v1` |
| `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY`  | ja fuer iOS IAP     | RevenueCat Public SDK Key fuer iOS                            |
| `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY` | ja fuer Android IAP | RevenueCat Public SDK Key fuer Android                        |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`      | empfohlen           | Google Sign-In / Supabase ID token exchange                   |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`      | optional            | zusaetzlicher iOS Client fuer Google Sign-In                  |
| `EXPO_PUBLIC_SENTRY_DSN`                | empfohlen           | Client-Side Sentry                                            |
| `EXPO_PUBLIC_SENTRY_ENABLE_IN_DEV`      | optional            | aktiviert Sentry lokal in Dev Builds                          |
| `EXPO_PUBLIC_POSTHOG_API_KEY`           | ja fuer Beta        | Analytics via PostHog Frontend SDK                            |
| `EXPO_PUBLIC_POSTHOG_HOST`              | empfohlen           | Default ist `https://eu.i.posthog.com`                        |
| `EXPO_PUBLIC_LEGAL_BASE_URL`            | optional            | Base-URL fuer gehostete Legal-Seiten                          |

Hinweise:

- `.env.example` ist die gepflegte Vorlage fuer lokale Setups.
- `src/lib/supabase.ts` hat Fallback-Werte fuer bestehende Produktions-Builds; neue Umgebungen sollten trotzdem explizit konfiguriert werden.

### Supabase Secrets / Edge-Function-Konfiguration

| Secret                              | Pflicht   | Zweck                                             |
| ----------------------------------- | --------- | ------------------------------------------------- |
| `LLM_API_KEY`                       | ja        | API Key fuer den OpenAI-kompatiblen Endpoint      |
| `LLM_API_URL`                       | empfohlen | Default ist `https://api.openai.com/v1/responses` |
| `LLM_MODEL`                         | empfohlen | Empfohlen: `gpt-5.4`                              |
| `LLM_REASONING_EFFORT`              | optional  | Empfohlen: `medium` fuer GPT-5.4                  |
| `CORS_ALLOWED_ORIGINS`              | empfohlen | Allowlist fuer Edge Functions                     |
| `SENTRY_DSN`                        | optional  | Edge-Function Sentry                              |
| `SAFETY_ALERT_WEBHOOK_URL`          | optional  | Ops-/Slack-Webhook fuer Safety Alerts             |
| `SAFETY_ALERT_WEBHOOK_BEARER_TOKEN` | optional  | Bearer Token fuer den Webhook                     |
| `SAFETY_ALERT_TIMEOUT_MS`           | optional  | Timeout fuer Alert Delivery                       |

Optional fuer den Auth-Mail-Hook:

| Secret              | Zweck                                                |
| ------------------- | ---------------------------------------------------- |
| `RESEND_API_KEY`    | Versand ueber Resend                                 |
| `RESEND_FROM_EMAIL` | Absender, z. B. `Der Dritte <noreply@derdritte.app>` |
| `AUTH_HOOK_SECRET`  | Shared Secret fuer Supabase Auth Hook                |

## Supabase und Deployment

### Lokales DB-/Schema-Setup

```bash
supabase db start
supabase db push
npm run test:edge
```

### Remote Deploy

```bash
supabase link --project-ref <PROJECT_REF>
supabase db push
supabase functions deploy mediate --no-verify-jwt=true
supabase functions deploy delete-account --no-verify-jwt=false
```

Optional fuer den Auth-Mail-Hook:

```bash
supabase functions deploy send-auth-email --no-verify-jwt
```

Wichtige Nuance:

- `mediate` wird mit `verify_jwt = false` deployt, weil die Function den Bearer Token selbst prueft und den User danach ueber Supabase Auth aufloest.
- `delete-account` laeuft mit JWT-Verifikation.
- `send-auth-email` ist fuer Supabase Auth Hooks gedacht und benoetigt kein User-JWT.

## Qualitaet und Tests

### Lokale Checks

```bash
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run typecheck
npm run test:db:security
npm run test:edge
npm run test:unit
npm run test:invariants
npm run build:check
```

### pgTAP / Datenbanktests

```bash
supabase db start
supabase test db --linked=false
```

Die pgTAP-Suite prueft u. a.:

- Room-Statuspfade und Guard Rails
- Pause/Resume und `status_before_pause`
- Sichtbarkeitsmatrix von `essence_cards_view`

### E2E

```bash
export E2E_TEST_USER_EMAIL="test-user@example.com"
export E2E_TEST_USER_PASSWORD="your-password"
npm run test:e2e
npm run test:e2e:headless
```

Wichtige Flows liegen unter `tests/e2e/flows/`, darunter `three-stage-smoke.test.yaml`, Auth, Onboarding, Paywall, Settings und Legal.

## CI/CD

| Workflow                                        | Zweck                                                                                                                 |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`                      | Lint, Format, DB-Security, pgTAP, Typecheck, Edge Check, Unit Tests, Prompt Invariants, Build Validation, Maestro E2E |
| `.github/workflows/lint-pr.yml`                 | schneller PR-Only Lint-/Format-Check                                                                                  |
| `.github/workflows/auto-format.yml`             | automatische Prettier-Korrektur auf `main` / `develop`                                                                |
| `.github/workflows/eas-build.yml`               | EAS Cloud Builds fuer iOS/Android, optional Submit                                                                    |
| `.github/workflows/eas-update.yml`              | OTA Updates fuer JS-only Aenderungen oder manuelle Releases                                                           |
| `.github/workflows/supabase-deploy.yml`         | Production-Deploy fuer Migrationen und Edge Functions                                                                 |
| `.github/workflows/supabase-deploy-staging.yml` | Staging-Deploy fuer `develop`                                                                                         |

Die Deploy-Workflows enthalten zusaetzlich Smoke Tests fuer `mediate` und `delete-account`.

## Sicherheit und Beobachtbarkeit

- RLS bleibt das Sicherheitsfundament fuer Kern-Tabellen.
- Private Threads sind strikt getrennt; Person A sieht nicht die privaten Nachrichten von Person B und umgekehrt.
- `essence_cards_view` reduziert Sichtbarkeit auf die fuer den jeweiligen Teilnehmer freigegebenen Spalten.
- Safety-Treffer werden als `safety_incidents` gespeichert und koennen an einen Webhook gespiegelt werden. Bei 3+ Incidents in 60 Minuten wird der Room auf `terminated_safety` gesetzt und fuer weitere Nachrichten gesperrt.
- Sentry ist im Client frueh initialisiert und redigiert sensible Header in Breadcrumbs.
- PostHog laeuft bewusst leichtgewichtig ueber die HTTP API.

## Weiterfuehrende Dokumentation

- [`docs/architecture/three-stage-rooms-spec.md`](docs/architecture/three-stage-rooms-spec.md) - Detail-Spec fuer Room-State-Machine und Essenzkarten
- [`docs/architecture/understanding.md`](docs/architecture/understanding.md) - komprimierter Ist-Stand nach der Umstellung
- [`docs/operations/alerting-runbook.md`](docs/operations/alerting-runbook.md) - Sentry, PostHog und allgemeines Alerting
- [`docs/operations/safety-alerting-runbook.md`](docs/operations/safety-alerting-runbook.md) - Safety-Webhook und Incident Handling
- [`docs/operations/email-setup.md`](docs/operations/email-setup.md) - Resend + Auth-Hook Setup
- [`tests/README.md`](tests/README.md) - Teststrategie, lokale Ausfuehrung und E2E-Hinweise
- [`emails/README.md`](emails/README.md) - Struktur der lokalisierten Email-Inhalte
- [`docs/legal/`](docs/legal/) - Privacy, Terms, Impressum fuer GitHub Pages / WebView

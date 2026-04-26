# Der Dritte Architecture

Stand: 2026-04-26

Diese Datei ist die zentrale technische Architekturuebersicht fuer Der Dritte.
Sie beschreibt die tragenden Systemgrenzen, Datenfluesse, Sicherheitsgates und
Betriebsmechaniken. Detaildokumente bleiben in `docs/`, insbesondere
`docs/prompt-architecture.md`, `docs/architecture/three-stage-rooms-spec.md`,
`docs/decisions/` und `docs/operations/`.

## 1. Systemkontext

Der Dritte ist eine Expo-/React-Native-App mit Supabase als Backend. Zwei
Personen arbeiten in getrennten privaten Raeumen an einem Konflikt und wechseln
erst nach Readiness und Prozessvertrag in einen gemeinsamen moderierten Raum.
Die Mediation selbst wird serverseitig in Supabase Edge Functions orchestriert.

```mermaid
flowchart LR
  subgraph Users["Menschen im Konflikt"]
    A["Person A"]
    B["Person B"]
  end

  subgraph Client["Expo / React Native App"]
    Screens["Screens + Navigation"]
    ChatHook["useChatRoom"]
    MediationClient["services/mediation.ts"]
    LocalI18n["i18next + locale files"]
    Purchases["RevenueCat client"]
    ObservabilityClient["Sentry + PostHog"]
  end

  subgraph Supabase["Supabase Project"]
    Auth["Auth + OAuth + password reset"]
    Postgres["Postgres + RLS + RPCs"]
    Realtime["Realtime channels"]
    Edge["Edge Functions"]
  end

  subgraph External["External Services"]
    LLM["OpenAI-compatible LLM endpoint"]
    RevenueCat["RevenueCat webhooks/API"]
    Email["Auth email delivery"]
    Alerts["Safety alert webhook"]
    Sentry["Sentry"]
    PostHog["PostHog"]
  end

  A --> Screens
  B --> Screens
  Screens --> ChatHook
  Screens --> LocalI18n
  Screens --> Purchases
  ChatHook --> MediationClient
  ChatHook --> Postgres
  ChatHook --> Realtime
  MediationClient --> Edge
  Screens --> Auth
  Edge --> Postgres
  Edge --> LLM
  Edge --> Alerts
  Edge --> Email
  RevenueCat --> Edge
  Purchases --> RevenueCat
  ObservabilityClient --> Sentry
  ObservabilityClient --> PostHog
  Edge --> Sentry
  Edge --> PostHog
```

## 2. Schichten und Verantwortungen

| Schicht                | Primaere Dateien                                                                                   | Verantwortung                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| App Shell              | `App.tsx`, `src/navigation/AppNavigator.tsx`                                                       | Bootstrap, Auth-Session, Deep Links, Navigation                                        |
| Screens                | `src/screens/`                                                                                     | Produktablaeufe: Auth, Home, Room Setup, Private Room, Shared Room, Timeline, Settings |
| UI-Komponenten         | `src/components/`                                                                                  | Wiederverwendbare Cards, Modals, Banners, Readiness- und Essence-UI                    |
| Client State           | `src/hooks/useChatRoom.ts`, `src/hooks/chatRoom/sendMessageFlow.ts`                                | Chat-Ladezustand, Optimistic UI, Realtime, Read-only Gates, Send Flow                  |
| Client Services        | `src/services/mediation.ts`, `src/lib/db/`                                                         | Supabase RPCs, Edge-Function-Aufrufe, DB Queries                                       |
| Backend Orchestrierung | `supabase/functions/mediate/`                                                                      | Auth, Safety, Routing, Prompting, LLM Calls, Persistenz, Essence Generation            |
| Backend Support        | `supabase/functions/delete-account/`, `send-auth-email/`, `revenuecat-webhook/`, `extract-memory/` | Account Lifecycle, Auth-Mail, Billing Webhooks, Memory Extraction                      |
| Datenmodell            | `supabase/migrations/`, `supabase/tests/`                                                          | Tabellen, RLS, Views, RPCs, pgTAP Tests                                                |
| Qualitaet              | `scripts/`, `tests/`, `.github/workflows/`                                                         | Typecheck, Lint, Edge Checks, DB Security, Unit, Prompt, i18n, E2E                     |

```mermaid
flowchart TB
  subgraph App["Client Application"]
    Navigator["AppNavigator"]
    Screens["screens/*"]
    Components["components/*"]
    Hooks["hooks/*"]
    Services["services/* + lib/db/*"]
    I18n["i18n/*"]
  end

  subgraph Backend["Supabase Backend"]
    Rpc["Postgres RPCs"]
    Views["Security-definer Views"]
    Rls["RLS Policies"]
    EdgeMediate["mediate Edge Function"]
    EdgeAux["auxiliary Edge Functions"]
  end

  subgraph Core["Mediation Core"]
    Middleware["middleware.ts"]
    Safety["safety-handler.ts"]
    Routing["routing.ts + stage-routing.ts"]
    Context["context-builder.ts"]
    Flow["mediation-flow.ts"]
    Llm["llm.ts"]
    Persistence["message-persistence.ts"]
    Essence["essence-generator.ts"]
    Memory["memory-loader.ts + memory-writer.ts"]
  end

  Navigator --> Screens
  Screens --> Components
  Screens --> Hooks
  Hooks --> Services
  Screens --> I18n
  Services --> Rpc
  Services --> Views
  Services --> EdgeMediate
  Services --> Rls
  EdgeMediate --> Middleware
  Middleware --> Safety
  Safety --> Routing
  Routing --> Context
  Context --> Flow
  Flow --> Llm
  Flow --> Persistence
  Flow --> Essence
  Flow --> Memory
  EdgeAux --> Rpc
```

## 3. Room Lifecycle

Die Room-Architektur trennt private Vorbereitung und gemeinsamen Raum bewusst.
Person A erhaelt beim Erstellen sofort `private_a`; Person B erhaelt
`private_b` erst beim Join. Der gemeinsame Thread entsteht erst bei
`shared_active`.

```mermaid
stateDiagram-v2
  [*] --> waiting: createRoom()
  waiting: Person A private_a exists

  waiting --> private_phase: join_room_by_code()
  private_phase: private_a + private_b

  private_phase --> ready_phase: both set_ready_for_shared_room(true)
  ready_phase --> private_phase: either side retracts readiness
  ready_phase --> shared_active: activate_shared_room()
  shared_active: shared thread exists

  private_phase --> paused: pause_room()
  ready_phase --> paused: pause_room()
  shared_active --> paused: pause_room()

  paused --> private_phase: resume_room()
  paused --> ready_phase: resume_room()
  paused --> shared_active: resume_room()

  private_phase --> closed: explicit close
  ready_phase --> closed: explicit close
  shared_active --> closed: exit gate or explicit close
  waiting --> closed: explicit close

  private_phase --> terminated_safety: safety termination
  ready_phase --> terminated_safety: safety termination
  shared_active --> terminated_safety: safety termination
  terminated_safety --> [*]
  closed --> [*]
```

Wichtige Invarianten:

- `waiting` erlaubt Person A bereits private Mediation.
- `private_phase` ist der Standardzustand nach dem Join von Person B.
- `ready_phase` ist reversibel, solange der Shared Room nicht aktiviert wurde.
- `shared_active` ist der einzige regulaere Zustand fuer den gemeinsamen Thread.
- `paused`, `closed` und `terminated_safety` machen Chat-Interaktion read-only.
- Legacy-Status `active` wird defensiv weiter akzeptiert.

## 4. Mediation Request Pipeline

Der normale Mediationsturn laeuft ueber die `mediate` Edge Function. Spezial-
Actions wie Bootstrap, Shared-Message-Gate, Essence-Generierung und
Prozessvertrag werden vor dem generischen LLM-Flow abgefangen.

```mermaid
flowchart TD
  Request["Client invokes mediate"] --> Cors["CORS + origin check"]
  Cors --> Auth["authenticateRequest"]
  Auth --> Validate["validateRequest + thread access"]

  Validate --> Action{"action"}
  Action -->|translate| Translate["handleTranslateAction"]
  Action -->|bootstrap_private| BootstrapPrivate["handleBootstrapPrivateAction"]
  Action -->|bootstrap_shared| BootstrapShared["handleBootstrapSharedAction"]
  Action -->|send_shared| SharedGate["handleSendSharedAction"]
  Action -->|generate_essence| ManualEssence["handleManualEssenceAction"]
  Action -->|confirm_contract|getContract["Process contract handlers"]
  Action -->|mediate or empty| Generic["Generic mediation flow"]

  Generic --> Terminated{"Room terminated_safety?"}
  Terminated -->|yes| TerminationMsg["Return termination message"]
  Terminated -->|no| SessionSafety{"3+ safety incidents in 60min?"}
  SessionSafety -->|yes| MarkTerminated["Set room -> terminated_safety"]
  SessionSafety -->|no| Safety["Two-stage safety gate"]

  Safety -->|escalation| SafetyResponse["Referral / pause / hotline response"]
  Safety -->|pass| Memory["Load memory overlay if enabled"]
  Memory --> Mode["selectMediationMode"]
  Mode --> Context["buildConversationContext"]
  Context --> Scope{"private or shared"}

  Scope -->|private| SituationGate["assessIntensity + evaluateTransition"]
  SituationGate --> PromptPrivate["Build private prompt"]

  Scope -->|shared sync| Barrier{"Both participants spoke?"}
  Barrier -->|no| Ack["Persist barrier ACK"]
  Barrier -->|yes| Contract{"Process contract confirmed?"}
  Contract -->|no| ContractMsg["Return contract prompt"]
  Contract -->|yes| PromptShared["Build shared prompt"]

  Scope -->|shared async| PromptShared
  PromptPrivate --> Llm["LLM call + forbidden output retry"]
  PromptShared --> Llm
  Llm --> Persist["Persist mediator message"]
  Persist --> Essence["Maybe generate GFK essence card"]
  Essence --> Response["Return JSON response"]
```

## 5. Shared Room v2

Shared Room v2 trennt rohe User-Nachrichten von mediatorischer Sichtbarkeit.
Jede Shared-Nachricht wird zuerst durch `send_shared` bewertet. Nur
`visibility = direct` ist fuer die andere Person als Rohtext sichtbar; bei
`visibility = mediated` sieht die andere Seite nur die Mediator-Reformulierung.

```mermaid
sequenceDiagram
  autonumber
  participant User as Participant
  participant App as React Native App
  participant Edge as mediate/send_shared
  participant DB as Postgres
  participant LLM as LLM
  participant Other as Other Participant App

  User->>App: send shared message
  App->>Edge: action=send_shared
  Edge->>DB: load room + recent messages
  Edge->>Edge: evaluateSharedMessage()
  Edge->>DB: insert user message with visibility

  alt visibility = mediated
    Edge->>LLM: buildMediatedReframePrompt()
    LLM-->>Edge: mediator reframe
    Edge->>DB: insert mediator message
    DB-->>Other: realtime mediator message
  else visibility = direct
    DB-->>Other: realtime raw user message
    opt trend needs interjection
      Edge->>LLM: buildInterjectionPrompt()
      LLM-->>Edge: mediator interjection
      Edge->>DB: insert mediator message
      DB-->>Other: realtime mediator message
    end
  end

  Edge-->>App: gate result
```

Shared Room v2 Gates:

- `message-gate.ts` erkennt Eskalation, Beschuldigung, Beleidigung,
  Ultimaten und nachlaufende Intensitaetsmuster.
- `room_participants.full_mediation` erzwingt auf Wunsch einer Person volle
  Mediation fuer alle Nachrichten der Gegenseite.
- `rooms.shared_mode = sync` aktiviert das Barrier Gate: Der Mediator antwortet
  substantiell erst, wenn beide Seiten seit der letzten substantiellen
  Mediatornachricht geschrieben haben.
- `rooms.shared_mode = async` bypassed die Barrier und erlaubt Antwort pro
  Nachricht.

## 6. Datenmodell und Sichtbarkeit

```mermaid
erDiagram
  PROFILES ||--o{ ROOMS : creates
  PROFILES ||--o{ ROOM_PARTICIPANTS : joins
  ROOMS ||--o{ ROOM_PARTICIPANTS : has
  ROOMS ||--o{ THREADS : owns
  THREADS ||--o{ MESSAGES : contains
  ROOMS ||--o{ ESSENCES : legacy_summaries
  ROOMS ||--o{ ESSENCE_CARDS : structured_cards
  ROOMS ||--o{ PROCESS_CONTRACTS : governs
  ROOMS ||--o{ SAFETY_INCIDENTS : records
  ROOMS ||--o{ ROOM_EVENTS : emits
  PROFILES ||--o{ USER_MEMORY : owns
  PROFILES ||--o{ DYAD_MEMORY : user_a
  PROFILES ||--o{ DYAD_MEMORY : user_b

  PROFILES {
    uuid id PK
    text display_name
    text language
    boolean memory_consent
    boolean safety_memory_objection
  }

  ROOMS {
    uuid id PK
    uuid created_by FK
    room_status status
    text invite_code
    text relationship_type
    text transition_mode
    text shared_mode
    jsonb intensity_assessment
    jsonb intensity_trail
  }

  ROOM_PARTICIPANTS {
    uuid id PK
    uuid room_id FK
    uuid user_id FK
    participant_role role
    boolean ready_for_shared_room
    boolean full_mediation
  }

  THREADS {
    uuid id PK
    uuid room_id FK
    thread_scope scope
  }

  MESSAGES {
    uuid id PK
    uuid thread_id FK
    sender_type sender_type
    uuid sender_user_id
    uuid target_user_id
    text visibility
    jsonb metadata
  }

  ESSENCE_CARDS {
    uuid id PK
    uuid room_id FK
    text trigger_phase
    text observation_person_a_lang
    text observation_person_b_lang
    text feelings_person_a
    text feelings_person_b
    text needs_person_a
    text needs_person_b
  }

  PROCESS_CONTRACTS {
    uuid id PK
    uuid room_id FK
    jsonb rules
    boolean confirmed_a
    boolean confirmed_b
  }

  USER_MEMORY {
    uuid id PK
    uuid user_id FK
    user_memory_kind kind
    jsonb content
    text confidence
    timestamptz expires_at
  }

  DYAD_MEMORY {
    uuid id PK
    uuid user_a_id FK
    uuid user_b_id FK
    dyad_memory_kind kind
    jsonb content
    text visible_to
    boolean asymmetry_context
  }
```

Sichtbarkeitsprinzipien:

- RLS schuetzt Tabellen standardmaessig nach Raumteilnahme und Thread-Scope.
- `room_state_view` entkoppelt Partner-/Readiness-Status von rekursiven
  RLS-Abfragen.
- `essence_cards_view` zeigt jeder Person nur eigene Gefuehle und Beduerfnisse,
  aber gemeinsame Beobachtung, Common Ground und naechsten Schritt.
- Shared-Nachrichten der Gegenseite sind nur sichtbar, wenn
  `messages.visibility = direct`.
- Mediatornachrichten koennen per `target_user_id` gezielt nur einer Person
  angezeigt werden.
- `user_memory` ist pro User sichtbar; `dyad_memory.visible_to` kann `both`,
  `mediator_only` oder eine spezifische User-ID sein.

## 7. Sicherheitsarchitektur

Safety ist serverseitig und fail-safe. Der Client zeigt Safety-Banner und
Read-only-Zustaende, aber die eigentliche Entscheidung liegt in der Edge
Function und in der Datenbank.

```mermaid
flowchart TD
  UserText["User message"] --> Unambiguous{"Unambiguous crisis regex?"}
  Unambiguous -->|yes| Hotline["hotline_referral"]
  Unambiguous -->|no| Ambiguous{"Ambiguous safety regex?"}
  Ambiguous -->|yes| Classifier["LLM safety classifier"]
  Ambiguous -->|no| HighRisk{"High-risk structural pattern?"}

  Classifier -->|crisis| Hotline
  Classifier -->|classifier error or low confidence| Distress["distress_pause fail-safe"]
  Classifier -->|non-crisis| HighRisk

  HighRisk -->|yes| Human["human_referral"]
  HighRisk -->|no| DistressCheck{"Distress pattern after context threshold?"}
  DistressCheck -->|yes| Distress
  DistressCheck -->|no| Pass["Normal mediation"]

  Hotline --> Incident["Insert safety_incidents"]
  Human --> Incident
  Distress --> Incident
  Incident --> Count{"3+ incidents in 60 minutes?"}
  Count -->|yes| Terminate["rooms.status = terminated_safety"]
  Count -->|no| SafetyMessage["Persist safety response"]
```

Zentrale Regeln:

- Akute Safety-Signale werden nicht durch Message-Count-Gates abgeschwaecht.
- Ambige Safety-Signale werden klassifiziert; Fehler fuehren zu
  `distress_pause`.
- Drei Safety-Incidents innerhalb von 60 Minuten terminieren die Session.
- `terminated_safety` blockiert weitere substanzielle Mediation ohne LLM Call.
- Output-Guardrails pruefen Mediatorantworten gegen verbotene Muster und
  triggern einmalig einen Retry mit strengerer Temperatur.

## 8. Prompt-, Memory- und Essence-System

Das Mediation Operating System ist eine serverseitige Pipeline aus Moduswahl,
Prompt-Komposition, LLM Call, Validierung, Persistenz und strukturierter
Verdichtung.

```mermaid
flowchart LR
  Context["Conversation context"] --> Mode["Mediation mode"]
  Mode --> StageRouting["stage-routing.ts"]
  StageRouting --> PromptBlocks["Prompt builders + prompt registry"]
  PromptBlocks --> MemoryOverlay["Optional memory overlay"]
  MemoryOverlay --> LLMCall["callLLM"]
  LLMCall --> OutputRules["FORBIDDEN_OUTPUT validation"]
  OutputRules --> Persist["Persist mediator output"]
  Persist --> TurnLog["Structured turn log"]
  Persist --> EssenceTrigger{"Essence trigger?"}
  EssenceTrigger -->|after_private| PrivateEssence["Private GFK extraction"]
  EssenceTrigger -->|after_shared| SharedEssence["Shared GFK card"]
  EssenceTrigger -->|manual| ManualEssence["Manual GFK card"]
  PrivateEssence --> Cards["essence_cards / essences"]
  SharedEssence --> Cards
  ManualEssence --> Cards
  Cards --> RoomEvents["room_events notification"]
```

Die Prompt-Architektur ist bewusst modular. Details zu Modi, Overlays,
Versionierung, strukturiertem Shared Output und Prompt-Invariant-Tests stehen in
`docs/prompt-architecture.md`.

Memory ist opt-in und fail-open:

- `memory_consent` schaltet langfristige User-/Dyad-Memory-Nutzung frei.
- `memory_ab_group` erlaubt Treatment/Control per Feature Flag.
- Ladefehler blockieren keine Mediation.
- Memory-Writing ist serverseitig und durch Invariant-Tests abgesichert.

## 9. Auth, Billing und Betrieb

```mermaid
flowchart TB
  subgraph AuthFlow["Auth"]
    OAuth["Email / Google / Apple"]
    Callback["Deep link callback"]
    Session["Supabase session"]
    Reset["Password reset screen"]
  end

  subgraph BillingFlow["Billing"]
    Paywall["PaywallScreen"]
    PurchasesSDK["RevenueCat SDK"]
    Webhook["revenuecat-webhook"]
    Wallet["credit wallet RPCs"]
  end

  subgraph Ops["Operations"]
    SentryClient["Client Sentry"]
    SentryEdge["Edge Sentry HTTP sender"]
    PostHogClient["Client PostHog"]
    PostHogEdge["Edge PostHog events"]
    Runbooks["docs/operations/*"]
  end

  OAuth --> Callback
  Callback --> Session
  Callback --> Reset
  Paywall --> PurchasesSDK
  PurchasesSDK --> Webhook
  Webhook --> Wallet
  Wallet --> Paywall
  Session --> Paywall
  SentryClient --> Runbooks
  SentryEdge --> Runbooks
  PostHogClient --> Runbooks
  PostHogEdge --> Runbooks
```

Operative Leitplanken:

- Supabase Auth ist Source of Truth fuer Sessions und User IDs.
- Der Client fordert fuer Edge Calls ein aktuelles Access Token an.
- RevenueCat verwaltet Store-Produkte; Supabase haelt den nutzbaren
  Nachrichten-/Abo-Zugriff.
- Sentry faengt Client- und Edge-Fehler; PostHog trackt Produkt- und
  Memory-A/B-Signale.
- Safety-Alerting und E-Mail-Setup sind in `docs/operations/` dokumentiert.

## 10. CI und Release-Gates

```mermaid
flowchart LR
  Push["Push / Pull Request"] --> Format["Prettier / auto-format workflow"]
  Push --> CI["CI workflow"]
  CI --> I18n["i18n completeness"]
  CI --> Lint["ESLint"]
  CI --> DbSecurity["Supabase security preflight"]
  CI --> PgTap["Supabase pgTAP"]
  CI --> Typecheck["TypeScript typecheck"]
  CI --> EdgeCheck["Deno Edge typecheck"]
  CI --> Unit["Node unit tests"]
  CI --> PromptTests["Prompt + injection + barrier + safety tests"]
  CI --> Build["Expo build validation"]
  CI --> E2E{"E2E secrets available?"}
  E2E -->|yes| Maestro["Maestro E2E"]
  E2E -->|no| Skip["Skip with reason"]
```

Lokale Kernbefehle:

| Zweck               | Befehl                     |
| ------------------- | -------------------------- |
| App starten         | `npm run start`            |
| Lint                | `npm run lint`             |
| Format pruefen      | `npm run format:check`     |
| Typecheck           | `npm run typecheck`        |
| Edge Function Check | `npm run test:edge`        |
| Unit Tests          | `npm run test:unit`        |
| DB Security Check   | `npm run test:db:security` |
| Build Validation    | `npm run build:check`      |

## 11. Architekturentscheidungen

Die wichtigsten Entscheidungen sind explizit als ADRs abgelegt:

- `docs/decisions/ADR-001-async-as-default.md`
- `docs/decisions/ADR-002-essenz-sichtbarkeit-rls.md`
- `docs/decisions/ADR-003-deep-process-hold.md`
- `docs/decisions/ADR-004-shielded-async.md`
- `docs/decisions/ADR-005-kein-ml-klassifikator.md`
- `docs/decisions/ADR-006-anti-symmetrie.md`
- `docs/decisions/adr-shared-room-v2.md`

Wenn sich Datenmodell, Room Lifecycle, Safety Gates, Prompt-Orchestrierung oder
Sichtbarkeit aendern, muss diese Datei zusammen mit dem betroffenen ADR oder
Detaildokument aktualisiert werden.

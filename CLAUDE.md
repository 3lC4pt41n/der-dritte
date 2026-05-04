# Der Dritte — Agent Orientation

## Was ist das hier?

KI-Mediations-App auf Basis der Gewaltfreien Kommunikation (GFK/NVC). Zwei Menschen nutzen einen gemeinsamen digitalen Mediator ("Der Dritte"), um Konflikte zu bearbeiten. React Native/Expo-App mit Supabase-Backend und OpenAI-kompatiblem LLM. Monetarisiert über RevenueCat.

## Tech-Stack

| Layer          | Technologie                                              | Version                    |
| -------------- | -------------------------------------------------------- | -------------------------- |
| Frontend       | React Native + Expo                                      | RN 0.83.2, Expo SDK 55     |
| Navigation     | React Navigation                                         | 7.x                        |
| State          | React Hooks + Supabase Realtime                          | —                          |
| Backend        | Supabase (Auth, Postgres, RLS, Realtime, Edge Functions) | supabase-js 2.49           |
| Edge Functions | Deno (TypeScript)                                        | —                          |
| LLM            | OpenAI-kompatibel (konfigurierbar via Env)               | —                          |
| Payments       | RevenueCat                                               | react-native-purchases 9.x |
| i18n           | i18next + react-i18next                                  | 25.x                       |
| Analytics      | PostHog + Sentry                                         | —                          |
| Auth           | Email + Google SSO + Apple Sign-In                       | —                          |
| CI/CD          | GitHub Actions + EAS Build                               | 8 Workflows                |

## Ordnerstruktur

```
├── src/
│   ├── components/          # 18 UI-Komponenten (EssenceCard, SafetyBanner, ReadinessCard, ...)
│   ├── screens/             # 16 Screens (Auth, Home, PrivateRoom, SharedRoom, Paywall, ...)
│   ├── hooks/               # React Hooks (useChatRoom, usePurchases, useAppStateReconnect)
│   ├── lib/                 # Bibliotheken (supabase, sso, purchases, analytics, sentry)
│   │   └── db/              # DB-Helfer (essences.ts, messages.ts, rooms.ts)
│   ├── services/            # API-Clients (mediation.ts)
│   ├── navigation/          # AppNavigator mit Deep-Linking
│   ├── i18n/locales/        # 26 Sprach-JSON-Dateien
│   └── types/               # TypeScript-Definitionen
├── supabase/
│   ├── functions/
│   │   ├── llm-health/      # Public LLM provider health check (unauthenticated GET)
│   │   └── mediate/         # HAUPT-EDGE-FUNCTION (33 Dateien)
│   │       ├── index.ts     # Request-Router (mediate, translate, bootstrap, essence, contract)
│   │       ├── prompts/     # 7 Prompt-Builder (private, shared, essence, diagnostic, memory, referral, shared-exit)
│   │       ├── config/      # forbidden-patterns.ts (140+ Output-Guardrails)
│   │       ├── __tests__/   # Edge-Function-Tests (Deno)
│   │       ├── situation-gate.ts    # Konfliktklassifikation + Transition-Mode
│   │       ├── stage-routing.ts     # Prompt-Auswahl-Logik
│   │       ├── safety.ts           # 80+ Regex-Patterns (21 Sprachen) + LLM-Classifier
│   │       ├── mediation-flow.ts   # Einsprachig/Bilingual-Orchestrierung
│   │       ├── essence-generator.ts # GFK-Essenzkarten-Erstellung
│   │       └── [20 weitere Module]
│   └── migrations/          # 43 SQL-Migrations (Schema, RLS, Funktionen)
├── tests/
│   ├── unit/                # 15 Node.js-Unit-Tests
│   └── e2e/                 # Maestro-E2E-Flows (YAML)
├── scripts/                 # Build-/Audit-/Eval-Skripte
├── emails/                  # 21 lokalisierte E-Mail-Templates
├── docs/                    # Architektur, Audits, Legal, Operations, Prompt-Quality
└── .github/workflows/       # 8 CI/CD-Pipelines
```

## Architektur-Kern

**Drei-Stufen-Raummodell:**
`waiting` → `private_phase` → `ready_phase` → `both_ready` → `shared_active` → `paused` | `closed`

Person A chattet sofort privat mit Der Dritte. Person B wird eingeladen, bekommt eigenen privaten Thread. Erst wenn beide "bereit" signalisieren, öffnet sich der gemeinsame Raum.

**Routing-Pipeline:** Nachricht → `routing.ts` (Scope) → `situation-gate.ts` (Intensität, Konflikttyp, Transition-Mode) → `stage-routing.ts` (Prompt-Auswahl) → `mediation-flow.ts` (LLM-Aufruf)

**GFK-Essenzkarten:** Beobachtung, Gefühl, Bedürfnis, Gemeinsamkeit, Nächster Schritt — RLS-geschützt, pro Person sichtbar erst im Shared Room.

**Transition-Modes:** `LIVE_SHARED` (Echtzeit) | `ASYNC_SHARED` (zeitversetzt, bei höherer Intensität) | `SAFE_FRAME_REFERRAL` (Verweis an Profis)

## Konventionen

- **Sprache:** TypeScript strict. Deutsch für Docs, Englisch für Code und Variablennamen
- **Naming:** kebab-case Ordner, PascalCase Komponenten/Screens, camelCase Funktionen
- **Prompts:** Alle in `supabase/functions/mediate/prompts/`, NIEMALS inline
- **i18n:** Alle UI-Strings in `src/i18n/locales/`, NIEMALS hardcoded
- **RLS:** Jede neue Tabelle braucht RLS-Policies VOR dem Merge
- **Safety:** Neue Safety-Patterns in `safety.ts` UND `config/forbidden-patterns.ts` prüfen
- **Tests:** Jede Routing-Änderung braucht Unit-Test in `tests/unit/`
- **Formatting:** Prettier + ESLint, Pre-Commit-Hooks aktiv

## Aktiver Sprint (Stand: 2026-05-04)

- R6 Session Memory (A/B-Test via PostHog Feature Flags) — implementiert
- Prompt Registry (dynamische Prompt-Verwaltung via DB) — implementiert
- Process Contracts (Mediationsvertrag-Bestätigung) — implementiert
- Mediator Turn Lock (Concurrency-Kontrolle) — implementiert
- **Co-Founder Adaption (Patches Schnitt B) — implementiert** (2026-05-03/04):
  - Neuer `cofounder` RelationshipType mit eigenem Preset
  - Shared Strategy Overlay (Strategic-Frameworks-Spec-basiert)
  - Founder-Boundary-Patterns + Safe-Frame-Referral
  - Process-Contract "Kein Vertrag" für cofounder
  - Verbleibend: Patch 3 Owner-Anweisungs-Härtung (separate WO 2026-05-04)

## Don't-Touch-Liste

| Datei/Modul                                    | Grund                                                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `supabase/functions/mediate/prompts/shared.ts` | `buildSharedBridgePrompt()` und `buildDeescalateRewritePrompt()` sind auditiert und stabil. Änderungen nur mit Prompt-Review. |
| `supabase/functions/mediate/safety.ts`         | 80+ Safety-Patterns in 21 Sprachen. Änderungen nur mit Safety-Audit.                                                          |
| `supabase/migrations/`                         | Bestehende Migrations NIEMALS ändern. Nur neue hinzufügen.                                                                    |
| RLS-Policies                                   | Nur mit explizitem Security-Review ändern.                                                                                    |
| `config/forbidden-patterns.ts`                 | Output-Guardrails. Nur erweitern, nie einschränken ohne Review.                                                               |
| Google SSO URL-Scheme                          | Wird via Build-Pipeline injiziert, NICHT in `app.json` committen.                                                             |

## Bekannte Schulden

- **Root-Cleanup:** 17 Audit-/Analyse-Markdowns im Root-Verzeichnis (sollten nach `docs/audits/` verschoben werden)
- **Barrel-Exports:** Keine `index.ts` in `src/lib/`, `src/hooks/`, `src/components/`
- **Coverage:** Keine automatische Test-Coverage-Messung
- **Simulations-Suite:** Persona-basierte Mediations-Szenarien existieren als Konzept, aber nicht als ausführbare Tests
- **24-Sprachen-Co-Founder-Native-Review pending:** `relationshipPicker.cofounder` ist in DE+EN translated, in den anderen 24 Locales mit EN-Fallback. Native-Review pro Sprache vor Phase-4-Public-Launch nötig (analog 4-Sprachen-Lücke-Track 2026-04-26). Tim-Folge-Task in TODO.md.
- **Patch 3 Owner-Anweisung schwach:** LLM-Smoke-Test T1 (Cofounder C4 Pivot) zeigte vor der Härtung inkonsistente Owner+Zeitraum+Review-Ausgaben. Härtung in Work-Order `2026-05-04_cofounder-overlay-haertung.md`.
- **Tier-2-Tracks (partner/family/friends/work)** sind weiterhin als auditiert/stabil markiert ("Don't-Touch"). Co-Founder ist Tier-1 mit aktiver Iteration. Marketing-Strategie: Single-Persona Co-Founder (siehe TODO.md Decisions Log 2026-05-03).

## Weiterführend

- [`docs/routing.md`](docs/routing.md) — Kompletter Routing-Graph mit Mermaid-Diagramm
- [`docs/prompt-map.md`](docs/prompt-map.md) — Prompt-Auswahl-Logik und Guardrails
- [`docs/domain/mediation-primer.md`](docs/domain/mediation-primer.md) — GFK- und Mediations-Fachwissen
- [`docs/decisions/`](docs/decisions/) — Architektur-Entscheidungen (ADRs)
- [`docs/safety.md`](docs/safety.md) — Sicherheits- und Ethik-Constraints
- [`docs/state-model.md`](docs/state-model.md) — Zustandsdiagramme und Datenfluss
- [`docs/vision.md`](docs/vision.md) — Produktvision und Roadmap
- [`docs/prompt-architecture.md`](docs/prompt-architecture.md) — Prompt-System-Architektur (detailliert)
- [`docs/operations/`](docs/operations/) — Runbooks (Safety-Alerting, E-Mail-Setup)
- [`PROMPT_CHANGELOG.md`](PROMPT_CHANGELOG.md) — Prompt-Versionshistorie

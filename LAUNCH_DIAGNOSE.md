# Launch-Diagnose — Stand 2026-04-26

**Phase**: Phase 1 — Diagnose (in Arbeit)
**Methodik**: Repo-First. Jede Aussage mit Code-Evidenz oder explizit als TBD/Frage markiert.
**Lead**: Cowork (führt) + Tim (verifiziert, liefert Domänenwissen)

> Dieses Dokument ist work-in-progress. Befüllt werden 1.1 / 1.2 / 1.3 in dieser Reihenfolge. Erst wenn alle Befunde stehen, werden Top-5-Blocker und Top-5-Risiken priorisiert.

---

## 1.1 Tech-Stack

### Frontend (React Native / Expo)

| Punkt                    | Befund                                                                                                                                                                  | Quelle                                  | Status                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------- |
| Expo SDK                 | **55** (`expo: ~55.0.6`)                                                                                                                                                | `package.json`                          | ✅ aktuell                                                                      |
| React Native             | **0.83.2**                                                                                                                                                              | `package.json`                          | ✅                                                                              |
| React                    | **19.2.0**                                                                                                                                                              | `package.json`                          | 🟡 sehr neu, Library-Kompatibilität prüfen                                      |
| EAS Build                | **eingerichtet**, 3 Profile (development, preview, production)                                                                                                          | `eas.json`                              | ✅                                                                              |
| App Version              | **0.4.0** (`app.json` + `package.json`; EAS builds bestätigen `appVersion`/`runtimeVersion` 0.4.0)                                                                      | `app.json`, `package.json`, EAS         | ✅ Drift behoben                                                                |
| iOS Build Number         | **16** remote über EAS (`appVersionSource: remote`)                                                                                                                     | EAS                                     | ✅ lokale `ios.buildNumber` entfernt, weil ignoriert                            |
| Android versionCode      | **21** remote über EAS (`appVersionSource: remote`)                                                                                                                     | EAS                                     | ✅ lokale `android.versionCode` entfernt, weil ignoriert                        |
| Bundle ID iOS            | `com.derdritte.app`                                                                                                                                                     | `app.json`                              | ✅                                                                              |
| Bundle ID Android        | `com.derdritte.app`                                                                                                                                                     | `app.json`                              | ✅                                                                              |
| Universal Links / Domain | **derdritte.app** (iOS associatedDomains + Android intent filter `/auth/callback`)                                                                                      | `app.json`                              | ✅ Domain existiert (Status der Site selbst: TBD)                               |
| App Store Connect        | ascAppId **6760568568** vorhanden, Apple Team ID `2B8N88X5M8`                                                                                                           | `eas.json`                              | ✅ ASC-Eintrag existiert bereits                                                |
| Google Play Console      | track `internal`, releaseStatus `draft`, ServiceAccount-Pfad gesetzt                                                                                                    | `eas.json`                              | ✅ GPC-Eintrag existiert bereits                                                |
| Crash-Reporting          | **Sentry** integriert (`@sentry/react-native ~7.11.0`), Production-DSN als Fallback hardcoded, Org `digitaler-gaertner`, Project `der-dritte`, Source Maps Upload aktiv | `src/lib/sentry.ts`, `app.json` plugins | ✅                                                                              |
| Analytics                | **PostHog** (`posthog-react-native ^4.37.6`), EU-Region (`https://eu.i.posthog.com`), env-gesteuert                                                                     | `src/lib/analytics.ts`                  | ✅                                                                              |
| OTA Updates              | **EAS Update** eingerichtet (`expo-updates ~55.0.13`), Update-URL existiert                                                                                             | `app.json`                              | ✅                                                                              |
| EAS Project ID           | `312fa8ba-abed-4a40-8783-1ab8bfcfaf55`                                                                                                                                  | `app.json`                              | —                                                                               |
| Auth-Provider Frontend   | Google SSO + Apple Sign-In + Email (i18next + 26 Sprachen)                                                                                                              | `src/lib/`, `app.json` plugins          | ✅                                                                              |
| Tablet-Support           | iOS `supportsTablet: false`                                                                                                                                             | `app.json`                              | ⚠️ Bewusste Entscheidung? Apple bevorzugt iPad-Support — Reviewer-Risiko klären |
| Komponenten              | **18** (`src/components/`)                                                                                                                                              | `ls`                                    | ✅ CLAUDE.md auf 18 angeglichen                                                 |
| Screens                  | **16**                                                                                                                                                                  | `src/screens/`                          | — passt zu CLAUDE.md                                                            |
| Hooks                    | `useChatRoom`, `usePurchases`, `useAppStateReconnect` + `chatRoom/`-Subordner                                                                                           | `src/hooks/`                            | ✅                                                                              |
| i18n Sprachen            | **26** Locale-Files (Status quo — CLAUDE.md auf 26 angeglichen)                                                                                                         | `src/i18n/locales/`                     | ✅ Anzahl bestätigt — Frage **alle 26 produktionsreif?** bleibt offen           |

**Offene Frontend-Fragen für Tim**:

1. iPad-Support: bewusst weggelassen? Wenn ja, Begründung im App-Store-Review parat?
2. 26 Sprachen sind Status quo — sind alle 26 wirklich review-fertig (Übersetzungs-QA, Pluralization, Datums-Formate)? Wenn nein: welche launchen wir, welche werden für Phase 1-Launch versteckt?
   ⚠️ **Coverage-Lücke**: Safety-Patterns nur für 21 Sprachen, E-Mail-Templates nur für 22 Sprachen (es fehlen `bg`, `el`, `ro`, `sq` in `emails/`). Vor Launch entweder Lücke schließen oder diese Sprachen aus dem App-Launch ausschließen.
3. Universal Link `derdritte.app` — Domain registriert? Apple-App-Site-Association File erreichbar? Privacy/ToS auf der Domain?
4. Wann zuletzt iOS Build via EAS erfolgreich? Letztes TestFlight?
5. Wann zuletzt Android Build erfolgreich? Internal Testing aktiv?

---

### Backend (Supabase)

| Punkt                 | Befund                                                                                                                                        | Quelle                                   | Status                                                                                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| supabase-js           | **^2.49.0**                                                                                                                                   | `package.json`                           | ✅                                                                                                                                                                                    |
| Migrations Anzahl     | **42**                                                                                                                                        | `supabase/migrations/`                   | —                                                                                                                                                                                     |
| Älteste Migration     | `001_initial_schema.sql`                                                                                                                      | —                                        | —                                                                                                                                                                                     |
| Neueste Migration     | `20260329100000_shared_room_v2.sql` (29.03.2026)                                                                                              | —                                        | 🟡 **CLAUDE.md sagt Sprint-Stand 25.03. — letzte Migration ist 29.03., letzter Code-Commit "Reorganize" heute. Sprint-Status in CLAUDE.md ist veraltet. Klären: was ist Live-Stand?** |
| RLS-Policies          | TBD — separater Audit. Migration `mediation_audit_log` und `shared_room_v2` existieren, RLS-Coverage muss explizit gegenchecks gemacht werden | —                                        | ❓                                                                                                                                                                                    |
| Edge Functions        | **7**: `mediate`, `delete-account`, `extract-memory`, `llm-health`, `revenuecat-webhook`, `send-auth-email`, `_shared`                        | `supabase/functions/`                    | ✅                                                                                                                                                                                    |
| `delete-account`      | Edge Function existiert                                                                                                                       | `supabase/functions/delete-account/`     | ✅ DSGVO-Recht-auf-Vergessen vermutlich abgedeckt — Implementierung verifizieren                                                                                                      |
| `revenuecat-webhook`  | Edge Function existiert                                                                                                                       | `supabase/functions/revenuecat-webhook/` | ✅ Server-Side Receipt Validation grundsätzlich vorhanden — Implementierung verifizieren                                                                                              |
| `llm-health`          | Edge Function existiert, unauthenticated GET-Health-Check mit Latenz/Error-Klassifikation                                                     | `supabase/functions/llm-health/`         | ✅ Implementiert; Cron/Monitoring-Aufrufer bleibt Folge-Schritt                                                                                                                       |
| Hauptlogik `mediate/` | Erwähnt in CLAUDE.md: 33 Dateien, Routing, Stage-Routing, Safety, Mediation-Flow, Essence-Generator, Situation-Gate                           | —                                        | ✅ Reife Implementierung vorhanden                                                                                                                                                    |
| DB-Migrations sauber  | TBD — 42 Migrations, gemischte Naming-Konvention (`001_*` vs `20260...`), Drift-Check ausstehend                                              | —                                        | ❓                                                                                                                                                                                    |

**Offene Backend-Fragen für Tim**:

1. Wann zuletzt `supabase db push` auf Production erfolgreich?
2. Letzte Production-Edge-Function-Deployment-Datum?
3. RLS-Coverage: gibt es eine aktuelle Liste, welche Tabellen RLS haben?
4. `delete-account`: vollständiger Cascade (User + alle Räume + alle Essences + alle Messages)?
5. Production-Auth-Domain: Custom Email-Sender konfiguriert oder Supabase-Default? (Email-Deliverability ist Launch-Risiko)
6. Wie viele aktive User aktuell (Beta/Test)? Welche Edge-Function-Auslastung?

---

### LLM-Integration

#### Provider & Modell

| Punkt                       | Befund                                                                                                      | Quelle                                               | Status                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------- |
| Hauptmodell-Endpoint        | **OpenAI Responses API** (`https://api.openai.com/v1/responses`) — moderner Endpoint, kein Chat-Completions | `llm.ts`                                             | ✅                                  |
| Default-Modell              | `gpt-5.4` (mit Normalize-Logik für Snapshot-Aliase wie `gpt-5.4-XYZ`)                                       | `llm.ts` `DEFAULT_OPENAI_MODEL`                      | ✅                                  |
| Safety-Classifier-Modell    | `gpt-4.1-mini` (separat, schnell + günstig für Binary-Klassifikation Crisis vs. Frustration)                | `safety-classifier.ts` `CLASSIFIER_MODEL`            | ✅                                  |
| ENV-Konfiguration           | `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_REASONING_EFFORT`                                           | `llm.ts` Z. 199-202                                  | ✅ Konfigurierbar                   |
| Reasoning Effort            | `'none'`/`'low'`/`'medium'`/`'high'`/`'xhigh'`, Default `medium`                                            | `llm.ts`                                             | ✅                                  |
| Timeout                     | 30s                                                                                                         | `llm.ts` `LLM_TIMEOUT_MS`                            | ✅                                  |
| Retries                     | Max 2                                                                                                       | `llm.ts` `LLM_MAX_RETRIES`                           | ✅                                  |
| Safety-Classifier-Timeout   | 5s                                                                                                          | `safety-classifier.ts` `CLASSIFIER_TIMEOUT_MS`       | ✅                                  |
| Token-Budget-Monitor        | Warn bei System-Prompt > 3500 Tokens (~12k Zeichen)                                                         | `llm.ts` `SYSTEM_PROMPT_TOKEN_WARN_THRESHOLD`        | ✅ Drift-Detection für Prompt-Bloat |
| Crisis-Confidence-Threshold | 0.7 (LLM-Classifier triggert hotline_referral nur über Schwelle — bewusste False-Positive-Vermeidung)       | `safety-classifier.ts` `CRISIS_CONFIDENCE_THRESHOLD` | ✅ Begründet im Code-Kommentar      |

#### Mediation OS v2 — Modul-Status

| Komponente                                 | Status | Evidenz                                                                                                                                                                                                                     | Notiz                                                                                                                                                                            |
| ------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routing-Matrix                             | ✅     | `routing.ts` `selectMediationMode`                                                                                                                                                                                          | 6 Modi: PRIVATE_INTAKE, PRIVATE_PREPARE_SHARED, DIAGNOSTIC_OUTCOME, PRIVATE_CLARIFY, SHARED_BRIDGE, DEESCALATE_REWRITE                                                           |
| Stage-Routing (Prompt-Auswahl)             | ✅     | `stage-routing.ts` mit `buildSingleLanguagePrompt` / `buildBilingualPrompts`                                                                                                                                                | —                                                                                                                                                                                |
| Situation-Gate (Intensity + Conflict-Type) | ✅     | `situation-gate.ts` (1100+ LOC mit 3 Transition-Modes)                                                                                                                                                                      | hat eigenen Unit-Test (`situation-gate.test.ts`)                                                                                                                                 |
| Transition-Modes                           | ✅     | `LIVE_SHARED` / `ASYNC_SHARED` / `SAFE_FRAME_REFERRAL`                                                                                                                                                                      | Priorität: SAFE_FRAME (3) > ASYNC (2) > LIVE (1)                                                                                                                                 |
| Async-Default & Shielded Async             | ✅     | `situation-gate.ts` Z. 589-591: `shielded_async` mit `treatMediumAsHigh`-Eskalation                                                                                                                                         | bei höherer Intensität wird Live-Sharing automatisch zu Async                                                                                                                    |
| Anti-Symmetry-Rules                        | ✅     | `prompt-registry.ts` `asymmetry_rule` Block, `memory-writer.ts` mit `asymmetry_detected`-Flag, `mediation-flow.ts` mit `asymmetry_flag: 'none'/'suspected'/'confirmed'`, `intensityAssessment?.asymmetry_detected` als Gate | Trifft Power-Imbalance-Pattern (e.g. `power_asymmetry` als Conflict-Type), passt Memory-Persistierung an                                                                         |
| Mediator-Turn-Lock (Concurrency)           | ✅     | `mediator-turn-lock.ts` `claimMediatorTurn` → DB-Insert auf `mediator_turns` mit unique_violation (PG 23505)                                                                                                                | Zwei simultane Requests: erster gewinnt, zweiter gibt 202 zurück. Hat eigenen Test (`mediator-turn-lock.test.ts`).                                                               |
| Prompt-Registry (DB-driven)                | ✅     | `prompt-registry.ts` mit Code-Fallback bei DB-Fehler oder fehlendem `is_active`-Eintrag                                                                                                                                     | Block-Keys: `asymmetry_rule`, `frame_endpoints`, `essence_introduction`, `phase_transparency`, `tempo_sensing`, `systemic_seeing`. In-Memory-Cache pro Edge-Function-Invocation. |
| Process-Contracts                          | ✅     | `process-contract.ts` `isContractFullyConfirmed` / `ensureProcessContractExists`                                                                                                                                            | Migration `process_contracts` aktiv                                                                                                                                              |
| Session-Memory (R6, A/B)                   | ✅     | `memory-loader.ts` + `memory-writer.ts`, A/B via PostHog Feature Flag (`memoryAbGroup`)                                                                                                                                     | Edge Function `extract-memory` separat                                                                                                                                           |
| Shared-Barrier + Barrier-Ack               | ✅     | `shared-barrier.ts` + `barrier-ack.ts`                                                                                                                                                                                      | Per-message Gate (Shared Room v2, Migration 2026-03-29)                                                                                                                          |
| Shared-Exit-Gate                           | ✅     | `shared-exit-gate.ts` `evaluateSharedExit`                                                                                                                                                                                  | Exit-Reasons: `stagnation` / `escalation_loop` / `referral_needed`                                                                                                               |
| Message-Gate                               | ✅     | `message-gate.ts`                                                                                                                                                                                                           | Pre-LLM-Gating                                                                                                                                                                   |
| Billing-Gate                               | ✅     | `billing.ts` `ensureMediationCredit`                                                                                                                                                                                        | Hooks vor LLM-Call, Verbindung zu Wallet-System                                                                                                                                  |
| Forbidden-Output-Patterns                  | ✅     | `llm.ts` `FORBIDDEN_OUTPUT` + `forbiddenOutputRetryNotice` + `extractRewrites`                                                                                                                                              | Retry-Mechanismus bei verbotenem Output                                                                                                                                          |

#### Safety-Architektur (Two-Stage Gate, v3)

| Stufe                                     | Trigger                                                      | Latenz      | Aktion                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------- |
| Stage 1: Unambiguous Regex                | explizite Krisen-Vokabeln (z.B. "Selbstmord", "kill myself") | <1ms        | sofort `hotline_referral`                                                                     |
| Stage 2: Ambiguous Regex + LLM-Classifier | mehrdeutige Phrasen (z.B. "ich will nicht mehr")             | ~500-2000ms | LLM klassifiziert (`gpt-4.1-mini`), threshold 0.7 → `hotline_referral` oder pass-through      |
| Distress-Pause                            | min. 3 User-Messages, dann distress-Pattern                  | —           | sanftes Pausieren, kein Hotline-Referral                                                      |
| High-Risk-Referral                        | strukturelle Gewalt-/Abuse-Pattern                           | —           | `human_referral` (Profis)                                                                     |
| Session-Termination (R2)                  | Akkumulation Safety-Incidents im Zeitfenster                 | —           | aktive Beendung der Session                                                                   |
| Fail-Safe (DR S1)                         | LLM-Classifier-Timeout / Fehler / Parse-Fail                 | —           | returns `crisis: true, fail_safe: true` → `distress_pause` (NICHT hotline, weil Confidence 0) |

> ⚠️ **Risk-Acceptance**: bg/el/ro/sq Patterns sind DRAFT (Codex-übersetzt, ohne Native-Review). Tests aktiv in CI (zirkulär). Native-Review bleibt Phase-4-Blocker. Siehe TODO.md Decisions Log 2026-04-26.

#### Tests

| Test                       | Pfad                                         | Coverage                             |
| -------------------------- | -------------------------------------------- | ------------------------------------ |
| `barrier-regression`       | `__tests__/barrier-regression.test.ts`       | Shared-Barrier Regression            |
| `contract-flow`            | `__tests__/contract-flow.test.ts`            | Process-Contract End-to-End          |
| `injection-hardening`      | `__tests__/injection-hardening.test.ts`      | Prompt-Injection-Schutz              |
| `llm-budget-retry`         | `__tests__/llm-budget-retry.test.ts`         | Token-Budget + Retry-Logik           |
| `mediator-turn-lock`       | `__tests__/mediator-turn-lock.test.ts`       | Concurrency-Idempotenz               |
| `memory-writer-invariants` | `__tests__/memory-writer-invariants.test.ts` | Memory-Persistenz-Invarianten        |
| `middleware-rate-limit`    | `__tests__/middleware-rate-limit.test.ts`    | Rate-Limiting auf Request-Ebene      |
| `prompt-invariants`        | `__tests__/prompt-invariants.test.ts`        | Prompt-Struktur-Invarianten          |
| `safety-failsafe`          | `__tests__/safety-failsafe.test.ts`          | Fail-Safe-Verhalten Stage 2          |
| `safety-bg-el-ro-sq`       | `__tests__/safety-bg-el-ro-sq.test.ts`       | 4 neue Sprachen — ⚠️ DRAFT, zirkulär |
| `situation-gate`           | `situation-gate.test.ts` (Unit)              | Intensity + Transition-Mode-Logik    |
| `threadAccess`             | `threadAccess.test.ts` (Unit)                | Thread-Access-Control                |

#### Deployment

- **Workflow**: `.github/workflows/supabase-deploy.yml` — Trigger: Push auf `main` mit Pfad `supabase/**`, plus `workflow_dispatch`
- **Tooling**: Supabase CLI v2.75.0, gepinnt
- **Secrets**: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_DB_PASSWORD` — alle 3 müssen in GitHub Actions konfiguriert sein
- **Workflow-Reihenfolge**: DB-Migrations push → Edge-Functions deploy
- **Staging-Variante**: `supabase-deploy-staging.yml` existiert (separater Pfad)

#### Antworten auf LLM/Backend-Fragen (Stand 2026-04-26)

1. **Production-Modell**: ✅ `gpt-5.4` läuft live (Tim-Bestätigung). Fallback-Modell: nicht definiert.
2. **LLM-Cost-Cap (User-Seite)**: ✅ 15 Freinachrichten pro User, danach Paket-Pflicht (`billing.ts` `ensureMediationCredit` gated jeden Mediate-Call). Effektiv ein Per-User-Cap, weil Wallet vor LLM-Call gecheckt wird.
   ⚠️ **Noch offen (Provider-Seite)**: gibt es ein **OpenAI-Account-Hard-Cap** (Project-Budget in der OpenAI Console)? Bei Reasoning-Effort `medium` und langen Sessions können Tokens explodieren — ohne Provider-Cap kann ein Bug-Loop oder Missbrauch teuer werden.
3. **`llm-health` Edge Function**: ✅ implementiert 2026-04-26 (Codex, Commit `cd9c696`). GET `/llm-health`, optional `include_model=true`, Timeout/Auth/Rate-Limit/5xx/Network-Klassifikation, Sentry-Capture auf Fehler. **Offen**: Tim entscheidet Monitoring-Aufrufer/Cron (Sentry Cron, Pingdom, UptimeRobot oder GitHub Actions).
4. **OpenAI-Lock-In**: 🟡 Tim akzeptiert Single-Provider für Launch, will Claude/Anthropic als zweiten Provider in Phase 5 ergänzen. → `Decisions Log` Eintrag.
5. **`LLM_REASONING_EFFORT` pro Mode**: 🟡 Aktuell global `medium`. Tim akzeptiert "pro Mode tunen" als sinnvoll — aber Phase 5, nicht Launch-Blocker.
6. **Token-Budget-Warn 3500**: ❓ Noch nie in Live-Logs gesehen, **aber auch nicht mit Beta-Usern getestet**. → Phase-3-Beta-Setup-Punkt: Token-Warn-Counter explizit ins Beta-Reporting aufnehmen.
7. **Rate-Limiting**: ✅ aus Code geklärt — **20 Mediationen / 60s pro User-ID** (`MAX_MEDIATIONS_PER_MINUTE = 20`, `essence-generator.ts:320`). Per Postgres-RPC `check_rate_limit` (Migration 010 + 011 Hardening). Fail-closed (Bei RPC-Error → Request blockt). NUR `action === 'mediate'` ist gate-gesichert, Control-Actions wie `bootstrap_*` / `confirm_contract` sind unlimitiert (bewusste Entscheidung im Code-Kommentar).
8. **Edge-Function-Mediation-Turn-Logs**: ✅ aggregiert seit 2026-04-26 (Codex, Commit `d4d4cbc`). `logMediationTurn` schreibt weiterhin Supabase-Console-Backup und sendet zusätzlich PostHog-Event `mediation_turn` mit allen `MediationTurnLog`-Properties plus `source: edge_mediate`; `user.id` ist `distinctId`, Fallback `room_id`/`edge-anonymous`. **Offen**: Tim baut PostHog-Dashboard/Insights.

#### Neue Befunde aus dieser Inspektion → in Top-5-Blocker prüfen

- **OpenAI-Provider-Cost-Cap unbekannt** — Tim verifiziert in der OpenAI Console (5 Min). Falls nicht gesetzt: Hard-Cap setzen (z.B. $X/Tag) — operativer Schutz

---

### Payments (RevenueCat)

#### SKUs & Pricing-Modell

| Produkt             | Typ       | Tokens             | Mapping                                                              |
| ------------------- | --------- | ------------------ | -------------------------------------------------------------------- |
| `messages_starter`  | One-time  | 30 Messages        | `com.derdritte.messages.starter` (iOS), `messages_starter` (Android) |
| `messages_standard` | One-time  | 150 Messages       | `com.derdritte.messages.standard` / `messages_standard`              |
| `messages_intensiv` | One-time  | 500 Messages       | `com.derdritte.messages.intensiv` / `messages_intensiv`              |
| `sub_basis`         | Monatsabo | 150 Messages/Monat | `com.derdritte.sub.basis` / `sub_basis_monthly`                      |
| `sub_premium`       | Monatsabo | Unlimited          | `com.derdritte.sub.premium` / `sub_premium_monthly`                  |

Plus 15 Freinachrichten pro neuem User (Tim-Bestätigung).

Beide Plattformen (iOS + Android) haben unterschiedliche Product-IDs; `resolveCanonicalProductId` (Frontend) und `resolveProductId` (Webhook) normalisieren auf canonical RC IDs. Sauber implementiert.

#### Architektur

| Punkt                     | Befund                                                                                                                                                                                         | Quelle                                                                                                               | Status                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| RevenueCat SDK            | `react-native-purchases ^9.12.0`                                                                                                                                                               | `package.json`                                                                                                       | ✅                                          |
| Plattform-Splitting       | iOS-Key, Android-Key, Fallback auf gemeinsamen Key — Web-Pfad: kein RevenueCat, nur Supabase-Wallet                                                                                            | `purchases.ts` Z.50-54                                                                                               | ✅                                          |
| Entitlements              | `mediation_access` (basic) + `unlimited` (premium)                                                                                                                                             | `purchases.ts` Z.56-57                                                                                               | ✅                                          |
| Server-Side Token-Minting | ✅ Tokens werden NICHT clientseitig vergeben; nach `purchasePackage` warten Frontend-Pfade auf Webhook-Trigger. `addTokens` wurde explizit aus `purchases.ts` entfernt (Code-Kommentar Z.389). | `purchases.ts` Z.299, `revenuecat-webhook/index.ts`                                                                  | ✅ Sicher gegen Client-Side-Manipulation    |
| Webhook Edge Function     | 415 LOC, verarbeitet 6 Event-Types (`INITIAL_PURCHASE`, `NON_RENEWING_PURCHASE`, `RENEWAL`, `PRODUCT_CHANGE`, `CANCELLATION`, `EXPIRATION`, `BILLING_ISSUE`)                                   | `revenuecat-webhook/index.ts`                                                                                        | ✅                                          |
| Webhook-Auth              | Bearer-Token via `REVENUECAT_WEBHOOK_SECRET` ENV. **⚠️ Kritisch**: `if (secret) { ... }` — wenn ENV nicht gesetzt ist, wird Auth komplett übersprungen. Production-Pflicht: Secret gesetzt.    | `revenuecat-webhook/index.ts` Z.337-341                                                                              | 🟡 Production-Risiko                        |
| Refund-Event              | **NICHT explizit gehandhabt** (kein `case 'REFUND'`). Default-Case loggt nur.                                                                                                                  | `revenuecat-webhook/index.ts` Z.374-407                                                                              | ❌ Lücke: Refunds → Tokens bleiben dem User |
| Sandbox-Filter            | `event.environment` wird gelesen und in token_transactions geloggt, aber **nicht zum Filtern verwendet**. Sandbox-Events → reale Token-Mints möglich.                                          | `revenuecat-webhook/index.ts` Z.249, 297                                                                             | ❌ Pre-Production-Risiko                    |
| Dual-Wallet               | `subscription_balance` + `purchased_balance`, optional `has_unlimited_access`-Flag. Verbrauchs-Reihenfolge: Sub zuerst, dann Purchased (sinnvoll, Subs verfallen monatlich).                   | `wallet.ts`, Migration `20260320130000_dual_wallet_message_credits.sql`                                              | ✅                                          |
| RPC-Permissions hardened  | `add_tokens_internal` und `consume_message_credit` REVOKEd von public/anon/authenticated, GRANTed nur an `service_role`                                                                        | Migration `20260314223000_harden_token_rpc_permissions.sql` + `20260320130000_dual_wallet_message_credits.sql` Z.198 | ✅ Saubere Defense-in-Depth                 |
| Restore-Purchases         | `restorePurchases()` exportiert in `purchases.ts` Z.463                                                                                                                                        | `purchases.ts`                                                                                                       | ✅ Apple-Review-Pflicht erfüllt             |
| Web-Fallback              | Web-Plattform: keine RevenueCat-Subs, nur Supabase-Token-Wallet (= Web-User können nichts kaufen)                                                                                              | `purchases.ts` Z.46, Z.418-426                                                                                       | ✅ Bewusste Entscheidung                    |
| Sentry-Tracking           | Alle RevenueCat-Errors → `Sentry.captureException` mit `tags: { module: 'purchases' }`                                                                                                         | `purchases.ts` durchgehend                                                                                           | ✅                                          |
| `userCancelled`-Erkennung | Sauber: User-Cancel wirft kein Sentry-Event                                                                                                                                                    | `purchases.ts` Z.304-312                                                                                             | ✅                                          |
| Configuration-Errors      | "Offerings empty"-Errors werden als Sentry-Warning gepingt, nicht als Exception                                                                                                                | `purchases.ts` Z.273-285                                                                                             | ✅ Reife Fehler-Differenzierung             |

#### Risiken / Pre-Beta-Tasks

1. **`REVENUECAT_WEBHOOK_SECRET` ENV Production-Verifikation**: Wenn ENV fehlt, mintet der Webhook ohne Auth-Check Tokens — jeder Internet-User könnte einen Fake-Webhook-Call schicken und sich Tokens vergeben. **Pflicht**: in Supabase Production Secrets setzen + verifizieren (1 Min Tim).
2. **REFUND-Handling fehlt**: Bei Apple-/Google-Refunds bleiben dem User die Tokens. Bei Beta-Skala vernachlässigbar; bei Launch ein Vector für Missbrauch (kaufen → Refund → Refund-loop). Codex-Aufgabe Pre-Launch: `case 'REFUND': await handleRefund(event)` mit `add_tokens_internal(user, -amount, 'refund', metadata)`.
3. **Sandbox-Events nicht gefiltert**: Bei TestFlight/Sandbox läuft `event.environment === 'SANDBOX'` durch. Codex-Aufgabe: `if (event.environment === 'SANDBOX' && Deno.env.get('ALLOW_SANDBOX') !== 'true') return 200`. Pre-Launch.
4. **DSGVO-Cascade beim `delete-account`**: muss verifiziert werden, dass Tokens UND Subscriptions UND Purchase-History sauber kaskadiert gelöscht werden. Phase 1.2 Compliance.

#### Offene Payments-Fragen für Tim

1. App Store Connect: Sind alle 5 Produkte für Production-Review eingereicht? Status pro SKU? (Reicht 1 Submission, alle 5 müssen Apple-approved sein)
2. Google Play Console: 5 Produkte als IAP angelegt? Test-Lizenz-Setup?
3. Steuern (USt-Ausweis): Wer kassiert? Apple/Google sind Merchant-of-Record (sie zahlen USt automatisch ab) — passt das Pricing zu deinem geplanten DACH-/EU-Markt?
4. Pricing-Hypothese: Was kosten die 5 SKUs in € / $ / Lokal-Preis-Tier? Trial-Conversion-Annahme?
5. RevenueCat-Dashboard: hat es Live-Daten (auch nur Test)? Connector zu PostHog/Sentry konfiguriert?
6. Trial-Mechanik: Sind die 15 Freinachrichten als RevenueCat-Trial konfiguriert oder rein über Supabase-Wallet (`addTokens(15)` bei User-Signup)?
7. Webhook-Event-History: Live-Test schon mal durchgespielt (Sandbox-Purchase → Webhook hits → Tokens minted)?

---

### Analytics (PostHog) — TBD (Phase 1.1 Folge-Schritt)

> PostHog-Client initialisiert (`src/lib/analytics.ts`). EU-Region. Event-Inventar muss aus Codebase extrahiert werden. Funnel-Definition (Activation, Retention, Conversion) klären.

---

### Feature-Status-Matrix — TBD (Phase 1.1 Folge-Schritt)

| Feature                                 | Status | Evidenz                                                                                                                                                                | Notiz                                                                                      |
| --------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Two-Room Architektur (Private + Shared) | ✅     | `PrivateRoomScreen.tsx`, `SharedRoomScreen.tsx`, `RoomOverviewScreen.tsx`, `shared_room_v2`-Migration                                                                  | letzter Commit "Shared Room v2 — per-message gate, real sync/async, i18n"                  |
| Essence/NVC Card System                 | ✅     | `EssenceCard.tsx`, `EssencePanel.tsx`, `EssenceEditor.tsx`, `GfkEssenceCard.tsx`, `EssenceTimelineScreen.tsx`                                                          | —                                                                                          |
| Async-Default & Shielded Async          | ✅     | `situation-gate.ts` Z.589-591 (`shielded_async`, `treatMediumAsHigh`), Frontend `AsyncMessageWrapper.tsx`, `TransferPreview.tsx`                                       | Backend-Logik klar implementiert; UX-Live-Test ausstehend                                  |
| Anti-Symmetry Rules                     | ✅     | `prompt-registry.ts` Block `asymmetry_rule`, `memory-writer.ts` `asymmetry_detected`-Persistenz, `mediation-flow.ts` `asymmetry_flag`, Conflict-Type `power_asymmetry` | Eingebettet in Memory + Prompt-Layer                                                       |
| Safety Exit Gates / Session Termination | ✅     | `safety-handler.ts` v3 Two-Stage (Unambiguous Regex → Stage 1, Ambiguous + LLM-Classifier → Stage 2), `safety-classifier.ts` Fail-Safe DR S1, R2 Session-Termination   | Tests `safety-failsafe.test.ts` aktiv. ⚠️ bg/el/ro/sq Coverage DRAFT (siehe Decisions Log) |
| Relationship Picker                     | ✅     | `RelationshipTypePicker.tsx`                                                                                                                                           | —                                                                                          |
| Process Contracts                       | ✅     | `ProcessContractModal.tsx`, Migration `process_contracts`                                                                                                              | CLAUDE.md: implementiert                                                                   |
| Memory / Session Memory (R6)            | ✅     | `MemoryConsentModal.tsx`, `MemoryInsightScreen.tsx`, `extract-memory` Function                                                                                         | A/B-Test via PostHog laut CLAUDE.md                                                        |
| Onboarding-Flow                         | ✅     | `OnboardingScreen.tsx`                                                                                                                                                 | UX-Review TBD                                                                              |
| Pause / Reauth / Reconnect              | ✅     | `PauseScreen.tsx`, `AuthReauthModal.tsx`, `useAppStateReconnect.ts`                                                                                                    | —                                                                                          |
| Referral                                | 🟡     | `ReferralScreen.tsx`                                                                                                                                                   | Live? Pricing-Logik?                                                                       |
| Legal-Screens                           | ✅     | `LegalScreen.tsx`, `LegalWebViewScreen.tsx`                                                                                                                            | Inhalt prüfen (1.2 Compliance)                                                             |
| Paywall                                 | ✅     | `PaywallScreen.tsx`                                                                                                                                                    | —                                                                                          |
| Wallet (Dual: purchased + subscription) | ❓     | `wallet.ts`                                                                                                                                                            | Implementierungsdetail prüfen                                                              |

---

## 1.2 Compliance & Store-Readiness — TBD (Phase 1.2)

> Wird nach Abschluss 1.1 befüllt. Owner: Tim. Cowork bereitet Checkliste vor.

Stichpunkte zum schon Sichtbaren:

- ✅ Legal-Screens existieren (`LegalScreen.tsx`, `LegalWebViewScreen.tsx`)
- ✅ DSGVO Account Deletion via Edge Function `delete-account`
- ✅ ASC-Eintrag existiert (App-ID 6760568568)
- ✅ Google Play Console-Eintrag existiert (track `internal`, draft)
- ❓ Privacy Policy aktuell, deckt AI-Mediation, Drittanbieter (Sentry, PostHog, OpenAI-kompatibles LLM, Supabase, RevenueCat, Apple/Google) ab?
- ❓ Apple-Review-Risiken: AI + Mental Health = sensitiv. Klare Disclaimer?
- ❓ Data Export (DSGVO Art. 20)?

---

## 1.3 Business-Diagnose — TBD (Phase 1.3)

> Owner: Tim. Cowork stellt Fragen, Tim entscheidet.

Stichpunkte:

- ❓ EINE primäre Zielgruppe (Paare? Co-Eltern? Geschäftspartner? WGs?)
- ❓ EIN Pain Point, den klassische Paarberatung NICHT löst
- ❓ Differenzierung vs Lasting / Paired / Relish / Replika / klassische Paartherapie-Apps
- ❓ Pricing-Hypothese: Trial (wie viele Messages? wie viele Tage?), ARPU, Conversion-Annahme
- ❓ Markteintritt: DE-only, DACH, EU, global? (26 Sprachen vorhanden — alle aktiv launchen?)

---

## 2. Top-5-Launch-Blocker — TBD

(wird nach 1.1, 1.2, 1.3 priorisiert)

---

## 3. Top-5-Risiken — TBD

(wird nach 1.1, 1.2, 1.3 priorisiert)

---

## 4. Was fehlt mir an Information

1. Letzte erfolgreiche EAS Build-Daten iOS + Android
2. Letztes TestFlight + Internal-Testing Datum
3. Anzahl aktiver Beta-Tester (falls vorhanden)
4. Tims Antworten auf alle "Offene Fragen"-Sektionen oben
5. Stand `derdritte.app`-Website (existiert? Privacy/ToS dort? Marketing-Page?)
6. Letzter Stand der CLAUDE.md "Aktiver Sprint" — was davon ist DONE, was noch in Arbeit?

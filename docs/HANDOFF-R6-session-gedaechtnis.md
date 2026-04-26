# Handoff: R6 Session-Gedächtnis — Stand 2026-03-24

## Status: Sprint 1–5 implementiert, bereit zum Commit

---

## Was wurde gebaut

### Neue Dateien (Backend — `supabase/`)

| Datei                                                         | Status | Beschreibung                                                                                                |
| ------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| `migrations/20260324160000_add_session_memory.sql`            | Fertig | Schema: `user_memory`, `dyad_memory`, ENUMs, RLS, Consent-Felder, Lösch-RPC, Cleanup-Funktion               |
| `migrations/20260324170000_add_room_close_memory_trigger.sql` | Fertig | PL/pgSQL Trigger → pg_net async HTTP Call zur Edge Function bei Room-Close/Safety-Termination               |
| `migrations/20260324180000_add_memory_cleanup_cron.sql`       | Fertig | pg_cron Extension + täglicher Cleanup-Job (03:00 UTC) für abgelaufene Memories                              |
| `migrations/20260324190000_add_memory_decay_cron.sql`         | Fertig | Monthly Confidence-Decay (-0.1), Auto-Delete unter 0.3 Threshold, Safety-Memories exempt                    |
| `tests/session_memory_test.sql`                               | Fertig | 18 pgTAP-Tests: Tabellen, ENUMs, Indices, Consent-Felder, RPC                                               |
| `_shared/posthog.ts`                                          | Fertig | Server-side PostHog event capture (fire-and-forget HTTP API)                                                |
| `mediate/memory-loader.ts`                                    | Fertig | Lädt user_memory + dyad_memory + safety_profile. Consent-Check. Fail-Open.                                  |
| `mediate/memory-writer.ts`                                    | Fertig | LLM-Extraktion aus Essenz-Karten. Merge-Logik. Asymmetrie-Guard. Safety-Profile. PostHog tracking.          |
| `mediate/prompts/memory.ts`                                   | Fertig | `buildMemoryOverlay()` — isolierter Memory-Block. 300-Token-Cap. DE/EN.                                     |
| `mediate/__tests__/memory-writer-invariants.test.ts`          | Fertig | 16 Deno-Tests: Null/Empty, Hypothesen-Preamble, Token-Budget, Labels, Safety-Hint, Confidence, Here-and-Now |

### Neue Dateien (Frontend — `src/`)

| Datei                               | Status | Beschreibung                                                                                                         |
| ----------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------- |
| `components/MemoryConsentModal.tsx` | Fertig | Bottom-Sheet mit Toggles für `memory_consent` + `safety_memory_objection`. Consent-Widerruf löscht Memories via RPC. |
| `screens/MemoryInsightScreen.tsx`   | Fertig | FlatList mit Memories, +/- Confidence-Feedback, Einzel-/Gesamt-Löschung. Safety-Card-Styling. Pull-to-refresh.       |

### Modifizierte Dateien (Backend)

| Datei                       | Änderung                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| `mediate/types.ts`          | +Memory-Types, +`memory_context`, +`memory_ab_group` in MediationRequestBody                   |
| `mediate/index.ts`          | A/B-Gate für Memory (`r6_memory_enabled` Flag), PostHog tracking events, `captureEvent` import |
| `mediate/middleware.ts`     | `memory_ab_group` aus Body destructured und an validated-Result durchgereicht                  |
| `mediate/mediation-flow.ts` | `memoryContext` Parameter, `buildMemoryOverlay` pro Sprache in bilingualen Flows               |
| `mediate/stage-routing.ts`  | Refactor: Wrapper + Core-Funktion. Memory-Overlay außerhalb des Prompt-Siegels angehängt.      |
| `mediate/safety-handler.ts` | Fire-and-forget `updateSafetyProfileOnIncident()` bei Safety-Incidents                         |

### Modifizierte Dateien (Frontend)

| Datei                         | Änderung                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `App.tsx`                     | +`PostHogProvider` wrapping AppNavigator, +`getPostHogClient` import                   |
| `lib/analytics.ts`            | Komplett auf PostHog React Native SDK umgebaut (war HTTP-only). +Feature Flag helpers. |
| `services/mediation.ts`       | +`memory_ab_group` in Payload, automatisch aus Feature Flag gesetzt                    |
| `screens/SettingsScreen.tsx`  | +Memory & Privacy Card, +Memory Insight Card, MemoryConsentModal                       |
| `screens/MemoryInsightScreen` | +Confidence-Feedback (+/- Buttons), PostHog tracking                                   |
| `navigation/AppNavigator.tsx` | +MemoryInsightScreen Route                                                             |
| `types/index.ts`              | +`MemoryInsight: undefined` in RootStackParamList                                      |
| `i18n/locales/de.json`        | +memoryConsent.\*, +memoryInsight.\*, +nav.memoryInsight                               |
| `i18n/locales/en.json`        | +memoryConsent.\*, +memoryInsight.\*, +nav.memoryInsight                               |

---

## Sprint 5 Architektur: A/B-Test + Monitoring

### Feature Flag: `r6_memory_enabled`

- Angelegt in PostHog (EU-Instance: `eu.i.posthog.com`)
- Client liest Flag via `getFeatureFlag('r6_memory_enabled')` → setzt `memory_ab_group` im Payload
- Edge Function: `memoryAbGroup !== 'control'` → Memory laden. Default (kein Flag) = Memory an.
- Extraktion läuft immer (unabhängig vom Flag) → Daten für spätere Analyse vorhanden

### Monitoring Events (PostHog)

| Event                        | Quelle        | Properties                                                |
| ---------------------------- | ------------- | --------------------------------------------------------- |
| `memory_overlay_injected`    | Edge Function | room_id, memory_ab_group, user/dyad_count, safety_profile |
| `memory_overlay_empty`       | Edge Function | room_id, memory_ab_group                                  |
| `memory_extracted`           | Edge Function | room_id, participant_count, any_consent, essence_count    |
| `memory_confidence_feedback` | Client        | kind, source, direction, new_confidence                   |
| `memory_deleted_single`      | Client        | kind, source                                              |
| `memory_deleted_all`         | Client        | —                                                         |

### Memory-Decay

- SQL-Funktion `decay_memory_confidence()`: monatlich Confidence -0.1, Auto-Delete unter 0.3
- pg_cron: 1. des Monats, 04:00 UTC
- Safety-Memories sind vom Decay ausgenommen

### Confidence-Kalibrierung

- User kann im MemoryInsightScreen per +/- Button Confidence adjustieren (±0.1)
- Min: 0.1, Max: 1.0
- PostHog Event: `memory_confidence_feedback`

---

## Was NICHT gebaut wurde (noch offen)

### Rechtliches (Sprint 1 — offen)

- [ ] Datenschutzerklärung aktualisieren (juristischer Text)
- [ ] Verarbeitungsverzeichnis (Art. 30) aktualisieren

### PostHog Setup (manuell)

- [x] Feature Flag `r6_memory_enabled` in PostHog anlegen (Boolean, 50/50 Rollout) — ID 160363, aktiv
- [x] Env-Variable `POSTHOG_API_KEY` in Supabase Edge Function Secrets setzen
- [x] `POSTHOG_HOST` in Supabase Edge Function Secrets setzen
- [x] `EXPO_PUBLIC_POSTHOG_API_KEY` + `EXPO_PUBLIC_POSTHOG_HOST` in `.env` gesetzt
- [ ] Dashboard in PostHog bauen: Memory-Events Übersicht

### Sprint 6 — Prompt-Audit Runde 7 (2026-03-24)

- [x] Prompt-Audit Runde 7 (PFLICHT) — Score: 9.5/10, PASS
- [x] Prompt-Siegel formal geschlossen (Runde 7, 2026-03-24)
- Audit-Dokument: `docs/audits/prompt-audit-runde-7-memory-integration.md`
- Alle 5 Pflichtkriterien bestanden (A-E)
- 0 Regression in 14 bestehenden Dimensionen
- 66/66 Unit Tests PASS, TypeScript PASS

---

## Architektur-Entscheidungen (Referenz)

Vollständiges Architektur-Dokument: `ARCHITEKTUR-R6-session-gedaechtnis.md`

**Drei geschärfte Punkte (kritisch, nicht vergessen):**

1. **Dyad-Memory Sichtbarkeit:** `visible_to`-Feld steuert RLS. Bei Asymmetrie (Frame B) → `mediator_only`. Kontrollierende Person kann Mediator-Einschätzung nicht sehen.

2. **Safety-Memory DSGVO:** Art. 6 Abs. 1 lit. f (berechtigtes Interesse). Widerspruchsrecht via `safety_memory_objection`. 12-Monate-TTL. Datenschutzerklärung + Verarbeitungsverzeichnis MÜSSEN aktualisiert werden.

3. **Prompt-Siegel:** Memory-Block in eigenem File `prompts/memory.ts`. Bestehende Prompts unverändert. ~~Re-Audit (Runde 7) nach Implementierung ist Pflicht, nicht optional.~~ **ERLEDIGT: Runde 7 geschlossen (2026-03-24, Score 9.5/10).**

---

## Bekannte Risiken / Fallstricke

1. **`callLLM` Signatur:** Die Funktion nimmt `(system, messages, temperature, maxTokens)` — kein Objekt-Parameter. Memory-Writer ist bereits angepasst.

2. **`visible_to` CHECK-Constraint:** Der Cast `visible_to::UUID` kann bei ungültigen Strings fehlschlagen. Die RLS-Policy prüft `visible_to != 'both' AND visible_to != 'mediator_only'` VOR dem Cast — aber ggf. einen `IS NOT NULL`-Guard hinzufügen.

3. **Deno-Imports:** Neue Module importieren nur aus lokalen `.ts`-Dateien und `types.ts` — keine neuen Deno-URL-Imports. Sollte clean durchlaufen.

4. **Migration-Reihenfolge:** `160000` → `170000` → `180000` → `190000`. Alle NACH `20260324150000_add_terminated_safety_status.sql`.

5. **PostHog SDK + Expo:** Das SDK nutzt `@react-native-async-storage/async-storage` (bereits installiert). Kein zusätzlicher nativer Build-Step nötig.

---

## Nächste konkrete Schritte

1. **Commit + Push** aller Sprint-5 + Sprint-6-Änderungen (lokal)
2. **CI prüfen** — alle Tests + Lint + Typecheck müssen grün sein
3. ~~PostHog Feature Flag + Env-Secrets setzen~~ **ERLEDIGT**
4. ~~Sprint 6: Prompt-Audit Runde 7 + Siegel~~ **ERLEDIGT (Score 9.5)**
5. **Datenschutzerklärung** aktualisieren (juristische Arbeit, Safety-Profile Art. 6 Abs. 1 lit. f)
6. **Verarbeitungsverzeichnis** (Art. 30) aktualisieren
7. **PostHog Dashboard** für Memory-Events bauen (optional, kann warten)

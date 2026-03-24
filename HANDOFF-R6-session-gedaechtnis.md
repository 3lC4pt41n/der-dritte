# Handoff: R6 Session-Gedächtnis — Stand 2026-03-24

## Status: Sprint 1–4 implementiert, bereit zum Commit

---

## Was wurde gebaut

### Neue Dateien (Backend — `supabase/`)

| Datei                                                       | Status | Beschreibung                                                                                                       |
| ----------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------ |
| `migrations/20260324160000_add_session_memory.sql`          | Fertig | Schema: `user_memory`, `dyad_memory`, ENUMs, RLS, Consent-Felder, Lösch-RPC, Cleanup-Funktion                     |
| `migrations/20260324170000_add_room_close_memory_trigger.sql` | Fertig | PL/pgSQL Trigger → pg_net async HTTP Call zur Edge Function bei Room-Close/Safety-Termination                      |
| `migrations/20260324180000_add_memory_cleanup_cron.sql`     | Fertig | pg_cron Extension + täglicher Cleanup-Job (03:00 UTC) für abgelaufene Memories                                     |
| `tests/session_memory_test.sql`                             | Fertig | 18 pgTAP-Tests: Tabellen, ENUMs, Indices, Consent-Felder, RPC                                                     |
| `mediate/memory-loader.ts`                                  | Fertig | Lädt user_memory + dyad_memory + safety_profile. Consent-Check. Fail-Open.                                         |
| `mediate/memory-writer.ts`                                  | Fertig | LLM-Extraktion aus Essenz-Karten. Merge-Logik. Asymmetrie-Guard. Safety-Profile mit 12-Mo-TTL. Real-time Safety.  |
| `mediate/prompts/memory.ts`                                 | Fertig | `buildMemoryOverlay()` — isolierter Memory-Block. 300-Token-Cap. DE/EN.                                            |
| `mediate/__tests__/memory-writer-invariants.test.ts`        | Fertig | 16 Deno-Tests: Null/Empty, Hypothesen-Preamble, Token-Budget, Labels, Safety-Hint, Confidence, Here-and-Now        |

### Neue Dateien (Frontend — `src/`)

| Datei                                | Status | Beschreibung                                                                                   |
| ------------------------------------ | ------ | ---------------------------------------------------------------------------------------------- |
| `components/MemoryConsentModal.tsx`  | Fertig | Bottom-Sheet mit Toggles für `memory_consent` + `safety_memory_objection`. Consent-Widerruf löscht Memories via RPC. |
| `screens/MemoryInsightScreen.tsx`    | Fertig | FlatList mit user + dyad Memories. Einzel-/Gesamt-Löschung. Safety-Card-Styling. Pull-to-refresh. |

### Modifizierte Dateien (Backend)

| Datei                         | Änderung                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `mediate/types.ts`            | +50 Zeilen (Memory-Types) + `memory_context` in AssistantMessagePhase                              |
| `mediate/index.ts`            | `loadSessionMemory` Integration mit Fail-Open, `memoryContext` an Flows weitergereicht             |
| `mediate/mediation-flow.ts`   | `memoryContext` Parameter, `buildMemoryOverlay` pro Sprache in bilingualen Flows                   |
| `mediate/stage-routing.ts`    | Refactor: Wrapper + Core-Funktion. Memory-Overlay außerhalb des Prompt-Siegels angehängt.          |
| `mediate/safety-handler.ts`   | Fire-and-forget `updateSafetyProfileOnIncident()` bei Safety-Incidents                             |

### Modifizierte Dateien (Frontend)

| Datei                              | Änderung                                                         |
| ---------------------------------- | ---------------------------------------------------------------- |
| `screens/SettingsScreen.tsx`       | +Memory & Privacy Card, +Memory Insight Card, MemoryConsentModal |
| `navigation/AppNavigator.tsx`      | +MemoryInsightScreen Route                                       |
| `types/index.ts`                   | +`MemoryInsight: undefined` in RootStackParamList                |
| `i18n/locales/de.json`             | +memoryConsent.*, +memoryInsight.*, +nav.memoryInsight            |
| `i18n/locales/en.json`             | +memoryConsent.*, +memoryInsight.*, +nav.memoryInsight            |

---

## Was NICHT gebaut wurde (noch offen)

### Rechtliches (Sprint 1 — offen)

- [ ] Datenschutzerklärung aktualisieren (juristischer Text)
- [ ] Verarbeitungsverzeichnis (Art. 30) aktualisieren

### Sprint 5

- [ ] A/B-Test Setup
- [ ] Confidence-Kalibrierung
- [ ] Memory-Decay
- [ ] Monitoring Dashboards

### Sprint 6

- [ ] Prompt-Audit Runde 7 (PFLICHT)
- [ ] Prompt-Siegel formal schließen

---

## Architektur-Entscheidungen (Referenz)

Vollständiges Architektur-Dokument: `ARCHITEKTUR-R6-session-gedaechtnis.md`

**Drei geschärfte Punkte (kritisch, nicht vergessen):**

1. **Dyad-Memory Sichtbarkeit:** `visible_to`-Feld steuert RLS. Bei Asymmetrie (Frame B) → `mediator_only`. Kontrollierende Person kann Mediator-Einschätzung nicht sehen.

2. **Safety-Memory DSGVO:** Art. 6 Abs. 1 lit. f (berechtigtes Interesse). Widerspruchsrecht via `safety_memory_objection`. 12-Monate-TTL. Datenschutzerklärung + Verarbeitungsverzeichnis MÜSSEN aktualisiert werden.

3. **Prompt-Siegel:** Memory-Block in eigenem File `prompts/memory.ts`. Bestehende Prompts unverändert. Re-Audit (Runde 7) nach Implementierung ist Pflicht, nicht optional.

---

## Bekannte Risiken / Fallstricke

1. **`callLLM` Signatur:** Die Funktion nimmt `(system, messages, temperature, maxTokens)` — kein Objekt-Parameter. Memory-Writer ist bereits angepasst.

2. **`visible_to` CHECK-Constraint:** Der Cast `visible_to::UUID` kann bei ungültigen Strings fehlschlagen. Die RLS-Policy prüft `visible_to != 'both' AND visible_to != 'mediator_only'` VOR dem Cast — aber ggf. einen `IS NOT NULL`-Guard hinzufügen.

3. **Deno-Imports:** Neue Module importieren nur aus lokalen `.ts`-Dateien und `types.ts` — keine neuen Deno-URL-Imports. Sollte clean durchlaufen.

4. **Migration-Reihenfolge:** `20260324160000` → `20260324170000` → `20260324180000`. Alle NACH `20260324150000_add_terminated_safety_status.sql`.

---

## Nächste konkrete Schritte

1. **Commit + Push** aller Sprint-4-Änderungen (lokal)
2. **CI prüfen** — alle Tests + Lint + Typecheck müssen grün sein
3. **Datenschutzerklärung** aktualisieren (juristische Arbeit)
4. **Sprint 5** planen: A/B-Test, Confidence-Kalibrierung, Memory-Decay
5. **Sprint 6** (Pflicht): Prompt-Audit Runde 7 + Siegel formal schließen

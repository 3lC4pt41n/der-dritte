# Handoff: R6 Session-Gedächtnis — Stand 2026-03-24

## Status: Sprint 1–3 Skeleton implementiert, nicht committed

---

## Was wurde gebaut

### Neue Dateien (alle unter `supabase/functions/mediate/` bzw. `supabase/`)

| Datei                                              | Status               | Beschreibung                                                                                                                                                                       |
| -------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `migrations/20260324160000_add_session_memory.sql` | Fertig               | Schema: `user_memory`, `dyad_memory`, ENUMs, RLS, Consent-Felder, Lösch-RPC, Cleanup-Funktion                                                                                      |
| `tests/session_memory_test.sql`                    | Fertig               | 18 pgTAP-Tests: Tabellen, ENUMs, Indices, Consent-Felder, RPC                                                                                                                      |
| `mediate/types.ts`                                 | Erweitert            | `memory_context` in AssistantMessagePhase, neue Types: `UserMemoryRow`, `DyadMemoryRow`, `MemoryContext`, `UserMemoryKind`, `DyadMemoryKind`, `DyadVisibility`, `MemoryConfidence` |
| `mediate/memory-loader.ts`                         | Fertig               | Lädt user_memory + dyad_memory + safety_profile. Consent-Check. Fail-Open.                                                                                                         |
| `mediate/memory-writer.ts`                         | Fertig (Prompt TODO) | LLM-Extraktion aus Essenz-Karten. Merge-Logik. Asymmetrie-Guard. Safety-Profile mit 12-Mo-TTL.                                                                                     |
| `mediate/prompts/memory.ts`                        | Fertig               | `buildMemoryOverlay()` — isolierter Memory-Block. 300-Token-Cap. DE/EN.                                                                                                            |

### Modifizierte Dateien

| Datei              | Änderung                                                                      |
| ------------------ | ----------------------------------------------------------------------------- |
| `mediate/types.ts` | +50 Zeilen am Ende (Memory-Types) + `memory_context` in AssistantMessagePhase |
| `mediate/index.ts` | L2-Vervollständigung: Dedup-Guard + Room-Status-Update (bereits committed)    |

---

## Was NICHT gebaut wurde (noch offen)

### Sprint 1 (offen)

- [ ] Consent-Modal in der App (React Native) — `src/screens/` oder `src/components/`
- [ ] Datenschutzerklärung aktualisieren (juristischer Text)
- [ ] Verarbeitungsverzeichnis (Art. 30) aktualisieren

### Sprint 2 (Prompt TODO)

- [ ] `buildMemoryExtractionPrompt()` in `memory-writer.ts` ist ein Skeleton — braucht Feinschliff des Extraction-Prompts
- [ ] Room-Close Trigger (DB-Function → Edge Function `extract-memory`) — die Trigger-SQL steht im Architektur-Doc, muss als eigene Migration angelegt werden
- [ ] Invarianten-Tests für Memory-Writer (keine Roh-Zitate, keine Diagnosen, Asymmetrie-Guard korrekt)

### Sprint 3 (Integration offen)

- [ ] `context-builder.ts` muss `loadSessionMemory()` aufrufen und Memory-Block injizieren
- [ ] `buildPrivateIntakePrompt()` und `buildSharedBridgePrompt()` müssen `buildMemoryOverlay()` anhängen
- [ ] Invarianten-Tests: bestehende 43 Prompt-Blöcke unverändert (Siegel-Regression-Check)

### Sprint 4

- [ ] Safety-Profile Extraktion im Safety-Handler verdrahten (bei jedem Safety-Incident, nicht nur Room-Close)
- [ ] Widerspruchs-UI im Memory-Einsicht-Screen
- [ ] Cron-Job für `cleanup_expired_memories()`
- [ ] End-to-End Test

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

4. **Migration-Reihenfolge:** `20260324160000_add_session_memory.sql` muss NACH `20260324150000_add_terminated_safety_status.sql` laufen. Timestamp ist korrekt.

---

## Commit-Strategie (Vorschlag)

```
Commit 1: "feat(memory): add session memory schema + pgTAP tests [R6 Sprint 1]"
           → Migration, pgTAP-Test

Commit 2: "feat(memory): add memory types, loader, writer, prompt overlay [R6 Sprint 2-3]"
           → types.ts, memory-loader.ts, memory-writer.ts, prompts/memory.ts

Commit 3: "feat(memory): integrate memory into context builder + prompts [R6 Sprint 3]"
           → context-builder.ts, private.ts, shared.ts Erweiterungen
           (noch nicht gebaut — nächster Schritt)
```

---

## Nächste konkrete Schritte

1. **Commit 1+2 lokal committen** (Migration + Module)
2. **Sprint 2 fertigstellen:** Extraction-Prompt in `memory-writer.ts` ausformulieren
3. **Sprint 3 fertigstellen:** Context-Builder-Integration + Prompt-Builder-Erweiterung
4. **Consent-Modal** in React Native bauen
5. **Room-Close Trigger** als eigene Migration anlegen

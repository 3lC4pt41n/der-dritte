# Work Order — Process-Cleanup nach Co-Founder-Patches Schnitt B

**Datum**: 2026-05-04 (KW19, Mo)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: 📥 Open
**Phase**: Phase-2-Pre-Beta-Adaption — Cleanup-Pass nach Implementation
**Priorität**: P0 — ohne diese 4 Items kein sauberer Merge der Patches Schnitt B
**Aufwand-Schätzung**: 30–60 Min Codex + 15 Min Tim-Review

---

## 0. Kontext

Codex hat am 2026-05-03/04 die 4 P0-Patches aus `work_orders/2026-05-03_cofounder-patches-schnitt-b.md` umgesetzt (cofounder-Type, Shared Strategy Overlay, Founder-Boundary-Patterns, Process Contract). Cowork-Audit hat diese Patches als ✅ COMPLIANT bewertet, plus Smoke-Tests T2/T3/T4 PASS und T1 CONDITIONAL PASS (siehe `docs/audits/2026-05-cofounder-prompt/llm-smoke-test-outputs.md`).

**Aber**: Vier Process-Acceptance-Kriterien aus der ursprünglichen Work-Order wurden nicht erfüllt. Diese Folge-WO räumt diese 4 Items auf, BEVOR ein Merge oder Beta-Recruiting stattfindet.

T1-Härtung ist eine separate Work-Order (`2026-05-04_cofounder-overlay-haertung.md`) — nicht hier.

---

## 1. Item 1 — Migration-Kommentar revert

### Befund

`supabase/migrations/20260324220000_process_contracts.sql` wurde modifiziert:

```diff
- -- work, friends, partner, family
+ -- cofounder, work, friends, partner, family
```

### CLAUDE.md-Regel

> "Bestehende Migrations NIEMALS ändern. Nur neue hinzufügen."

Das gilt **unterschiedslos**, auch für Kommentar-Änderungen. Risiko praktisch niedrig (kein Schema-Change), aber Drift zwischen lokalem File-Hash und Production-Migration-Hash entsteht.

### Aktion

Revert dieser einen Zeile. Die `cofounder`-Erweiterung ist bereits korrekt in der NEUEN Migration `20260503233000_add_cofounder_relationship_type.sql` dokumentiert — dort gehört der aktualisierte Kommentar hin (falls nicht schon).

```diff
// supabase/migrations/20260324220000_process_contracts.sql
- -- cofounder, work, friends, partner, family
+ -- work, friends, partner, family
```

Falls die Information "neuer Type cofounder existiert" für zukünftige Leser:innen wertvoll ist: einen Kommentar in die NEUE Migration `20260503233000_add_cofounder_relationship_type.sql` setzen, der auf die bestehende verweist. Nicht die alte ändern.

---

## 2. Item 2 — CLAUDE.md update

### Aktion

Zwei Sektionen in `/CLAUDE.md` aktualisieren:

#### "Aktiver Sprint" ergänzen

Aktueller Stand "2026-03-25" ist veraltet. Aktualisieren auf 2026-05-04 mit:

```markdown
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
```

#### "Bekannte Schulden" ergänzen

Drei neue Punkte hinzufügen:

```markdown
- **24-Sprachen-Co-Founder-Native-Review pending**: `relationshipPicker.cofounder` ist in DE+EN translated, in den anderen 24 Locales mit EN-Fallback. Native-Review pro Sprache vor Phase-4-Public-Launch nötig (analog 4-Sprachen-Lücke-Track 2026-04-26). Tim-Folge-Task in TODO.md.
- **Patch 3 Owner-Anweisung schwach**: LLM-Smoke-Test T1 (Cofounder C4 Pivot) zeigt Pass-Rate ~25-50% bei gpt-5.4. Owner+Zeitraum+Review wird vom Modell inkonsistent geliefert. Härtung in Work-Order 2026-05-04_cofounder-overlay-haertung.md.
- **Tier-2-Tracks (partner/family/friends/work)** sind weiterhin als auditiert/stabil markiert ("Don't-Touch"). Co-Founder ist Tier-1 mit aktiver Iteration. Marketing-Strategie: Single-Persona Co-Founder (siehe TODO.md Decisions Log 2026-05-03).
```

#### Drift-Update (optional, falls Codex Lust hat)

Zeile 81: "Frontend mit 16 UI-Komponenten" — nach Audit-Stand 2026-04-26 sind es 18. Falls weitere Drift-Punkte sichtbar: aktualisieren oder als Folge-Task in TODO.md vermerken.

---

## 3. Item 3 — Commit + Draft-PR

### Aktion

Codex erzeugt einen sauberen Commit (oder mehrere, falls bevorzugt) für alle Patches Schnitt B + diese Cleanup-Items + Smoke-Test-Outputs + Spec.

**Empfohlene Commit-Sequenz** (oder Squash zu einem):

1. `feat(mediate): add cofounder relationship type, preset, picker hierarchization` (Patch 1)
2. `feat(mediate): add cofounder shared strategy overlay (additive, don't-touch compliant)` (Patch 3)
3. `feat(safety): add founder boundary patterns + safe-frame referral` (Patch 6)
4. `feat(mediate): add process-contract rules for cofounder rooms` (Patch 8)
5. `chore(migration): revert comment-only change in 20260324220000` (Item 1 dieser WO)
6. `docs: add strategic-frameworks-spec, smoke-test outputs, audit results, CLAUDE.md update`
7. `test: add cofounder unit tests + smoke-test runner script`

### Draft-PR

PR auf GitHub als **Draft** öffnen mit Beschreibung, die enthält:

#### Don't-Touch-Compliance-Beleg

Quote des Overlay-Guards aus `supabase/functions/mediate/prompts/shared.ts:1574-1576`:

```typescript
if (options.relationshipType !== 'cofounder' || options.transitionMode === 'SAFE_FRAME_REFERRAL') {
  return '';
}
```

Plus expliziten Statement: "Bestehende `buildSharedBridgePrompt` und `buildDeescalateRewritePrompt` Function-Bodies wurden NICHT modifiziert. Cowork-Audit (Agent-Run 2026-05-04) bestätigt: 0 Lines deleted aus den auditierten Funktionen."

#### Smoke-Test-Anhang

Zusammenfassung der 4 Smoke-Tests (Outputs in `docs/audits/2026-05-cofounder-prompt/llm-smoke-test-outputs.md` referenzieren):

- T1 Cofounder C4 Pivot: ⚠️ CONDITIONAL — siehe Härtungs-WO
- T2 Cofounder C6 Equity: ✅ PASS 5/5 (Founder-Boundary-Pipeline preempts)
- T3 Partner-Regression: ✅ PASS (structural)
- T4 Work-Regression: ✅ PASS (structural)

#### Migration-Note

Statement: "20260324220000_process_contracts.sql Kommentar-Änderung wurde reverted (Don't-Touch-Compliance). Neue Migration 20260503233000 enthält den vollständigen cofounder-Schema-Update."

#### Open Items

- Patch 3 Owner-Anweisungs-Härtung (separate WO)
- 24-Sprachen-Native-Review (TODO.md-Track)

### Merge

NICHT auf main mergen, bevor:

- Patch 3 Härtung umgesetzt ODER explizit als Risk-Acceptance dokumentiert
- Tim Review der PR-Description bestätigt

---

## 4. Item 4 — TODO.md: 24-Sprachen-Folge-Track

### Aktion

In `TODO.md` Sektion "🔧 Pre-Beta / Pre-Launch" (oder sinngemäß) folgenden Track ergänzen, analog zum 4-Sprachen-Track vom 2026-04-26:

```markdown
- [ ] **24-Sprachen-Co-Founder-Native-Review-Track** — `relationshipPicker.cofounder` in 24 Locales (alle außer de/en) hat aktuell EN-Fallback ("Co-founder / business partner"). Vor Phase-4-Public-Launch muss pro Sprache ein nativer Review erfolgen, ähnlich Track aus 2026-04-26 (4-Sprachen-Lücke). Aufwand-Schätzung: ~10–15 Min pro Sprache (Native-Speaker findet Term-Übersetzung), summiert ~4–6h plus Review-Koordination. Tim-Aufgabe oder Outsourcing. Owner: Tim. ETA: vor Phase 4 (nicht Beta-blockierend, weil DE+EN für Beta-Recruitment ausreichen).
```

Plus ein Decisions-Log-Eintrag:

```markdown
- **2026-05-04** — **Co-Founder-Patches Schnitt B Code-Implementation abgeschlossen** durch Codex (Patches 1+3+6+8). Cowork-Audit ergab ✅ COMPLIANT für Code-Qualität, Don't-Touch eingehalten. Process-Items (Migration-Revert, CLAUDE.md, Commit, 24-Sprachen-Track) als Folge-WO 2026-05-04_cofounder-process-cleanup.md adressiert. Patch-3-Owner-Anweisung schwach (Smoke-Test T1 Pass-Rate ~25-50%) — separate Härtungs-WO 2026-05-04_cofounder-overlay-haertung.md. **Stunden-Tracking KW19 noch offen.**
```

---

## 5. Acceptance Criteria

- [ ] Migration-Kommentar in `20260324220000_process_contracts.sql` zurückgerollt
- [ ] CLAUDE.md "Aktiver Sprint" auf 2026-05-04 aktualisiert
- [ ] CLAUDE.md "Bekannte Schulden" um die 3 neuen Punkte erweitert
- [ ] Commits sauber (squash optional), Draft-PR auf GitHub
- [ ] PR-Description mit Don't-Touch-Beleg + Smoke-Test-Summary + Migration-Note + Open-Items
- [ ] TODO.md ergänzt: 24-Sprachen-Folge-Track + Decisions-Log-Eintrag

---

## 6. Definition of Done

PR existiert als Draft auf GitHub mit allen oben genannten Inhalten. Tim kann via GitHub-UI reviewen statt lokales `git diff`. Migration-Don't-Touch-Verstoß sauber. CLAUDE.md spiegelt aktuellen Stand. 24-Sprachen-Track verewigt für spätere Bearbeitung.

Merge auf main bleibt blockiert bis Patch-3-Härtung adressiert (siehe separate WO).

---

## 7. Out of Scope

- Patch 3 Owner-Anweisungs-Härtung — separate WO
- 24-Sprachen tatsächliche Native-Reviews — Tim-Folge-Aufgabe
- Beta-Recruiting-Materialien (App Store Listing Co-Founder-Wording etc.) — Phase-2-Plan-Aufgabe
- LAUNCH_DIAGNOSE 1.2 Compliance — separate Tim-Aufgabe

---

## 8. Referenzen

- Patches-Implementation-Audit: Cowork-Bericht 2026-05-04 (Agent-Run)
- Smoke-Test-Outputs: `docs/audits/2026-05-cofounder-prompt/llm-smoke-test-outputs.md`
- Original-Work-Order: `work_orders/2026-05-03_cofounder-patches-schnitt-b.md`
- Härtungs-WO: `work_orders/2026-05-04_cofounder-overlay-haertung.md`
- CLAUDE.md Don't-Touch-Liste

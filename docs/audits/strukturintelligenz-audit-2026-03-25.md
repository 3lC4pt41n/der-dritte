# Strukturintelligenz-Audit — Der Dritte Mediation OS

**Datum:** 2026-03-25
**Auditor:** Claude (automatisiert, codebasiert)
**Repo-Stand:** Commit-Stand zum Zeitpunkt des Audits

---

## Scorecard

```
┌──────────────────────────────────────────────┬───────┬──────────────────────────────────────────────────┐
│ Dimension                                    │ Score │ Kritischstes Delta zur 10                        │
├──────────────────────────────────────────────┼───────┼──────────────────────────────────────────────────┤
│ 1. Agent-Onboarding                          │  4/10 │ Keine CLAUDE.md. README ist nicht agent-optimiert │
│ 2. Ordnerstruktur & Namenskonventionen       │  6/10 │ 17 Audit-MDs im Root. Kein barrel-export-Pattern  │
│ 3. Architektur-Entscheidungsdokumentation    │  1/10 │ Kein docs/decisions/. Keine ADRs vorhanden         │
│ 4. Domänenwissen-Encoding                    │  2/10 │ Kein docs/domain/. GFK-Wissen nur in Prompts       │
│ 5. LLM-Prompt-Organisation                   │  6/10 │ Kein Prompt-Map. Kein Routing→Prompt-Verknüpfung   │
│ 6. Routing-Transparenz                       │  4/10 │ Kein Routing-Diagramm. Kein docs/routing.md        │
│ 7. Sicherheits- & Ethik-Constraints          │  5/10 │ Keine konsolidierte safety.md. Kein Threat-Modell  │
│ 8. Test-Architektur & Simulierbarkeit        │  5/10 │ Keine Simulations-Suite mit Persona-Paaren         │
│ 9. Zustandsmodell & Datenfluss               │  4/10 │ Kein formales State-Diagramm. Keine Race-Cond-Docs │
│ 10. Mehrsprachigkeit & i18n-Architektur      │  7/10 │ Kein i18n-Architektur-Dokument                     │
│ 11. CI/CD & Developer Experience             │  6/10 │ Kein CONTRIBUTING.md. Kein CLAUDE.md-Freshness-CI  │
│ 12. Visionsdokument & Produkt-Roadmap        │  3/10 │ Kein docs/vision.md. Roadmap nur für i18n/Prompts  │
├──────────────────────────────────────────────┼───────┼──────────────────────────────────────────────────┤
│ GESAMT (gewichteter Durchschnitt)            │ 4.4/10│ Agent-Onboarding × Domänenwissen = Hauptdefizit    │
└──────────────────────────────────────────────┴───────┴──────────────────────────────────────────────────┘
```

**Gewichtung:** D1=15%, D4=12%, D5=12%, D6=10%, D7=10%, Rest je 7%
**Berechnung:** (4×15 + 6×7 + 1×7 + 2×12 + 6×12 + 4×10 + 5×10 + 5×7 + 4×7 + 7×7 + 6×7 + 3×7) / 108 = 4.35 ≈ **4.4**

---

## Dimension 1: Agent-Onboarding — 4/10

**Evidenz:**

- Keine `CLAUDE.md` im Root vorhanden
- `README.md` (410 Zeilen) existiert, ist aber Mensch-orientiert (Prosa, kein Agent-Scan-Format)
- `docs/architecture/handoff.md` existiert, ist aber spezifisch für Three-Stage-Rooms (nicht ganzheitlich)
- Keine "Don't-Touch-Liste", kein "Current Sprint", keine Konventions-Kurzreferenz
- 17 Audit-/Analyse-MDs im Root erschweren die Orientierung

**Delta zur 10:**
→ `CLAUDE.md` im Root mit: Stack, Ordnerstruktur-Tree, Konventionen, Sprint-Status, Don't-Touch-Liste, Links zu Tiefendocs. Maximal 200 Zeilen, maschinenlesbar.

---

## Dimension 2: Ordnerstruktur & Namenskonventionen — 6/10

**Evidenz:**

- Gute Separation: `src/components/`, `src/screens/`, `src/hooks/`, `src/lib/`, `src/services/`, `src/types/`
- `supabase/functions/mediate/prompts/` als dediziertes Prompt-Verzeichnis — vorbildlich
- Modularisierung der Edge Function (33 Dateien, klare Verantwortlichkeiten)
- 21 Locale-Dateien sauber unter `src/i18n/locales/`
- **Probleme:** 17 lose Markdown-Dateien im Root (AUDIT-_.md, REAUDIT-_.md, ABNAHME-_.md, CODEX-TASK-_.md)
- Kein barrel-export-Pattern (keine `index.ts` in Ordnern)
- Naming überwiegend konsistent (kebab-case Ordner, PascalCase Screens/Components, camelCase Functions)

**Delta zur 10:**
→ Root-Markdowns in `docs/audits/` oder `docs/archive/` verschieben. Barrel-Exports für `src/lib/`, `src/hooks/`.

---

## Dimension 3: Architektur-Entscheidungsdokumentation — 1/10

**Evidenz:**

- Kein `docs/decisions/` oder `docs/adr/` Verzeichnis
- Kritische Entscheidungen (Async-as-Default, RLS für Essenzen, Deep-Process-Hold, Anti-Symmetrie) sind nirgends als ADR dokumentiert
- Manche Begründungen stecken in Code-Kommentaren (z.B. `situation-gate.ts` Zeile 21–26 zum Ambiguous-Pattern-Handling)
- `three-stage-rooms-spec.md` enthält implizite Entscheidungen, aber nicht im ADR-Format

**Delta zur 10:**
→ `docs/decisions/` mit mindestens 6 ADRs: Async-as-Default, RLS-Essenzen, Deep-Process-Hold, Shielded Async, Kein ML-Klassifikator, Anti-Symmetrie.

---

## Dimension 4: Domänenwissen-Encoding — 2/10

**Evidenz:**

- Kein `docs/domain/` Verzeichnis
- GFK-Wissen lebt ausschließlich in den Prompt-Texten (`prompts/essence.ts`, `prompts/private.ts`)
- Mediationsphasen sind im Code implementiert aber nirgends als Konzeptdokument erklärt
- Anti-Symmetrie-Prinzip ist in `situation-gate.ts` codiert (ASYMMETRY_PATTERNS) aber nicht für Nicht-Mediatoren erklärt
- Safe-Frame-Referral-Kriterien sind in `safety.ts` als Regex implementiert, aber ohne Begleitdokumentation
- Ein Entwickler ohne Mediationshintergrund kann den Code nicht sinnvoll ändern

**Delta zur 10:**
→ `docs/domain/mediation-primer.md` mit: GFK-Modell, Mediationsphasen, Essenzkarten-Logik, Anti-Symmetrie-Begründung, Safe-Frame-Referral-Kriterien, Glossar.

---

## Dimension 5: LLM-Prompt-Organisation — 6/10

**Evidenz:**

- Prompts leben in dediziertem `prompts/`-Verzeichnis (7 Dateien) — gut
- Klare Benennung: `private.ts`, `shared.ts`, `essence.ts`, `diagnostic.ts`, `referral.ts`, `memory.ts`, `shared-exit.ts`
- `PROMPT_CHANGELOG.md` existiert mit Versionshistorie — gut
- `docs/prompt-architecture.md` dokumentiert die Pipeline detailliert — gut
- **Fehlend:** Keine `docs/prompt-map.md` die Routing→Prompt-Auswahl als Übersicht zeigt
- **Fehlend:** Keine Testmatrix die pro Prompt erwartetes Verhalten und Guardrails auflistet
- Prompt-Registry in DB (`prompt_registry` Tabelle) ermöglicht Live-Updates — fortgeschritten

**Delta zur 10:**
→ `docs/prompt-map.md` mit: Übersicht aller Prompts, ihre Auslöser, erwartetes Verhalten, Guardrails, verwandte ADRs.

---

## Dimension 6: Routing-Transparenz — 4/10

**Evidenz:**

- `situation-gate.ts` (53KB): Umfangreiche Routing-Logik, aber nur über Code lesbar
- `stage-routing.ts` (28KB): Prompt-Auswahl-Logik, Code-only
- `routing.ts` (2.6KB): Einfacher Scope-Selector
- `docs/prompt-architecture.md` beschreibt die Pipeline textuell — partiell hilfreich
- Kein Mermaid-Diagramm, kein ASCII-Flowchart, kein `docs/routing.md`
- Edge Cases (Sprachwechsel, Reconnect, eine Person) sind nicht dokumentiert

**Delta zur 10:**
→ `docs/routing.md` mit Mermaid-Flowchart: Nachricht → situation-gate → stage-routing → Prompt-Auswahl. Jeder Knoten mit Kriterien und Link zur implementierenden Funktion.

---

## Dimension 7: Sicherheits- & Ethik-Constraints — 5/10

**Evidenz:**

- **Stark:** 80+ Regex-Patterns in 21 Sprachen (`safety.ts`, 65.5KB)
- **Stark:** Zweistufige Erkennung: Regex (unambiguous) → LLM-Classifier (ambiguous)
- **Stark:** Session-Terminierung nach 3+ Incidents/60min
- **Stark:** `docs/operations/safety-alerting-runbook.md` für Incident-Handling
- `config/forbidden-patterns.ts` (9.9KB) für Output-Guardrails
- **Fehlend:** Keine konsolidierte `docs/safety.md` mit Threat-Matrix
- **Fehlend:** RLS-Sichtbarkeitsmatrix nicht als Dokument (nur in SQL-Migrations)
- **Fehlend:** Kein Prompt-Injection-Schutz-Dokument (Tests existieren aber, `injection-hardening.test.ts`)
- **Fehlend:** Datenminimierungs-Policy nicht dokumentiert

**Delta zur 10:**
→ `docs/safety.md` mit: RLS-Matrix, Safe-Frame-Referral-Kriterien, Anti-Symmetrie-Trigger, Eskalationspolitik, Prompt-Injection-Schutz, Datenminimierung.

---

## Dimension 8: Test-Architektur & Simulierbarkeit — 5/10

**Evidenz:**

- 15 Unit-Tests in `tests/unit/` (situationGate, deepProcessHold, sharedExitGate, promptRegression, etc.)
- 7+ E2E Maestro-Flows (auth, onboarding, three-stage-smoke, paywall, settings)
- 5+ Edge Function Tests (prompt-invariants, injection-hardening, safety-failsafe, mediator-turn-lock, memory-writer)
- pgTAP-Tests für Datenbank
- **Fehlend:** Keine Simulations-Suite mit Persona-Paaren (B1–B5, P1–P5)
- **Fehlend:** Keine automatische Coverage-Messung
- **Fehlend:** Prompt-Änderungen lösen keine Simulations-Runs aus

**Delta zur 10:**
→ Simulations-Suite mit mindestens 5 Persona-Paaren als ausführbare Tests. Coverage-Report. Prompt-Änderungen triggern Eval-Framework.

---

## Dimension 9: Zustandsmodell & Datenfluss — 4/10

**Evidenz:**

- `docs/architecture/three-stage-rooms-spec.md` (39.5KB) beschreibt die State-Machine textuell — umfangreich
- `docs/architecture/handoff.md` enthält Prompt-Routing-Matrix und Thread-Lifecycle
- Room-Status-Enum im Code: `waiting`, `private_phase`, `ready_phase`, `both_ready`, `shared_active`, `paused`, `closed`
- **Fehlend:** Kein formales State-Diagramm (Mermaid `stateDiagram`)
- **Fehlend:** Kein Message-Processing-Sequenzdiagramm
- **Fehlend:** Keine Race-Condition-Dokumentation (gleichzeitige Readiness, Reconnect)
- **Fehlend:** Essenz-Generierung-Lifecycle nicht als Zustandsübergang modelliert

**Delta zur 10:**
→ `docs/state-model.md` mit: Room-Lifecycle State-Machine (Mermaid), Message-Pipeline-Sequenzdiagramm, Essenz-Lifecycle, Readiness-Gate, Race-Condition-Analyse.

---

## Dimension 10: Mehrsprachigkeit & i18n-Architektur — 7/10

**Evidenz:**

- **Stark:** 21 Sprachen vollständig (Locales + Prompts + E-Mails + Safety-Patterns)
- **Stark:** `scripts/check-i18n-completeness.cjs`, `audit-pluralization.cjs`, `audit-translation-quality.cjs`
- **Stark:** Bilinguale Mediation implementiert (`buildBilingualSharedBridgePrompt`, `buildBilingualDeescalatePrompt`)
- **Stark:** Sprachpräferenz pro User gespeichert und in allen Pfaden verfügbar
- `UMSETZUNGSPLAN.md` enthält i18n-Roadmap (Namespace-Splitting, TMS, Locale-Variants)
- **Fehlend:** Kein `docs/i18n.md` das die bilinguale Architektur end-to-end beschreibt
- **Fehlend:** Keine dokumentierte Sprach-Entscheidungslogik (wie entscheidet Der Dritte, welche Sprache?)

**Delta zur 10:**
→ `docs/i18n.md` mit bilingualer Architektur: User-Sprachpräferenz → Prompt-Parameter → LLM-Output → Essenz-Sprache. Fehlende Übersetzungen per CI melden.

---

## Dimension 11: CI/CD & Developer Experience — 6/10

**Evidenz:**

- **Stark:** 8 GitHub Actions Workflows (ci, lint-pr, auto-format, eas-build, eas-update, supabase-deploy, supabase-deploy-staging, web-deploy)
- **Stark:** `.env.example` mit 45 dokumentierten Variablen
- **Stark:** Pre-Commit-Hooks via `.lintstagedrc.cjs`
- **Stark:** ESLint + Prettier konfiguriert
- **Fehlend:** Kein `CONTRIBUTING.md`
- **Fehlend:** Kein CI-Check der warnt wenn CLAUDE.md/HANDOFF.md veraltet
- `README.md` beschreibt Dev-Setup, aber nicht als Quick-Start-Checkliste

**Delta zur 10:**
→ `CONTRIBUTING.md`. CI-Freshness-Check für Strukturdokumente. Quick-Start in CLAUDE.md.

---

## Dimension 12: Visionsdokument & Produkt-Roadmap — 3/10

**Evidenz:**

- Kein `docs/vision.md` oder `docs/product.md`
- `README.md` enthält Feature-Übersicht aber keine Architekturvision
- `UMSETZUNGSPLAN.md` hat Roadmap, aber nur für i18n und Prompt-Engineering (nicht Gesamtprodukt)
- `BACKLOG.md` ist Feature-Wunschliste, keine priorisierte Roadmap
- Die Neun-Punkte-Architekturvision ist nirgends dokumentiert
- Kein Dokument das einem VC oder Professor erklären könnte, was Der Dritte ist

**Delta zur 10:**
→ `docs/vision.md` mit: Neun-Punkte-Vision, Differenzierung, Target Persona, Geschäftsmodell, 6-Monats-Roadmap. Implementierungsstatus pro Punkt.

---

## Fazit

**Der Code ist stark — die Dokumentation für Agenten ist schwach.**

Das Repo hat eine beeindruckende technische Implementierung: modulare Edge Functions, 21-Sprachen-Support, zweistufige Safety-Detection, formale State-Machine. Aber das Wissen darüber lebt fast ausschließlich im Code selbst. Ein Agent der dieses Repo öffnet, muss tausende Zeilen Code lesen um zu verstehen was er vor sich hat.

**Top-3-Hebel für maximalen Impact:**

1. `CLAUDE.md` erstellen (Dimension 1: +6 Punkte möglich, 15% Gewicht)
2. `docs/domain/mediation-primer.md` erstellen (Dimension 4: +8 Punkte möglich, 12% Gewicht)
3. `docs/decisions/` mit ADRs (Dimension 3: +9 Punkte möglich, 7% Gewicht — aber schützt vor Agent-Fehlern)

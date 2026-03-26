# Der Dritte – Umsetzungsplan: i18n & Prompt Engineering

> Basierend auf dem Backlog. Getrennt vom Arbeitsauftrag (S1–S7).

---

## Phase 1 — Fundament (Sprint 1–2)

Ziel: Sichtbarkeit schaffen, Quick Wins mitnehmen, Grundlage für alles Weitere legen.

### 1.1 CI-Check für Translation-Vollständigkeit

**Aufwand:** 0,5 Tage
**Warum zuerst:** Kostet fast nichts, verhindert ab sofort Regressionen. Jeder folgende i18n-Schritt profitiert davon.
**Was:** Script oder `i18next-parser`-Integration, das bei jedem PR die Key-Sets aller 21 Locale-Dateien vergleicht. Fehlende Keys → CI-Warnung.
**Dateien:** CI-Config + neues Script in `scripts/`

### 1.2 Forbidden-Output-Patterns auslagern

**Aufwand:** 0,5 Tage
**Warum zuerst:** Die ~140 Regex-Patterns in `llm.ts` sind schwer wartbar. Auslagern ist risikoarm und ermöglicht unabhängiges Pflegen und Testen.
**Was:** Patterns in eigene Datei (`supabase/functions/mediate/config/forbidden-patterns.ts` oder JSON). Unit-Tests, die jeden Pattern gegen Positiv- und Negativ-Beispiele prüfen.
**Dateien:** `llm.ts` (refactor), neue Config-Datei, neue Test-Datei

### 1.3 Prompt-Komposition dokumentieren

**Aufwand:** 1 Tag
**Warum zuerst:** Ohne Verständnis der Architektur sind alle weiteren Prompt-Änderungen riskant. Dokumentation ist Voraussetzung für Phase 2+3.
**Was:** Visuelles Diagramm (Mermaid oder Draw.io) der Prompt-Pipeline: System Identity → Stage Instructions → Overlays → Context → LLM. Pro Modus ein Flow. Dazu eine Textbeschreibung der Bausteine und ihrer Abhängigkeiten.
**Output:** `docs/prompt-architecture.md` mit eingebettetem Diagramm

### 1.4 Prompt-Changelog einführen

**Aufwand:** 0,5 Tage
**Warum zuerst:** Null Risiko, sofort nutzbar. Jede künftige Prompt-Änderung wird nachvollziehbar.
**Was:** `PROMPT_CHANGELOG.md` anlegen, bestehende Versionen (v2.1 etc.) rückwirkend dokumentieren. PR-Template erweitern: bei Änderungen an `prompts/*.ts` muss der Changelog aktualisiert werden.
**Output:** `PROMPT_CHANGELOG.md`, angepasstes PR-Template

---

## Phase 2 — Infrastruktur (Sprint 3–4)

Ziel: Prompt-Management und i18n professionalisieren. Ab hier können Prompts und Übersetzungen unabhängig vom Code-Deployment geändert werden.

### 2.1 Prompt-Registry in Supabase

**Aufwand:** 2–3 Tage
**Abhängigkeit:** 1.3 (Architektur muss verstanden sein)
**Was:**

- Neue Tabelle `prompt_registry` (`id`, `mode`, `version`, `language`, `content`, `is_active`, `created_at`, `created_by`)
- Migration der aktuellen Prompts aus TypeScript-Dateien in die DB
- Edge Function liest aktiven Prompt aus DB statt aus Code
- `is_active`-Flag ermöglicht Rollback per DB-Update statt Deployment
  **Dateien:** Migration, `prompts/*.ts` (refactor zu DB-Reads), `stage-routing.ts`

### 2.2 TMS evaluieren und einführen

**Aufwand:** 2 Tage (Evaluation) + 1–2 Tage (Setup)
**Abhängigkeit:** 1.1 (CI-Check als Baseline)
**Was:** Crowdin, Lokalise und Phrase vergleichen (Preis, i18next-Integration, Review-Workflows, ICU-Support). Gewinner anbinden: JSON-Dateien aus dem Repo werden zum TMS synchronisiert. Übersetzer arbeiten ab sofort im TMS, nicht in JSON-Dateien.
**Entscheidung nötig:** Budget, wer übersetzt (intern vs. extern)

### 2.3 Namespace-Splitting

**Aufwand:** 1–2 Tage
**Abhängigkeit:** 2.2 (TMS sollte stehen, damit die neue Struktur direkt dort abgebildet wird)
**Was:** Eine große JSON pro Sprache → mehrere Namespace-Dateien (`auth.json`, `chat.json`, `mediation.json`, `paywall.json` etc.). i18next-Config anpassen für Namespace-Loading. Lazy Loading aktivieren: nur geladene Screens ziehen ihre Übersetzungen.
**Dateien:** `src/i18n/index.ts`, `src/i18n/locales/` (Neustrukturierung)

### 2.4 Token-Budget-Monitoring

**Aufwand:** 1 Tag
**Abhängigkeit:** 2.1 (Prompts aus DB → Token-Count pro Version messbar)
**Was:** Bei jedem LLM-Call loggen: System-Prompt-Tokens, Kontext-Tokens, Max-Output-Tokens, tatsächliche Output-Tokens. Dashboard in PostHog oder Grafana. Alert wenn System-Prompt > definierter Schwellenwert (z.B. 3.000 Tokens).
**Dateien:** `llm.ts` (Logging erweitern)

---

## Phase 3 — Qualität (Sprint 5–6)

Ziel: Übersetzungs- und Prompt-Qualität systematisch sicherstellen.

### 3.1 Übersetzungsqualität auditen

**Aufwand:** 2–3 Wochen (extern, parallel zu Dev-Arbeit)
**Abhängigkeit:** 2.2 (TMS als Plattform für Reviewer)
**Was:**

- Bestandsaufnahme: welche Sprachen sind maschinell, welche professionell übersetzt?
- Kernsprachen (DE, EN + Top 3 nach Nutzerzahlen): professionelles Lektorat beauftragen
- Restliche Sprachen: Native-Speaker-Review via TMS-Workflow
- Sonderfokus: Mediation-Prompts in den i18n-Dateien (Frontend-Texte), Safety-Hotlines
  **Entscheidung nötig:** Welche Sprachen sind Kern? Budget für Lektoren.

### 3.2 Pluralisierung durchsetzen

**Aufwand:** 1–2 Tage
**Abhängigkeit:** 2.2 + 3.1 (Reviewer können fehlende Pluralformen direkt ergänzen)
**Was:** Alle Keys auditen, die `{{count}}` oder ähnliche numerische Interpolationen nutzen. Fehlende Pluralformen ergänzen (`_one`, `_other`, `_few`, `_many`). CI-Check erweitern: Keys mit `count`-Parameter müssen alle sprachspezifischen Pluralformen haben.
**Sprachen mit Sonderregeln:** PL (3), AR (6), RU (3), UK (3)

### 3.3 Automatisiertes Prompt-Eval-Framework

**Aufwand:** 3–5 Tage
**Abhängigkeit:** 2.1 (Prompts aus DB, versioniert) + 2.4 (Token-Monitoring als Metrik)
**Was:**

- 50 repräsentative Testszenarien definieren (Private Intake, Shared Bridge, Deeskalation, Safety-Grenzfälle)
- Jedes Szenario: Input-Konversation + erwartete Qualitätskriterien (Tonalität, Neutralität, keine Diagnosen, Sprachqualität)
- Pipeline: Prompt-Version × Szenario → LLM-Output → Scoring (automatisch + Stichprobe manuell)
- Kann als CLI-Tool oder CI-Step laufen
  **Output:** `scripts/prompt-eval/`, Ergebnisse in DB oder als Report

### 3.4 Prompt Injection Hardening

**Aufwand:** 2 Tage (Setup) + halber Tag pro Quartal (Red-Teaming)
**Abhängigkeit:** 1.3 (Architektur-Verständnis)
**Was:**

- Bestehenden Guardrail (aktuell nur im DE-System-Prompt) auf alle 22 Sprachen ausweiten
- Adversariale Testfälle erstellen: Rollenübernahme-Versuche, Jailbreaks, Instruktions-Injection
- Quartalsweises Red-Teaming, besonders für weniger getestete Sprachen (AR, FA, UR, BN)
- Ergebnisse fließen in Forbidden-Output-Patterns (1.2) und Eval-Framework (3.3)

---

## Phase 4 — Skalierung (Sprint 7–8)

Ziel: Mehrsprachigkeit und Prompt-Qualität auf das nächste Level heben. A/B-Testing ermöglicht datengetriebene Optimierung.

### 4.1 Sprachspezifische Prompts für Kernmärkte

**Aufwand:** 3–5 Tage (pro Sprache 1 Tag, Start mit Top 3)
**Abhängigkeit:** 2.1 (Prompt-Registry) + 3.3 (Eval-Framework zum Validieren)
**Was:**

- Statt binärer DE/EN-Weiche: eigene Prompt-Versionen für Top-Sprachen
- Kulturelle Anpassungen: Kommunikationsstil, Formalitätsgrad, Konfliktkulturelle Nuancen
- Jede neue Sprachversion durchs Eval-Framework validieren
- Start: 3 Sprachen nach Nutzerzahl. Dann schrittweise erweitern.
  **Entscheidung nötig:** Welche Sprachen priorisieren? Braucht es Native-Speaker-Input für Prompt-Erstellung?

### 4.2 A/B-Testing für Prompts

**Aufwand:** 2–3 Tage
**Abhängigkeit:** 2.1 (Prompt-Registry mit Versionen) + 3.3 (Eval als Offline-Baseline)
**Was:**

- PostHog Feature-Flag pro Prompt-Mode: 50/50-Split zwischen Prompt-Version A und B
- Metriken: Mediations-Abschlussrate, Turns bis Essenz, Eskalationsquote, User-Rating (wenn vorhanden)
- Prompt-Registry liefert die Version, PostHog entscheidet welche aktiv ist
- Ergebnisse nach 1–2 Wochen auswerten, Gewinner wird Standard
  **Dateien:** `stage-routing.ts` (PostHog-Integration), PostHog-Dashboard

### 4.3 Locale-Varianten für Zielmärkte

**Aufwand:** 1–2 Tage (Infrastruktur) + laufend (Content)
**Abhängigkeit:** 2.2 + 2.3 (TMS + Namespaces)
**Was:** Fallback-Ketten konfigurieren (`pt-BR → pt → en → de`). Für relevante Märkte regionale Varianten anlegen. Zunächst nur dort, wo die Unterschiede wirklich spürbar sind (z.B. `pt-BR` vs. `pt-PT`).
**Entscheidung nötig:** Welche Märkte sind relevant genug?

### 4.4 ICU MessageFormat evaluieren

**Aufwand:** 1 Tag (Evaluation) + 2–3 Tage (Migration falls positiv)
**Abhängigkeit:** 2.2 + 3.2 (TMS muss ICU unterstützen, Pluralisierung muss verstanden sein)
**Was:** Prüfen ob `i18next-icu`-Plugin Mehrwert bringt gegenüber nativer i18next-Pluralisierung. Vorteile: standardisiertes Format, TMS-kompatibel, Gender-Select. Nachteile: Migration aller Keys nötig, Lernkurve.
**Entscheidung:** Go/No-Go nach Evaluation.

---

## Phase 5 — Polishing (Sprint 9+)

Ziel: Letzte Lücken schließen, langfristige Wartbarkeit sicherstellen.

### 5.1 RTL Visual-Regression-Tests

**Aufwand:** 2–3 Tage
**Was:** Automatisierte Screenshot-Tests für alle Screens in RTL-Modus (ar, he, fa, ur). Vergleich gegen Baseline-Screenshots. Integration in CI: RTL-Regression = Build-Warnung.
**Tooling:** Detox/Maestro (React Native) oder manuelle Stichproben-Checkliste als Zwischenlösung.

### 5.2 Kontextuelle Metadaten für Übersetzer

**Aufwand:** laufend (1–2 Stunden pro Feature)
**Abhängigkeit:** 2.2 (TMS muss Kontext-Features haben)
**Was:** Für jeden neuen und bestehenden Key: Screenshot + Kurzbeschreibung im TMS hinterlegen. Besonders für ambigue Kurzstrings (`"ok"`, `"send"`, `"back"`). Als festen Bestandteil des Dev-Workflows verankern.

### 5.3 Fallback-Kette verfeinern

**Aufwand:** 0,5 Tage
**Abhängigkeit:** 4.3 (Locale-Varianten müssen existieren)
**Was:** i18next-Config erweitern: sprachspezifische Fallback-Ketten statt nur globales `fallbackLng: 'de'`.

---

## Übersicht

| Phase             | Sprint | Schwerpunkt                                                   | Aufwand gesamt         |
| ----------------- | ------ | ------------------------------------------------------------- | ---------------------- |
| 1 — Fundament     | 1–2    | CI-Check, Patterns auslagern, Doku, Changelog                 | ~3 Tage                |
| 2 — Infrastruktur | 3–4    | Prompt-Registry, TMS, Namespaces, Token-Monitoring            | ~8 Tage                |
| 3 — Qualität      | 5–6    | Übersetzungs-Audit, Pluralisierung, Eval-Framework, Hardening | ~10 Tage + ext. Review |
| 4 — Skalierung    | 7–8    | Sprachspezifische Prompts, A/B-Testing, Locale-Varianten, ICU | ~10 Tage               |
| 5 — Polishing     | 9+     | RTL-Tests, Übersetzer-Kontext, Fallback-Ketten                | ~4 Tage + laufend      |

**Gesamt: ~35 Dev-Tage**, verteilt über 9+ Sprints, parallelisierbar mit Feature-Arbeit.

---

## Abhängigkeitsgraph

```
1.1 CI-Check ──────────────────────┐
1.2 Forbidden-Patterns auslagern   │
1.3 Prompt-Doku ──────┐            │
1.4 Prompt-Changelog   │            │
                       ▼            ▼
                 2.1 Prompt-Registry    2.2 TMS ──────── 2.3 Namespaces
                   │    │                  │    │
                   │    │                  │    ▼
                   │    ▼                  │  3.1 Übersetzungs-Audit
                   │  2.4 Token-Monitoring │    │
                   │    │                  │    ▼
                   ▼    ▼                  │  3.2 Pluralisierung
                 3.3 Eval-Framework        │
                   │                       │
          ┌────────┼───────────┐           │
          ▼        ▼           ▼           ▼
     3.4 Hardening  4.1 Sprachprompts   4.3 Locale-Varianten
                      │                    │
                      ▼                    ▼
                 4.2 A/B-Testing      4.4 ICU Eval
                                           │
                                           ▼
                                    5.1–5.3 Polishing
```

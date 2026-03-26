# Architecture Decision Records — Der Dritte

## Übersicht

Dieses Verzeichnis dokumentiert wichtige Architektur-Entscheidungen für der Dritte Mediation Engine.

Jede ADR folgt dem [Akoken ADR Format](https://adr.github.io/): **Kontext → Entscheidung → Konsequenzen**.

---

## ADRs

| ADR                                           | Titel                                                          | Status     |
| --------------------------------------------- | -------------------------------------------------------------- | ---------- |
| [ADR-001](ADR-001-async-as-default.md)        | Async-as-Default ab mittlerer Intensität                       | Akzeptiert |
| [ADR-002](ADR-002-essenz-sichtbarkeit-rls.md) | Essenz-Sichtbarkeit per RLS statt App-Logik                    | Akzeptiert |
| [ADR-003](ADR-003-deep-process-hold.md)       | Deep-Process-Hold statt sofortiger Verdichtung                 | Akzeptiert |
| [ADR-004](ADR-004-shielded-async.md)          | Shielded Async als Feature innerhalb Async statt eigener Route | Akzeptiert |
| [ADR-005](ADR-005-kein-ml-klassifikator.md)   | Kein ML-Klassifikator für Konflikttyp-Framing                  | Akzeptiert |
| [ADR-006](ADR-006-anti-symmetrie.md)          | Anti-Symmetrie-Prinzip                                         | Akzeptiert |

---

## Kurzbeschreibungen

### ADR-001: Async-as-Default ab mittlerer Intensität

Konflikte mit mittlerer bis hoher Intensität werden in den asynchronen Modus geleitet, damit Teilnehmer Zeit zur Verarbeitung emotionaler Reaktionen und zur Formulierung echter Bedürfnisse haben.

### ADR-002: Essenz-Sichtbarkeit per RLS statt App-Logik

Sensible Essenz-Daten (Gefühle, Bedürfnisse, Vertrauensbruch-Signale) werden via PostgreSQL Row-Level Security geschützt, nicht durch App-seitige Filterung.

### ADR-003: Deep-Process-Hold statt sofortiger Verdichtung

Wenn tiefe emotionale Prozesse erkannt werden (Vertrauensbruch, Scham), wird in der privaten Phase pausiert, bis mindestens 4 User-Nachrichten gesammelt sind, statt früh zu verdichten.

### ADR-004: Shielded Async als Feature innerhalb Async statt eigener Route

Asymmetrische Schirm-Logik wird als Filter im ASYNC_SHARED Modus implementiert, nicht als separater TransitionMode, um Router-Komplexität zu reduzieren.

### ADR-005: Kein ML-Klassifikator für Konflikttyp-Framing

Konflikttyp-Erkennung nutzt Regex-Pattern und Essence-Heuristiken statt trainierter ML-Modelle, um Transparenz, Determinismus und Debuggability zu bewahren.

### ADR-006: Anti-Symmetrie-Prinzip

Klassische symmetrische Mediation wird bei Machtungleichgewicht (Mobbing, finanzielle Kontrolle, Isolation) nicht durchgesetzt. Stattdessen schützt der Dritte die verletzliche Partei durch asymmetrische Visibility und aktive Deeskalation.

---

## Wie neue ADRs schreiben

1. **Neue Datei erstellen:** `ADR-NNN-kebab-case-title.md`
2. **Format verwenden:**

   ```markdown
   # ADR-NNN: [Titel]

   **Status:** Ausstehend|Akzeptiert|Deprecated
   **Datum:** YYYY-MM-DD

   ## Kontext

   (Warum stand diese Entscheidung an?)

   ## Entscheidung

   (Was wurde entschieden?)

   ## Konsequenzen

   ### Positiv

   (Benefits)

   ### Negativ

   (Risks/Trade-offs)

   ## Betroffene Dateien

   (Welche Dateien implementieren diese Entscheidung?)
   ```

3. **README.md aktualisieren:** neue Zeile in Tabelle + Kurzbeschreibung

---

## Kontextueller Überblick

Der Dritte ist ein KI-gestütztes Mediationssystem mit folgenden Kernprinzipien:

- **Schrittweise Verarbeitung:** Private Intake → Prepare Shared → Shared Bridge
- **Intensitäts-responsive:** Niedriger Konflikt → Live; Mittler+ → Async
- **Asymmetrie-bewusst:** Erkennung von Machtungleichgewicht und sichere Handhabung
- **Multisprachig & Cross-kulturell:** 21+ Sprachen, kulturelle Pattern-Anpassung
- **Sicherheits-first:** RLS-Enforcement, Schirm-Logik, Trauma-informed practices

Diese ADRs dokumentieren, wie diese Prinzipien in konkrete architektur-Entscheidungen münden.

---

## Kontakt & Änderungen

Für Fragen, Diskussionen oder vorgeschlagene Änderungen kontakt das Mediation Team oder erstelle ein GitHub Issue mit Label `[architecture]`.

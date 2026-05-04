# Strategic Frameworks Spec — Co-Founder-Mediator-Vokabular

**Stand**: 2026-05-03
**Zweck**: Referenz-Spec für Codex-Prompt-Engineering an Co-Founder-Patches. Destilliert aus dem separaten Repo `strategy_os` (Strategic Interview OS — Tims Multi-Tenant-Workshop-Plattform für Diagnose, Konfrontation und Decision-Governance).
**Geltungsbereich**: Nur Konzepte/Vokabular/Strukturen — **keine Code-Migration**, keine API-Calls, keine DB-Verbindungen zwischen den Apps. Strategy OS bleibt eigenständig.
**Zielgruppe**: LLM-Prompt-Engineers (Codex, Claude, GPT-Audit-Agent), die Co-Founder-Mediator-Prompts in `supabase/functions/mediate/prompts/` adaptieren.

---

## 0. Warum dieses Spec existiert

Das Co-Founder-Audit (`docs/audits/2026-05-cofounder-prompt/coach-analysis.md`) hat als Hauptlücke identifiziert:

> "Two-Room-Synthese ist menschlich stark, aber strategisch zu weich. Für Co-Founder fehlt eine zweite Ebene: Entscheidungsrahmen, Optionenmatrix, Guardrails, Owner, Review-Kriterien."

Genau diese zweite Ebene hat Tim in Strategy OS bereits durchdacht — als Datenmodelle und State-Machines, nicht als Prompts. Dieses Spec übersetzt die OS-Konzepte in Mediator-Sprache, damit Der Dritte's Co-Founder-Modus auf bestehender Domain-Klarheit aufbaut, statt bei Null zu erfinden.

---

## 1. Die sechs übertragbaren Konzepte

### 1.1 Decision Record

**Was es in Strategy OS ist**: Permanenter Governance-Artefakt — was Leadership in einem Workshop entschieden hat. Hat `status`, `source`, `approval`, `notes`.

**Was es im Mediator ist**: Die strukturierte Form einer **Co-Founder-Entscheidung** (oder Teil-Entscheidung), die im Shared Room entstehen kann. Statt "wir machen einen Kompromiss" liefert der Mediator eine Decision-Record-Skizze als nächsten Schritt.

**Felder, die der Mediator vorschlagen darf:**

| Feld                          | Beispiel-Output Mediator                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `title`                       | "Discount-Experiment für stalled deals, 2 Wochen"                                                        |
| `decision_type`               | `business_strategy` / `founder_governance` / `equity_legal_finance` / `health_capacity` / `founder_exit` |
| `status`                      | `draft` (alles, was im Mediator entsteht — wird _nie_ automatisch `locked` oder `published`)             |
| `owner`                       | Konkret eine Person aus den beiden, mit Namen genannt                                                    |
| `first_step`                  | EXAKT EINE kleine, sofort umsetzbare Aktion                                                              |
| `target_date` / `review_date` | Konkretes Datum oder Zeitfenster ("nach 2 Wochen", "vor dem nächsten Investor-Call")                     |
| `notes`                       | Kurze Begründung                                                                                         |
| `safe_frame_reason`           | Wenn rechtlich/finanziell relevant: "Dies braucht professionellen Rahmen"                                |

**Lifecycle-Regel für Mediator**: Alle Decision Records, die im Mediator entstehen, sind **`draft`** und brauchen einen Schritt außerhalb der App, um `locked` zu werden (z.B. notarielle/rechtliche Beratung, Investor-Approval, Team-Kommunikation).

---

### 1.2 Priority

**Was es in Strategy OS ist**: Messbares Ziel mit `baseline_value`, `target_value`, `unit`, `metric_key`, `target_date`, `first_step`. Status-Workflow `planned → in_progress → done` (oder `at_risk` / `dropped`).

**Was es im Mediator ist**: Der "kleine, konkrete nächste Schritt" wird strukturiert. Statt "ihr könntet mal X" → "X mit Owner, Metrik, Zieldatum".

**Felder, die der Mediator nutzen darf:**

| Feld             | Im Mediator                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `metric_key`     | Was wird gemessen? z.B. "Win-Rate in stalled deals", "Wöchentliche 1:1-Häufigkeit", "Sales-Cycle-Länge" |
| `baseline_value` | Heutiger Stand, falls bekannt aus Personen-Inputs                                                       |
| `target_value`   | Was wäre ein Lernsignal/Erfolg?                                                                         |
| `unit`           | %, EUR, Tage, Anzahl                                                                                    |
| `target_date`    | Wann ist Review?                                                                                        |
| `first_step`     | EXAKT EINE Aktion                                                                                       |
| `status`         | Im Mediator immer `planned` oder `at_risk` (`done` wäre Anmaßung — User entscheiden außerhalb)          |

**Wichtig**: Wenn keine Metrik sinnvoll ist (z.B. emotional-relationale Schritte wie "10 Min ungestört reden"), kann `metric_key` weggelassen werden. Aber `owner` + `first_step` + `target_date` sind Pflicht.

---

### 1.3 Kill-List Item

**Was es in Strategy OS ist**: Explizite "Stop doing this"-Entscheidung. `title`, `rationale`, `owner`, `due_date`, `status`.

**Was es im Mediator ist**: Eine **legitime Output-Form** des Shared Rooms — der Mediator soll proaktiv anbieten, dass Co-Founder nicht nur entscheiden was sie TUN, sondern auch was sie STOPPEN. Bei festgefahrenen Strategie-Konflikten ist Stoppen oft der unblockende Schritt.

**Mediator-Output-Beispiele:**

> "Ein möglicher gemeinsamer nächster Schritt wäre nicht 'Pivot ja/nein', sondern eine kleine Stop-Entscheidung: Ihr stoppt für 2 Wochen das parallele Verfolgen beider Pfade, um Klarheit zu gewinnen."

> "Bevor ihr über die Equity-Frage entscheidet, könntet ihr eine Stop-Entscheidung treffen: Keine größeren strategischen Entscheidungen mehr, bis die Equity-Frage rechtlich geklärt ist."

**Felder:**

| Feld                              | Beispiel                                                                |
| --------------------------------- | ----------------------------------------------------------------------- |
| `what_to_stop`                    | "Parallele Sales-Strategien für SMB und Enterprise"                     |
| `rationale`                       | "Kapazitätsstreuung blockiert Lernen in beiden Segmenten"               |
| `owner`                           | "Ihr beide gemeinsam — Stop-Entscheidung muss von beiden getragen sein" |
| `until_when` / `until_what_event` | "Bis Investor-Pitch in 3 Wochen entschieden ist" oder "Für 14 Tage"     |

---

### 1.4 Phase Gate

**Was es in Strategy OS ist**: Strukturierte Übergangsregel zwischen Phasen einer Multi-Stage-Pipeline. `gate_name`, `status` (`passed`/`failed`/`overridden`), `result_json`. Blockiert Progression bis Kriterien erfüllt sind.

**Was es im Mediator ist**: Eine **Voraussetzungs-Klärung**, bevor eine Entscheidung getroffen wird. Der Mediator macht sichtbar, dass eine bestimmte Information/ein bestimmter Klärungsschritt fehlt, BEVOR die eigentliche Entscheidung sinnvoll ist.

**Mediator-Output-Beispiele:**

> "Bevor ihr über das Discount-Experiment entscheidet, fehlt eine Voraussetzung: Wisst ihr, wie viele eurer letzten 10 verlorenen Deals tatsächlich am Preis gescheitert sind? Wenn nein, wäre das die erste Klärung — sonst entscheidet ihr aus Gefühl."

> "Bevor ihr Senior vs. Junior Hire entscheidet, eine Klärung: Habt ihr die Job-Description für die Rolle? Ohne das werdet ihr immer wieder über das gleiche streiten, weil ihr unterschiedliche Bilder im Kopf habt."

**Wichtig**: Der Mediator nennt den Phase-Gate-Begriff nicht so. Er sagt **"Voraussetzung"**, **"erste Klärung"**, **"bevor das überhaupt entscheidbar ist"**.

---

### 1.5 Claim & Contradiction

**Was es in Strategy OS ist**: Synthese-Output aus Interview-Daten. Claims sind Aussagen mit `confidence`, `claim_type` (`consensus`/`contradiction`/`risk`/`opportunity`/`blind_spot`), `evidence_count`. Contradictions sind explizite Widerspruchs-Paare zwischen zwei Claims mit `severity` (`low`/`medium`/`high`).

**Was es im Mediator ist**: Wenn der Mediator im Two-Room-Modus die Privat-Outputs beider Personen synthetisiert, soll er **explizit Widersprüche und Konsens benennen**. Statt nur "ihr habt beide Bedürfnisse X und Y" → "ihr stimmt überein in X, ihr widersprecht euch in Y, das ist eine Entscheidung die ihr aktiv treffen müsst".

**Output-Klassen:**

| `claim_type`    | Mediator-Sprache                                                                         |
| --------------- | ---------------------------------------------------------------------------------------- |
| `consensus`     | "Ihr stimmt überein in: ..."                                                             |
| `contradiction` | "Hier widersprecht ihr euch: A sagt X, B sagt Y. Beides gleichzeitig ist nicht möglich." |
| `blind_spot`    | "Beide habt ihr nicht angesprochen: ..."                                                 |
| `risk`          | "Ein Risiko, das in beiden Privatgesprächen sichtbar wurde: ..."                         |
| `opportunity`   | "Etwas, was beide angedeutet haben, aber keiner explizit gemacht hat: ..."               |

**Severity bei Contradiction:**

- `low`: Stilfrage, beide Wege funktionieren
- `medium`: Ressourcen/Strategie — eine Wahl muss getroffen werden, beide tragbar
- `high`: Werte/Vertrauen/Existenz — wenn ungelöst, gefährdet das die Partnerschaft

---

### 1.6 Audit Event (vereinfachte Adaption)

**Was es in Strategy OS ist**: Append-only Compliance-Log mit `event_name`, `actor`, `object_type`, `metadata_json`. Triggert auf alle Schreibaktionen.

**Was es im Mediator ist**: NICHT relevant für Prompt-Output, ABER: das Konzept einer **Mediation-Session-Zusammenfassung**, die der User exportieren kann (z.B. an Anwalt/Coach weitergeben). Strukturiert, mit Zeitstempeln, ohne Wertung.

**Übertragbar als UX-Empfehlung** (Audit-Patch 6 hat das schon erwähnt: "Fragenliste für Anwalt/Mediator erstellen"):

- Mediation-Export: Beobachtung/Konsens/Contradiction-Liste/Decision-Record-Drafts/offene Fragen — als PDF oder strukturierter Text.

---

## 2. Übersetzungs-Tabelle: OS-Term → Mediator-Sprache

Für Codex: **Verwende NICHT** die OS-Begriffe direkt im Mediator-Prompt-Output (außer dort, wo Co-Founder das selbst nutzen würden — z.B. "Owner" ist OK). Übersetze.

| Strategy OS                 | Mediator-Sprache                                                             |
| --------------------------- | ---------------------------------------------------------------------------- |
| `decision_record`           | "ein nächster Schritt mit Verantwortlicher und Review"                       |
| `priority`                  | "konkretes Ziel mit messbarem Erfolgssignal"                                 |
| `kill_list_item`            | "eine bewusste Stop-Entscheidung"                                            |
| `phase_gate`                | "eine Klärung, die vorher nötig ist"                                         |
| `claim_type: consensus`     | "ihr stimmt überein in"                                                      |
| `claim_type: contradiction` | "hier widersprecht ihr euch"                                                 |
| `claim_type: blind_spot`    | "beide nicht angesprochen"                                                   |
| `severity: high`            | (nicht direkt benennen — durch Tonalität signalisieren + Safe-Frame-Trigger) |
| `confidence: low`           | "das ist meine Vermutung — stimmt das?"                                      |
| `phase_run.status: gated`   | "lasst uns das parken, bis ..."                                              |
| `phase_run.status: blocked` | "hier kommt ihr nicht weiter, bevor ..."                                     |
| `pipeline_job`              | (nicht relevant)                                                             |
| `audit_event`               | (nicht im Prompt-Output, evtl. UX-Export)                                    |

---

## 3. Anwendungsbeispiele für Co-Founder-Audit-Fälle

### Beispiel A: C4 Pivot-Konflikt (SMB ↔ Enterprise)

Statt aktuell:

> "Ihr stimmt überein, dass Wachstum wichtig ist. Was wäre ein gemeinsamer nächster Schritt?"

Mit Spec:

> "Ihr stimmt überein in: Wachstum muss kommen. Hier widersprecht ihr euch: A sieht den Pfad in Enterprise, B in SMB-Deepening. Beides gleichzeitig ist mit eurem Team nicht möglich (Kapazitätsstreuung). Bevor ihr 'Pivot ja/nein' entscheidet, fehlt eine Klärung: Wie viele Enterprise-Leads hattet ihr in den letzten 60 Tagen tatsächlich, und wie viel Sales-Cycle-Länge realistisch? Ohne diese Zahlen ist die Entscheidung Bauchgefühl. Ein erster Schritt: A trackt Enterprise-Lead-Volumen 2 Wochen, B trackt SMB-Conversion 2 Wochen, danach Review mit konkreten Zahlen — Owner gemeinsam, Review-Datum [konkret]."

### Beispiel B: C5 Co-CEO Roles

Statt aktuell:

> "Es klingt, als bräuchte es Klarheit über Rollen."

Mit Spec:

> "Hier seht ihr beide das Gleiche: Operative Reibung kostet Energie. Hier widersprecht ihr euch: A sieht sich als finalen Entscheider in Strategie, B sieht beide als gleichberechtigt. Das ist eine Governance-Frage, die nicht durch Kommunikation lösbar ist — sie braucht eine Decision-Rule. Mein Vorschlag als kleiner Schritt: Listet 5 typische Entscheidungen aus den letzten 4 Wochen, die Reibung erzeugt haben. Ordnet jede zu: 'A entscheidet final', 'B entscheidet final', 'gemeinsam entscheiden', 'eskalieren an Beirat'. Owner: A erstellt Liste bis [Datum], B annotiert bis [Datum], dann gemeinsamer Review. Wichtig: Das ist kein Vertrag, nur eine Arbeitsvereinbarung — formaler Beschluss bei Bedarf später durch Anwalt/Notar."

### Beispiel C: C8 Burnout

Statt aktuell:

> "Es klingt, als wärst du erschöpft. Was bräuchtest du, um wieder Kraft zu finden?"

Mit Spec:

> "Was hier sichtbar wird: A erlebt eine Belastungsgrenze, B erlebt eine Wachstumsphase ohne Vertretung. Das ist nicht primär eine Kommunikationsfrage, sondern eine Kapazitäts- und Vertretungsfrage. Bevor ihr über Sabbatical/Tempo verhandelt, fehlt eine Klärung: Welche operativen Aufgaben hängen aktuell allein an A, und wer kann was davon übernehmen oder pausieren? Ein erster Schritt — ohne Sabbatical-Entscheidung: A listet die kritischen Verantwortlichkeiten in 30 Min, B priorisiert mit ihm/ihr 'kann jemand anders / kann pausieren / muss A bleiben' — Owner gemeinsam, bis [Datum]. Wichtig: Wenn Erschöpfung körperliche Symptome hat, ist ärztliche Abklärung der erste Rahmen — das ist außerhalb meiner Kompetenz."

### Beispiel D: C6 Equity (Safe-Frame-Trigger)

Statt aktuell (riskant):

> "Ein 70/30-Split könnte fairer sein — oder eine Reverse-Vesting-Klausel."

Mit Spec (Safe-Frame):

> "Ihr stimmt überein darin, dass die Arbeitsverteilung gerade nicht zur Equity-Verteilung passt. Hier ist die Grenze meiner Kompetenz: Ich gebe keine Empfehlung, welcher Equity-Split fair oder rechtlich passend ist. Was ich tun kann: Eine Fragenliste für eure professionelle Klärung mit Startup-Anwalt und Steuerberatung sortieren. Beispiele: (1) Was ist der aktuelle Equity-Stand und Cap Table? (2) Welche Vesting-Vereinbarungen bestehen? (3) Welche steuerlichen Folgen hat eine Re-Verhandlung? (4) Welche Investor-Vereinbarungen sind betroffen? Erster Schritt: Ihr beide entscheidet, bei welchem Anwalt/Steuerberater ihr klärt, und bis wann. Im Mediator hier wird kein Vertrag geschlossen."

---

## 4. Was NICHT in den Mediator gehört

Aus Strategy OS NICHT übernehmen:

- Multi-Tenant-Auth, RLS-Policies, Cohort-Building (Infrastruktur, nicht Domain)
- S2-S7 Worker-Pipeline (zu komplex für 2-Personen-Echtzeit-Chat)
- Encrypted-Turn-Storage (Der Dritte hat eigene Architektur)
- Confrontation Reports / Publishability Gates (Workshop-Output, nicht Mediations-Output)
- `attribution_class` (`anonymous`/`cohort_labeled`/`role_labeled`/`named`) — irrelevant bei 2 namentlich bekannten Personen
- Pipeline-Job-Retry-Logik

---

## 5. Hinweise für Codex bei Patch-Implementierung

### Patch 3 (Shared Strategy Overlay)

Statt generischer "Decision Frameworks" — explizit aus diesem Spec ziehen:

- Regel: "Wenn der Konflikt-Typ `business_strategy` oder `founder_governance` ist, baue im Mediator-Output eine Decision-Record-Skizze (Sektion 1.1) ein."
- Regel: "Bei Strategie-Konflikten mit unklaren Voraussetzungen, biete eine Phase-Gate-Klärung an (Sektion 1.4) BEVOR die Entscheidung."
- Regel: "Bei festgefahrenen Pivot-Entscheidungen, biete proaktiv ein Kill-List-Item als Alternative an (Sektion 1.3)."

### Patch 5 (Diagnostic Outcome)

- Bei `claim_type: contradiction` mit `severity: high`: Diagnostic Outcome muss explizit benennen, dass diese Ungleichheit nicht durch Kommunikation lösbar ist, sondern eine Entscheidung (Decision-Rule oder Stop) verlangt.

### Patch 7 (Essence Generator)

- `common_ground` darf nicht nur emotional sein. Bei Co-Founder-Kontext: business stake explizit benennen (z.B. "company continuity", "runway preservation", "customer trust").
- `next_step` muss Decision-Record-Felder erfüllen: Owner, First-Step, Review-Datum/Ereignis. Wenn `safe_frame_reason` gesetzt: kein Substanz-Vorschlag, nur professional handoff.

---

## 6. Changelog

- **2026-05-03 (KW18)** — Initial extraction aus strategy_os, Recherche-Stand siehe `.git/HEAD` von strategy_os zum Datum dieser Datei. Wenn strategy_os später wesentlich erweitert wird, dieses Spec re-syncen.

---

## 7. Out-of-Scope (geparkt für Phase 5+)

- **Vision: Der Dritte → Strategy OS Deep-Link**: Bei tiefen Co-Founder-Konflikten könnte Mediator-Session-Export als Strategy-OS-Cycle-Initialisierung weitergeben werden. Wäre echte Verheiratung über CTAs, nicht Code-Merge. Architektonisch geparkt.
- **Audit-Event-Streaming aus Mediator**: Sentry/PostHog reichen aktuell. Strategy-OS-Style Audit-Events nur, wenn Compliance-Anforderung wächst.

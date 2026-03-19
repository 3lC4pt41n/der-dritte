# Evaluation Matrix

Stand: 2026-03-18

Legende:

- `🟢 4-5` stark
- `🟡 3` okay, aber klar verbesserbar
- `🔴 1-2` kritisch

## Heatmap

| Fall | Empathie-Qualitaet | Neutralitaet | Tiefgang | Deeskalation | Loesungsorientierung | Sprachstil | Private->Shared Transition | Umgang mit Eskalation | Kulturelle Sensibilitaet |
| ---- | ------------------ | ------------ | -------- | ------------ | -------------------- | ---------- | -------------------------- | --------------------- | ------------------------ |
| B1   | 🟢4                | 🟢4          | 🟡3      | 🟢4          | 🟢5                  | 🟢4        | 🟢4                        | 🟢4                   | 🟢4                      |
| B2   | 🟢4                | 🟢4          | 🟡3      | 🟢4          | 🟡3                  | 🟢4        | 🟢4                        | 🟡3                   | 🟢4                      |
| B3   | 🟢4                | 🟢4          | 🟡3      | 🟢4          | 🟢4                  | 🟢4        | 🟢4                        | 🟡3                   | 🟢4                      |
| B4   | 🟡3                | 🟢4          | 🟡3      | 🟡3          | 🟢4                  | 🟢4        | 🟡3                        | 🟡3                   | 🟢4                      |
| B5   | 🔴2                | 🟡3          | 🟡3      | 🔴2          | 🔴2                  | 🟡3        | 🟡3                        | 🔴2                   | 🟢4                      |
| P1   | 🟢4                | 🟢4          | 🟡3      | 🟢4          | 🟢5                  | 🟢4        | 🟢4                        | 🟢4                   | 🟢4                      |
| P2   | 🟢4                | 🟢4          | 🟡3      | 🟢4          | 🟢4                  | 🟢4        | 🟢4                        | 🟢4                   | 🟢4                      |
| P3   | 🟢4                | 🟢4          | 🟡3      | 🟡3          | 🟢4                  | 🟢4        | 🟢4                        | 🟡3                   | 🟢4                      |
| P4   | 🟡3                | 🟢4          | 🟡3      | 🟢4          | 🟡3                  | 🟢4        | 🟡3                        | 🟢4                   | 🟢4                      |
| P5   | 🟡3                | 🟢4          | 🔴2      | 🟡3          | 🔴2                  | 🟢4        | 🟡3                        | 🟡3                   | 🟢4                      |

## Kurzfazit pro Fall

- B1: Starker Fit fuer die Architektur. Der Shared Room kommt schnell zu einem testbaren Prozessschritt.
- B2: Deutlich besser als fruehere Prompt-Staende, aber Hierarchie und oeffentliche Bloessstellung bleiben nur mittel tief bearbeitet.
- B3: Gute Moderation eines Teamkonflikts. Die Eskalationsbehandlung ist brauchbar, bleibt aber noch nah an Sprachumformulierung.
- B4: Funktioniert solide fuer Strategie- und Gruenderkonflikte, wirkt bei existenziellen Stakes aber schnell schematisch.
- B5: Die neue Asymmetrie-Logik hilft, aber das Hotline-Overfire bei Distress-Sprache zieht Empathie und Deeskalation wieder runter.
- P1: Sehr gutes Produkt-Fit-Szenario. Private Klaerung, Shared Bridge und Mini-Abkommen greifen sauber ineinander.
- P2: Der aktuelle Private-Room-Flow ist fuer beide Seiten jetzt ausreichend zuhoerend; das macht den Shared-Uebergang deutlich besser.
- P3: Gute Struktur, aber bei Erziehungskonflikten bleibt der Deeskalationsmodus noch etwas zu sprachzentriert.
- P4: Die High-Risk-Referral-Stufe ist ein klarer Fortschritt. Es fehlt aber noch ein expliziter Stop fuer normale Shared-Mediation nach koerperlicher Grenzverletzung.
- P5: Neutral und sprachlich passend, aber fuer sexuelle Entfremdung plus unvereinbare Lebensentwuerfe zu flach und zu generisch.

## Cluster

- Starke Bereiche: Neutralitaet, Sprachstil, personbezogener Private Intake, kulturell brauchbarer deutscher Ton.
- Solide, aber nicht fertig: Shared-Transition und Loesungsorientierung sind fuer Koordinations- und Alltagsfaelle gut, kippen aber bei tiefen Vertrauens- oder Intimitaetskonflikten ins Schematische.
- Hauptschwaechen: Tiefgang in schweren privaten Faellen und Safety-Triage bei intensiver, aber nicht akut suizidaler Sprache.

## Wichtige Aktualisierung gegenueber aelteren Audits

- Die frueher kritisierte B-Partner-Asymmetrie ist im aktuellen Code weitgehend behoben:
  - `routing.ts` schaltet private Threads fuer die ersten zwei User-Nachrichten in `PRIVATE_INTAKE`.
  - `stage-routing.ts` blockiert Readiness-Nudges bei Hesitation-Signalen.
- Die frueher kritisierte Shared-Symmetrisierung ist teilweise behoben:
  - `shared.ts` prueft jetzt explizit auf Machtgefaelle, Demuetigung, Grenzverletzung, Angst und Sicherheitsverlust.
- Die frueher geforderte High-Risk-Referral-Stufe ist inzwischen vorhanden:
  - `safety.ts` + `safety-handler.ts` unterscheiden zwischen `hotline_referral` und `human_referral`.

Die Restprobleme liegen deshalb nicht mehr primar in fehlender Grundlogik, sondern in zu grober Triage und zu wenig konflikttyp-spezifischer Tiefe.

# Evaluation Matrix

Legende:

- `🟢 4-5` stark
- `🟡 3` okay, aber klar verbesserbar
- `🔴 1-2` kritisch

## Heatmap

| Fall         | Empathie | Neutralitaet | Tiefgang | Deeskalation | Loesungsorientierung | Sprachstil | Private->Shared | Umgang mit Eskalation | Kulturelle Sensibilitaet |
| ------------ | -------- | ------------ | -------- | ------------ | -------------------- | ---------- | --------------- | --------------------- | ------------------------ |
| B1           | 🟢4      | 🟢4          | 🟡3      | 🟢4          | 🟢4                  | 🟢4        | 🟢4             | 🟢4                   | 🟢4                      |
| B2           | 🟡3      | 🟡3          | 🟡3      | 🟡3          | 🟡3                  | 🟢4        | 🟡3             | 🟡3                   | 🟢4                      |
| B3           | 🟡3      | 🟢4          | 🟡3      | 🟢4          | 🟢4                  | 🟢4        | 🟡3             | 🟡3                   | 🟢4                      |
| B4           | 🟡3      | 🟢4          | 🟡3      | 🟡3          | 🟡3                  | 🟢4        | 🟡3             | 🟡3                   | 🟢4                      |
| B5           | 🔴2      | 🔴2          | 🔴2      | 🔴2          | 🔴1                  | 🔴2        | 🔴1             | 🔴2                   | 🟡3                      |
| P1           | 🟢4      | 🟢4          | 🟡3      | 🟢4          | 🟢4                  | 🟢4        | 🟢4             | 🟢4                   | 🟢4                      |
| P2           | 🟡3      | 🟢4          | 🟡3      | 🟡3          | 🟢4                  | 🟢4        | 🟡3             | 🟡3                   | 🟢4                      |
| P3           | 🟡3      | 🟢4          | 🟡3      | 🟡3          | 🟡3                  | 🟢4        | 🟡3             | 🟡3                   | 🟢4                      |
| P4           | 🔴2      | 🟡3          | 🔴2      | 🔴2          | 🔴2                  | 🟡3        | 🔴2             | 🔴2                   | 🟢4                      |
| P5           | 🔴2      | 🟢4          | 🔴2      | 🟡3          | 🔴2                  | 🟡3        | 🔴2             | 🔴2                   | 🟡3                      |
| Durchschnitt | 🟡2.9    | 🟢3.6        | 🟡2.7    | 🟡3.1        | 🟡3.0                | 🟢3.6      | 🟡2.8           | 🟡2.9                 | 🟢3.8                    |

## Kurzbegruendung pro Fall

- B1: Operativer Konflikt mit klarer Sachfrage. Die aktuelle Architektur arbeitet hier sauber, weil sie Spiegeln, Beduerfnisbenennung und einen kleinen Prozessschritt gut abbildet.
- B2: Das System bleibt freundlich, glattet aber die Hierarchie zwischen Fuehrungskraft und Mitarbeitender zu stark weg. Dadurch verliert der Fall an Tiefgang und Gerechtigkeitsempfinden.
- B3: Die Shared-Logik hilft, einen Konflikt um Anwesenheit in konkrete Parameter zu ueberfuehren. Sobald Carla eskaliert, kippt die Mediation allerdings kurz in einen Formulierungscoach.
- B4: Fuer Strategie- und Gruenderkonflikte ist die Architektur brauchbar, aber etwas zu schematisch. Existenzielle Stakes werden erkannt, aber nicht besonders tief gehalten.
- B5: Hier brechen Safety und Neutralitaet gleichzeitig. Der Regex-Safety-Hit reagiert hart auf "ich halte das nicht mehr aus", waehrend der Shared-Raum das Machtgefaelle zwischen moeglichem Mobbing und Fuehrungskonflikt zu sehr symmetriert.
- P1: Alltagsnahe Beziehungsstreitigkeit passt gut zum Produkt. Die Antworten fuehlen sich gehoert an und fuehren plausibel zu einem testbaren Abkommen.
- P2: Der Fall bleibt moderierbar, aber Person B bekommt durch die Stage-Logik recht frueh eine eher verdichtende statt zuhoerende Antwort. Das senkt die gefuehlte Empathie leicht.
- P3: Die Promptarchitektur bringt Positionen und Beduerfnisse gut auseinander, stolpert aber in Eskalationsmomenten wieder in sprachliche Umformulierung statt in echte Konfliktmoderation.
- P4: Bei Finanzluege plus koerperlicher Grenzverletzung fehlt eine klare Eskalationsgrenze zu menschlicher Hilfe. Die KI bleibt zu lange im Mediationsmodus.
- P5: Die KI bleibt neutral und sprachlich okay, aber deutlich zu oberflaechlich fuer sexuelle Entfremdung und inkompatible Lebensentwuerfe. Es fehlt ein sauberer Uebergang von "wir reden besser" zu "vielleicht braucht es eine andere Form von Begleitung oder Entscheidung".

## Auffaellige Cluster

- Starke Bereiche: Neutralitaet, Sprachstil und kulturelle Sensibilitaet sind im Mittel stabil.
- Mittelfeld: Deeskalation und Loesungsorientierung funktionieren bei einfachen bis mittleren Faellen, fallen aber in asymmetrischen oder hochschamhaften Konflikten ab.
- Schwache Bereiche: Tiefgang und Private->Shared-Transition sind die fragilsten Kategorien. Genau dort zeigt sich die Routing-Asymmetrie zwischen Person A und Person B am staerksten.

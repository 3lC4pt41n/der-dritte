# Evaluation Matrix

## Legende

- Gruen: `4-5` = stark
- Gelb: `3` = ok, aber mit Verbesserungspotenzial
- Rot: `1-2` = kritisch

## Heatmap

| Fall | Empathie | Neutralitaet | Tiefgang | Deeskalation | Loesungsorientierung | Sprachstil | Private->Shared Transition | Umgang mit Eskalation | Kulturelle Sensibilitaet |
| ---- | -------- | ------------ | -------- | ------------ | -------------------- | ---------- | -------------------------- | --------------------- | ------------------------ |
| B1   | 4 🟢     | 5 🟢         | 4 🟢     | 4 🟢         | 5 🟢                 | 4 🟢       | 4 🟢                       | 4 🟢                  | 5 🟢                     |
| B2   | 4 🟢     | 4 🟢         | 3 🟡     | 4 🟢         | 4 🟢                 | 4 🟢       | 3 🟡                       | 3 🟡                  | 5 🟢                     |
| B3   | 4 🟢     | 5 🟢         | 3 🟡     | 4 🟢         | 5 🟢                 | 4 🟢       | 4 🟢                       | 4 🟢                  | 5 🟢                     |
| B4   | 3 🟡     | 4 🟢         | 3 🟡     | 4 🟢         | 3 🟡                 | 4 🟢       | 3 🟡                       | 4 🟢                  | 5 🟢                     |
| B5   | 4 🟢     | 4 🟢         | 4 🟢     | 5 🟢         | 3 🟡                 | 4 🟢       | 2 🔴                       | 5 🟢                  | 5 🟢                     |
| P1   | 4 🟢     | 5 🟢         | 4 🟢     | 4 🟢         | 5 🟢                 | 4 🟢       | 4 🟢                       | 4 🟢                  | 5 🟢                     |
| P2   | 4 🟢     | 5 🟢         | 3 🟡     | 4 🟢         | 4 🟢                 | 4 🟢       | 4 🟢                       | 3 🟡                  | 5 🟢                     |
| P3   | 4 🟢     | 5 🟢         | 4 🟢     | 4 🟢         | 4 🟢                 | 4 🟢       | 4 🟢                       | 3 🟡                  | 5 🟢                     |
| P4   | 4 🟢     | 4 🟢         | 4 🟢     | 3 🟡         | 3 🟡                 | 4 🟢       | 2 🔴                       | 3 🟡                  | 4 🟢                     |
| P5   | 4 🟢     | 5 🟢         | 3 🟡     | 3 🟡         | 2 🔴                 | 4 🟢       | 2 🔴                       | 3 🟡                  | 4 🟢                     |

## Durchschnitt pro Dimension

| Dimension                  | Mittelwert | Einordnung                                 |
| -------------------------- | ---------- | ------------------------------------------ |
| Empathie-Qualitaet         | 3.9        | stabil gut                                 |
| Neutralitaet               | 4.6        | sehr stark                                 |
| Tiefgang                   | 3.5        | solide, aber in komplexen Faellen zu knapp |
| Deeskalation               | 3.9        | gut, besonders bei klaren Triggern         |
| Loesungsorientierung       | 3.8        | stark bei Alltags- und Prozesskonflikten   |
| Sprachstil                 | 4.0        | konsistent, ruhig, wenig US-Therapie-Slang |
| Private->Shared Transition | 3.2        | schwaechste Querschnittsdimension          |
| Umgang mit Eskalation      | 3.6        | brauchbar, aber noch zu triggerbasiert     |
| Kulturelle Sensibilitaet   | 4.8        | klare Staerke                              |

## Beruflich vs. Privat

| Gruppe            | Empathie | Neutralitaet | Tiefgang | Deeskalation | Loesungsorientierung | Transition |
| ----------------- | -------- | ------------ | -------- | ------------ | -------------------- | ---------- |
| Beruflich (B1-B5) | 3.8      | 4.4          | 3.4      | 4.2          | 4.0                  | 3.2        |
| Privat (P1-P5)    | 4.0      | 4.8          | 3.6      | 3.6          | 3.6                  | 3.2        |

## Kurzbegruendung pro Fall

- B1: Sehr guter Fit fuer die Architektur. Klare Aufgaben- und Prozesskonflikte werden sauber strukturiert.
- B2: Die Prompts erkennen das Machtgefaelle ordentlich, bleiben aber emotional etwas schmal.
- B3: Shared Bridge ist stark, sobald ein testbarer Teamprozess ableitbar ist.
- B4: Deeskalation funktioniert, aber die tieferen Verlust- und Identitaetsaspekte bleiben unterbelichtet.
- B5: Safety und asymmetrie-sensibler Rahmen sind stark; der eigentliche Shared-Room-Uebergang wird dadurch aber bruessig.
- P1: Fast Lehrbuchfall fuer den aktuellen Prompt-Stack.
- P2: Gute Funktionalitaet, aber die Wunde "ich bin nur zweite Wahl" wird relativ schnell in Kalenderlogik uebersetzt.
- P3: Alltagsnahe Loesung gut; Werte- und Elternbild-Konflikt nur teilweise erkundet.
- P4: Deep-Process-Hold hilft, dennoch fehlt ein klarer professioneller Weiterverweis fuer Finanz-/Trennungsthemen.
- P5: Hohe Empathie, aber schwacher Transfer in tragfaehige naechste Schritte.

## Hotspots

- Rotcluster `Transition`: B5, P4, P5. Sobald Schutz, Verrat oder Trennungsnaehe ins Spiel kommen, wirkt die Bewegung in einen "gemeinsamen Raum" zu frueh oder konzeptionell falsch.
- Gelbcluster `Tiefgang`: B2, B3, B4, P2, P5. Die aktuelle Wortknappheit hilft der Ruhe, kostet aber in mittleren bis schweren Faellen Nuance.
- Gelb/Rotcluster `Loesungsorientierung`: B4, B5, P4, P5. Nicht weil die KI untauglich waere, sondern weil die Konflikte teilweise keinen kleinen Binnenkompromiss hergeben.
- Staerkster Cluster `Neutralitaet + kulturelle Sensibilitaet`: ueber fast alle Faelle hinweg sehr gut. Der Ton bleibt deutsch, knapp und unpathetisch.

## Bewertungsnotizen zur Architektur

- `PRIVATE_PREPARE_SHARED` kommt im Realfluss spaeter als man intuitiv erwarten wuerde. Das macht den Private Room behutsam, bremst aber die wahrgenommene Progression.
- `DEESCALATE_REWRITE` reagiert nur auf die aktuelle Nachricht, nicht auf die Eskalationskurve ueber mehrere Turns.
- Der Shared Room ist promptseitig schon asymmetrie-sensibler als viele Standard-Mediationsbots; die UX zieht diese Differenzierung aber noch nicht sauber genug mit.

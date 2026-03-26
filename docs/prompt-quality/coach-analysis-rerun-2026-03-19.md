# Coach Analysis - Re-Run

Stand: 2026-03-19

Basis:

- Re-Run in `docs/prompt-quality/simulation-results-rerun-2026-03-19.md`
- Delta-Matrix in `docs/prompt-quality/evaluation-matrix-rerun-2026-03-19.md`
- Baseline vom 2026-03-17

## 4.1 Pattern-Analyse

### Was sich systematisch verbessert hat

- **Der Private Room ist endlich personbezogen glaubwuerdig.** Die groesste Qualitaetssteigerung kommt nicht aus "schlaueren Saetzen", sondern aus dem Routing. Weil jede Person jetzt mindestens in ihre ersten zwei echten User-Nachrichten im `PRIVATE_INTAKE` bleibt und Partner-Faelle zusaetzlich ueber `minPrivateMessages` laenger gehalten werden, fuehlt sich der Start weniger asymmetrisch und weniger pushy an.
- **Schwere Themen werden nicht mehr so frueh in Readiness uebersetzt.** `DEEP_HOLD_TOPICS` plus `hasStableWindow` verhindern, dass Verrat, Scham, Intimitaet oder Trennungsnaehe nach einem einzelnen Klarheitssatz schon als "jetzt fuer Shared bereit" gelesen werden.
- **Asymmetrie ist im Shared Room sichtbar geworden.** Die neuen Shared-Regeln benoetigen keine falsche Ueberschneidung mehr, wenn Macht, Bloesstellung, Kontrolle oder dokumentierte Vorfaelle im Raum stehen. B2, B5 und P4 profitieren davon am deutlichsten.
- **Die Eskalationsbehandlung ist weniger mechanisch.** `buildDeescalateRewritePrompt()` prueft jetzt, ob bereits ein brauchbarer emotionaler Kern da ist. Dadurch kippt die Mediation seltener in Formulierungs-Coaching.
- **High-Risk-Faelle haben endlich eine mittlere Stufe zwischen Normalmodus und Hotline.** Genau das fehlte in der Baseline. B5 und P4 zeigen, dass diese Safety-Schicht realen Mehrwert bringt.
- **Partner-Konflikte werden jetzt standardmaessig asynchron gefuehrt.** Das senkt Tempo und Reibung. In P1-P3 fuehlt sich das weniger spektakulaer, aber deutlich robuster an.

### Wo die Architektur weiterhin schwach bleibt

- **High-Risk-Referral wird noch nicht hart genug persistiert.** Der Safety-Handler schreibt eine gute Grenzbotschaft, aber er setzt den Raum nicht auf `SAFE_FRAME_REFERRAL`, schliesst ihn nicht und blockiert den Shared Room nicht dauerhaft. Das heisst: Wenn Nutzende nach der Warnung trotzdem weiterschreiben, kann die App in normale Flows zurueckrutschen. Fachlich ist das die groesste verbliebene Luecke.
- **Safety und Transition-Gate reden noch nicht vollstaendig dieselbe Sprache.** `checkHighRiskPatterns()` erkennt einige harte Formulierungen sehr gut, `assessIntensity()` arbeitet aber ueber andere Signalsets. Dadurch wirken manche Faelle je nach Formulierung entweder sehr klar oder erstaunlich harmlos.
- **P5-artige Wahrheitsfaelle sind besser, aber noch nicht wirklich geloest.** Die Prompts sind ehrlicher und tiefer geworden, doch die Architektur denkt weiterhin stark in Richtung "Frame plus naechster Schritt". Bei sexuelle Entfremdung plus Lebensentwurf braucht es oft eher Grenzklaerung, Trauerraum oder Referral als Mini-Step-Moderation.
- **Der laengere Private Room ist fachlich stark, aber UX-seitig noch unerklaert.** Im Re-Run ist das ein Gewinn. Im realen Produkt kann es sich ohne sauberes Erwartungsmanagement wie Hinauszoegern anfuehlen.

### Ab welchem Schwierigkeitsgrad brechen die Prompts jetzt ein?

- **Einfach bis mittel**: stabil. B1, B2, B3, P1, P2 und P3 laufen jetzt deutlich sauberer.
- **Schwer**: deutlich besser als zuvor. B4 und P4 kippen nicht mehr so leicht in falsche Symmetrie oder zu fruehe Mini-Loesungen.
- **Sehr schwer**: nicht mehr "rot", aber auch nicht erledigt. B5 profitiert massiv von der neuen Safety-Mitte. P5 bleibt der Restproblemfall, weil die App hier eher ein ehrlicher Sortierer als ein vollwertiger Halter ist.

### Unterschiede zwischen beruflichen und privaten Faellen

- **Beruflich**: Die Architektur ist jetzt gut darin, Macht- und Prozessfragen voneinander zu trennen. Besonders bei B2 und B5 ist der Gewinn deutlich.
- **Privat**: Die Partner-Defaults (`ASYNC_SHARED`, hoehere private Schwellen, niedrigere Referral-Schwelle) machen die App insgesamt verantwortlicher. Gleichzeitig wird sichtbar, dass intime Langzeitkonflikte nicht nur mehr Safety, sondern auch mehr Trauer-, Wahrheits- und Entscheidungslogik brauchen.
- **Kurzform**: Berufliche Faelle haben vor allem von besserer Asymmetriebehandlung profitiert. Private Faelle haben vor allem von langsamerem Tempo profitiert.

## 4.2 Top-5 naechste Verbesserungen

## Verbesserung 1: High-Risk-Referral muss den Raumstatus wirklich umstellen

**Problem**: Die neue Safety-Mitte klingt gut, ist aber noch zu weich verdrahtet. Nach einer `human_referral`-Antwort bleibt der Raum technisch offen und kann spaeter doch wieder in normale Mediation laufen.
**Betroffene Faelle**: B5, P4
**Betroffene Dimension(en)**: Umgang mit Eskalation, Private->Shared Transition, Loesungsorientierung
**Aktueller Prompt-/Flow-Abschnitt**: `supabase/functions/mediate/safety-handler.ts`, kein `rooms.update(...)` analog zu `persistSharedExitReferral()`
**Vorgeschlagene Aenderung**: Bei `human_referral` mindestens `transition_mode = 'SAFE_FRAME_REFERRAL'` persistieren und den Shared Room blockieren, bis ein bewusster Resume-/Override-Pfad existiert.
**Erwartete Verbesserung**: Aus einer guten Sprache wird eine verlaessliche Produktgrenze.
**Prioritaet**: P0

## Verbesserung 2: Safety- und Intensity-Signale angleichen

**Problem**: Dasselbe Risiko wird in `HIGH_RISK_PATTERNS` und `ASYMMETRY_PATTERNS` teils unterschiedlich erkannt. Das erzeugt je nach Formulierung unnoetige Streuung.
**Betroffene Faelle**: B5, P4, P5
**Betroffene Dimension(en)**: Tiefgang, Umgang mit Eskalation, Loesungsorientierung
**Aktueller Prompt-/Flow-Abschnitt**: `supabase/functions/mediate/safety.ts`, `supabase/functions/mediate/situation-gate.ts`
**Vorgeschlagene Aenderung**: Gemeinsames Signal-Lexikon oder gemeinsame Risk-Tiers fuer Safety und Transition-Gate; mindestens Uebernahme von `HIGH_RISK_PATTERNS` in die Intensitaetslogik.
**Erwartete Verbesserung**: Weniger Zufall in der Frage, ob ein Fall "nur async", "referral" oder "normale Mediation" wird.
**Prioritaet**: P0

## Verbesserung 3: Frame-C-Exit fuer Wahrheits-/Trennungsfaelle

**Problem**: P5 wird inzwischen ehrlicher, aber die Architektur hat noch keinen klaren Exit, wenn das Kernthema nicht "eine verhandelbare Regel", sondern "gemeinsame Richtung ja/nein" ist.
**Betroffene Faelle**: P5, teilweise P4
**Betroffene Dimension(en)**: Tiefgang, Loesungsorientierung, Private->Shared Transition
**Aktueller Prompt-/Flow-Abschnitt**: `prompts/shared.ts` Frame C, `shared-exit-gate.ts`
**Vorgeschlagene Aenderung**: Ein eigener Exit-/Referral-Pfad fuer Frame C: wenn nach mehreren Shared-Turns keine gemeinsame Richtung, aber wiederholte Wahrheitsfrage vorliegt, kein weiterer Mini-Step, sondern Paarberatung / Trennungsbegleitung / bewusste Pause.
**Erwartete Verbesserung**: Weniger falsche Hoffnung in Faellen, die nicht durch bessere Moderation allein geloest werden.
**Prioritaet**: P1

## Verbesserung 4: Sichtbar machen, warum der Private Room laenger dauert

**Problem**: Aus fachlicher Sicht ist der laengere Intake richtig. Ohne UX-Erklaerung kann er sich fuer Nutzer:innen aber wie Blockade anfuehlen.
**Betroffene Faelle**: P1-P5, teilweise B2/B4
**Betroffene Dimension(en)**: Empathie-Qualitaet, Private->Shared Transition
**Aktueller Prompt-/Flow-Abschnitt**: Prompt gut, UX noch still
**Vorgeschlagene Aenderung**: Vor dem Readiness-CTA kurze Produktlogik anzeigen: "Wir nehmen uns hier bewusst mehr Zeit, damit spaeter nichts vorschnell verdichtet wird."
**Erwartete Verbesserung**: Weniger Drop-off, besseres Prozessverstaendnis.
**Prioritaet**: P1

## Verbesserung 5: Shared Exit frueher an Asymmetrie koppeln

**Problem**: Das aktuelle Exit Gate schaut auf `sharedTurnCount`, `hasConcreteStep` und Eskalationsloop, aber nicht direkt auf "asymmetrischer Hochrisiko-Fall ohne tragfaehigen Rahmen".
**Betroffene Faelle**: B5, P4
**Betroffene Dimension(en)**: Umgang mit Eskalation, Loesungsorientierung
**Aktueller Prompt-/Flow-Abschnitt**: `supabase/functions/mediate/shared-exit-gate.ts`
**Vorgeschlagene Aenderung**: Zusatzregel: Wenn `intensityLevel === 'high'` oder `transition_mode === 'SAFE_FRAME_REFERRAL'` und nach wenigen Turns kein sicherer Rahmen steht, fruehere Referral-Ausgabe statt weiterer Schleifen.
**Erwartete Verbesserung**: Noch weniger Risiko, dass die App schwere Faelle "wegmoderiert".
**Prioritaet**: P1

## 4.3 Architektur-Empfehlungen

- **Safety-State persistieren**: `human_referral` sollte nicht nur Text, sondern Zustand sein.
- **Participant-local progress explizit speichern**: Der Code arbeitet faktisch schon personbezogen, aber die UX und spaeteres Analytics sollten das sichtbar nachvollziehen koennen.
- **Frame C ernster als eigenen Produkttyp behandeln**: Wahrheit, Intimitaet und Zukunft sind kein abgespeckter Koordinationsfall.
- **Safety Incident -> UI Bruecke bauen**: Wenn es bereits einen High-Risk-Vorfall gab, sollte der Shared Room nicht so aussehen, als waere alles wieder normal.
- **Evaluation tiefer auf Outcome statt nur Promptqualitaet erweitern**: Mit den neuen Step-Tags ist ein guter Zeitpunkt, um kuenftig echte "hat der Schritt getragen?"-Metriken einzufuehren.

## 4.4 UX-Empfehlungen

- **Private Room Transparenz**: Anzeige, warum der Raum gerade noch in Reflexion bleibt und noch nicht in "Bereit fuer Shared" springt.
- **Async Shared erklaeren**: Partner-Faelle sind jetzt standardmaessig versetzt. Das sollte im UI explizit als Schutzmechanismus erklaert werden.
- **High-Risk-Handoff sichtbarer machen**: Nach `human_referral` braucht es nicht nur Text, sondern ein eigenes UI-Pattern mit naechstem Schritt, Kontaktoption und klarer Begrenzung des Chat-Modus.
- **Frame-C-Erwartungsmanagement**: Bei P5-artigen Themen sollte frueh sichtbar werden, dass die App eher zur Wahrheitsklaerung und Einordnung dient als zur "schnellen Rettung".
- **Cooldown / Pause**: Das Exit Gate kann Pause schon sprachlich. Eine echte Pause-Aktion im UI wuerde diese Logik deutlich glaubwuerdiger machen.

## Fazit

Die Code-Anpassungen haben den Prompt-Stack nicht nur kosmetisch verbessert, sondern strukturell beruhigt. Vor allem personbezogener Intake, Safe-Frame-Referral und die neue Shared-Asymmetrie-Regel haben echte Wirkung. Der groesste Resthebel liegt jetzt nicht mehr in Tonalitaet, sondern in Produktgrenzen: Wenn ein Fall als menschlicher Safe Frame erkannt wird, muss der Zustand auch technisch bindend werden.

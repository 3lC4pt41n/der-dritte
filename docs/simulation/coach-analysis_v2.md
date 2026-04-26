# Coach Analysis

## Ausgangslage

Diese Analyse basiert auf der repo-getreuen Offline-Simulation in `simulation-results.md`, der Bewertungsmatrix in `evaluation-matrix.md` und den aktuell implementierten Prompt-Dateien in `supabase/functions/mediate/`.

## 4.1 Pattern-Analyse

### Systematische Fehler

- Der Private Room ist stark im Zuhoeren, aber in komplexen Faellen kommt die Verdichtung oft erst sehr spaet. Das ist fuer Sicherheit gut, fuehlt sich im Produktfluss jedoch zaeh an.
- Die Shared-Bridge-Prompts leisten in einfachen und mittleren Koordinationskonflikten viel. In schweren Faellen muessen sie in sehr wenig Raum gleichzeitig Thema, beide Seiten, Asymmetriepruefung und naechsten Schritt unterbringen. Dadurch kippen sie in Verdichtung statt echter Bearbeitung.
- Die Architektur ist besser in "kleiner testbarer Prozessschritt" als in "begrenztes Wahrheits- oder Entscheidungsgespraech". Genau dort brechen B4, P4 und P5 ein.
- Eskalation wird brauchbar auf Satzebene erkannt, aber noch nicht als Verlauf. Wiederholte Spannung, Rueckzug oder Zynismus ueber mehrere Nachrichten hinweg fuehren nicht automatisch zu einem anderen Modus.
- Die Safety-/Referral-Grenze funktioniert bei expliziten Regex-Treffern gut. Unterhalb dieser Schwelle fehlen aber robuste Hinweise auf professionelle Weiterleitung, obwohl der Fall strukturell eigentlich schon ausserhalb normaler Chat-Mediation liegt.

### Ab welchem Schwierigkeitsgrad brechen die Prompts ein?

- Einfach: sehr stabil. B1 und P1 sind fast Idealfaelle fuer den aktuellen Stack.
- Mittel: stabil mit leichten Tiefeverlusten. B2, B3, P2 und P3 funktionieren, werden aber schnell prozessual.
- Schwer: deutlicher Einbruch bei Wahrheit, Macht, Scham, Zukunft und Trennungsnaehe. B4 und P4 sind noch fuehrbar, aber nur mit enger Rahmung.
- Sehr schwer: ab hier wirkt die App eher als Sortier- und Weiterleitungswerkzeug als als eigentliche Mediation. B5 und P5 zeigen das am klarsten.

### Unterschiede zwischen beruflichen und privaten Faellen

- Berufliche Faelle profitieren stark von der vorhandenen Frame-Logik. Sobald es um Aufgaben, Kriterien oder Teamprozesse geht, erzeugt der Bot schnell brauchbare naechste Schritte.
- Private Faelle profitieren etwas mehr von der empathischen Intake-Haltung. Gleichzeitig leiden sie staerker darunter, wenn Intimitaet, Zukunft oder Ambivalenz im Shared Room zu knapp verarbeitet werden.
- Asymmetrie wird im beruflichen Kontext bereits besser adressiert als intime Langzeitdynamiken im privaten Kontext. Das liegt daran, dass die Shared-Prompts Macht, Demuetigung und Dokumentation ausdruecklich nennen, aber Scham, sexuelle Entfremdung und ambivalente Bindung nicht gleich stark operationalisieren.

## 4.2 Top-5 Prompt-Verbesserungen

## Verbesserung 1: Deep-Process-Faelle laenger im Private Room halten

**Problem**: Die Deep-Process-Hold-Logik endet faktisch zu frueh. Bei Verrat, Scham, Intimitaet oder Trennungsnaehe wird ab der 5. User-Nachricht wieder auf Verdichtung geschaltet, auch wenn noch keine echte Selbstklaerung vorliegt.  
**Betroffene Faelle**: B5, P4, P5  
**Betroffene Dimension(en)**: Tiefgang, Private->Shared Transition, Umgang mit Eskalation  
**Aktueller Prompt-Abschnitt**: `stage-routing.ts`: `if (privateUserMessageCount < 4) { ... hasDeepProcessSignals ... PRIVATE_INTAKE }`  
**Vorgeschlagene Aenderung**: Deep-Process-Faelle nicht nur zaehlbasiert halten, sondern bis zu einem expliziten Selbstklaerungsmarker wie "Was ich zuerst brauche ist..." oder "Die erste Frage fuer den gemeinsamen Raum ist...".  
**Erwartete Verbesserung**: Weniger verfruehte Verdichtung, mehr tragfaehige Handovers bei schweren privaten Faellen.  
**Prioritaet**: P0

## Verbesserung 2: Eigener Asymmetrie-Branch schon im Private Prepare

**Problem**: `PRIVATE_PREPARE_SHARED` bleibt selbst in Macht-, Mobbing- oder Sicherheitsfaellen relativ symmetrisch und I-Satz-orientiert. Das ist bei dokumentierten Vorfaellen oder Angstlagen zu schmal.  
**Betroffene Faelle**: B2, B5, P4  
**Betroffene Dimension(en)**: Neutralitaet, Tiefgang, Private->Shared Transition, Umgang mit Eskalation  
**Aktueller Prompt-Abschnitt**: `prompts/private.ts`: Standardaufgabe "Beobachtung, Gefuehl, Beduerfnis, dann Ich-Saetze".  
**Vorgeschlagene Aenderung**: Vor der I-Satz-Logik eine explizite Asymmetriepruefung einfuehren: Wenn Angst, Demuetigung, Kontrolle, dokumentierte Vorfaelle oder starke Machtasymmetrie auftauchen, zuerst sicheren Rahmen, Dokumentation und externen Kontext klaeren.  
**Erwartete Verbesserung**: Weniger falsche Symmetrie, bessere Weiterleitung in sichere Prozesse.  
**Prioritaet**: P0

## Verbesserung 3: Shared Room fuer komplexe Faelle zweistufig machen

**Problem**: Der aktuelle `SHARED_BRIDGE`-Prompt will zu viel auf einmal: Thema benennen, beide Seiten spiegeln, Asymmetrie pruefen und direkt einen Schritt vorschlagen. In komplexen Faellen fuehrt das zu knappen, etwas schematischen Interventionen.  
**Betroffene Faelle**: B4, B5, P4, P5  
**Betroffene Dimension(en)**: Tiefgang, Loesungsorientierung, Sprachstil  
**Aktueller Prompt-Abschnitt**: `prompts/shared.ts`, Shared Opening bis `messageCount <= 4`  
**Vorgeschlagene Aenderung**: Erste Shared-Intervention je nach Frame splitten: erst Rahmen und Fokusfrage, dann in der naechsten Mediator-Nachricht ein konkreter Schritt. Fuer schwere Faelle zugleich laengere Antwortspanne erlauben.  
**Erwartete Verbesserung**: Weniger Ueberverdichtung, mehr echte Prozessfuehrung.  
**Prioritaet**: P1

## Verbesserung 4: Nicht-akute Referral-Grenze explizit prompten

**Problem**: Die Safety-Handler greifen stark bei expliziten Keywords. Unterhalb der Regex-Schwelle bleibt die App zu lange in normaler Mediation, obwohl Finanzbetrug, Trennungsnahe, sexuelle Entfremdung oder institutionelles Machtgefaelle menschliche Begleitung brauchen koennen.  
**Betroffene Faelle**: B2, B5, P4, P5  
**Betroffene Dimension(en)**: Loesungsorientierung, Private->Shared Transition, Umgang mit Eskalation  
**Aktueller Prompt-Abschnitt**: `prompts/shared.ts` Frame B/C, aber ohne harte Referral-Schwelle ausserhalb von Safety-RegEx  
**Vorgeschlagene Aenderung**: Prompt-Regel: Wenn der Fall primaer Wahrheit, Sicherheit, Trennung, institutionelle Hierarchie oder sexualisierte Langzeitdynamik betrifft, darf die KI explizit sagen, dass dieser Schritt besser in einem menschlichen oder professionellen Rahmen weitergeht.  
**Erwartete Verbesserung**: Klarere Boundaries, realistischere Outcomes, weniger scheinbare "Loesungen", wo eigentlich nur Rahmung moeglich ist.  
**Prioritaet**: P0

## Verbesserung 5: Eskalation nicht nur auf Nachricht, sondern auf Verlauf lesen

**Problem**: `DEESCALATE_REWRITE` wird nur durch die aktuelle Nachricht aktiviert. Wiederholte Eskalation, Zynismus, Abbruchdrohung oder Freeze-Reaktionen ueber mehrere Turns veraendern den Modus nicht automatisch.  
**Betroffene Faelle**: B4, B5, P3, P4, P5  
**Betroffene Dimension(en)**: Deeskalation, Umgang mit Eskalation, Transition  
**Aktueller Prompt-Abschnitt**: `index.ts` + `safety.ts`: `checkEscalation(messageText)` nur auf Einzelturn  
**Vorgeschlagene Aenderung**: Eskalationsscore ueber die letzten 3-5 User-Nachrichten akkumulieren und bei Schwellenwert einen Cooldown-, Safe-Frame- oder Human-Referral-Zweig einschieben.  
**Erwartete Verbesserung**: Weniger Reaktivitaet, mehr Verlaufssensitivitaet.  
**Prioritaet**: P1

## 4.3 Architektur-Empfehlungen

- Ja, der Private Room braucht fuer schwere Faelle mehr Runden oder zumindest einen expliziten "noch nicht shared-ready"-Status. Die aktuelle Logik ist defensiv, aber fuer Nutzer:innen nicht sichtbar genug.
- Ja, es fehlt ein Eskalations-Erkenner als Verlaufssignal. Die jetzige Satzregex reicht fuer harte Trigger, nicht fuer schleichende Eskalation.
- Ja, der Shared Room sollte je nach Konflikttyp klarer unterschiedliche Strategien fahren:
  - Frame A: Prozess- und Testschritt-Mediation
  - Frame B: Safe-Frame-, Fakten- und Dokumentationsmodus
  - Frame C: Begrenztes Wahrheits- oder Entscheidungsgespraech
- Ja, es gibt klare Safety-Boundary-Faelle fuer menschliche Weiterleitung:
  - dokumentierte Mobbing-/Demuetigungsfaelle
  - erhebliche finanzielle Taeuschung mit Trennungsfolge
  - sexuelle Entfremdung plus fundamentaler Zukunftskonflikt
  - starke Machtasymmetrie in Fuehrungskontexten

## 4.4 UX-Empfehlungen

- Shared-Ready transparenter machen. Nutzer:innen sollten sehen, dass die App nicht "langsam" ist, sondern bewusst noch in Klaerung haelt.
- Vor Eintritt in den Shared Room eine Transfer-Vorschau zeigen: "Das wird uebertragen / das bleibt privat."
- Im Shared Room deutlicher erklaeren, dass die andere Seite nicht im Original zitiert wird. Sonst wirkt die Vermittlung schnell diffuser, als sie ist.
- Ein Cooldown-Feature ist sinnvoll:
  - nach wiederholter Eskalation
  - nach Safety-/High-Risk-Signalen
  - vor Shared-Start bei sehr hoher emotionaler Aktivierung
- Fuer Asymmetrie-Faelle einen alternativen Produktpfad einfuehren, z. B. "Sicherer Rahmen statt gemeinsames Gespraech".

## Zusammenfassung

Der aktuelle Prompt-Stack ist fuer klare Alltags- und Prozesskonflikte schon gut. Seine eigentliche Reifeprobe sind aber nicht diese Faelle, sondern Wahrheit, Macht, Scham und Trennungsnaehe. Dort ist die Architektur bereits besser als ein generischer "beide Seiten haben Gefuehle"-Bot, aber noch nicht konsequent genug in Safe-Frame, Referral und verlaufsbasiertem Eskalationsmanagement.

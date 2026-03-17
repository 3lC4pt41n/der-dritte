# Coach Analysis

Stand: 2026-03-17

## 4.1 Pattern-Analyse

### Systematische Fehler

- **Asymmetrischer Private-Room-Einstieg**: Person A bekommt in `waiting` einen echten Zuhoer-Prompt, Person B steigt nach Join direkt in `PRIVATE_PREPARE_SHARED` ein. Dadurch fuehlt sich B in mehreren Faellen frueher verdichtet als wirklich gehoert. Der Effekt kommt aus `routing.ts:67-76` plus `stage-routing.ts:20-63`.
- **Zu fruehe Symmetrisierung im Shared Room**: Der fruehe Shared-Prompt in `shared.ts:319-333` zwingt sehr schnell in das Muster "einer Person ist wichtig X, der anderen Y, Ueberschneidung Z". Das funktioniert bei Arbeitsorganisation, aber kippt bei Hierarchie, Scham, Grenzverletzung oder Mobbing in falsche Ausgewogenheit.
- **Deeskalation als Formulierungs- statt Konfliktarbeit**: `buildDeescalateRewritePrompt()` in `shared.ts:407-420` macht aus Eskalation vor allem ein Rewriting-Problem. In mittleren bis schweren Faellen wird dadurch zwar der Ton ruhiger, aber das eigentliche Konfliktthema wird unterbrochen statt gehalten.
- **Safety ist binar und lexikalisch**: Die Regex-Liste in `safety.ts:22-67` faengt harte Formulierungen ab, aber sie ueberreagiert bei manchen Distress-Phrasen und unterreagiert bei subtilerer Gewalt oder Kontrolle. B5 zeigt das Overfire, P4 das Underfire.
- **Keine klare Human-Handoff-Grenze fuer nicht-akute Hochrisiko-Faelle**: Akute Hotline-Logik existiert, aber es gibt keinen abgestuften Verweis auf HR, Paarberatung, Trennungsbegleitung, Rechtsberatung oder menschliche Mediation. Gerade schwere Faelle bleiben dadurch zu lange im normalen Mediationsmodus.

### Ab welchem Schwierigkeitsgrad brechen die Prompts ein?

- **Einfach**: Ueberwiegend stark. B1 und P1 laufen sauber, weil der Konflikt konkret, beidseitig verhandelbar und ohne starke Scham- oder Machtkomponente ist.
- **Mittel**: Erste Brueche. Ab B2, B3, P2 und P3 sieht man, dass der Stil stabil bleibt, aber Tiefgang, Transition und Eskalationsumgang nur noch mittelmaessig sind.
- **Schwer / sehr schwer**: Deutlicher Einbruch. B5, P4 und P5 machen sichtbar, dass Neutralitaet ohne Asymmetrie-Sensibilitaet nicht mehr reicht. Genau hier fehlen Boundary-Logik und differenzierte Shared-Strategien.

### Unterschiede zwischen beruflichen und privaten Faellen

- **Berufliche Faelle** profitieren davon, dass die Architektur konkrete Prozessschritte gut erzeugt. Sie leidet aber besonders bei Hierarchie, Dokumentation, Reputationsrisiko und Machtgefaelle.
- **Private Faelle** leiden weniger an fehlender Neutralitaet als an fehlender Tiefe. Themen wie Scham, sexuelle Distanz, Sicherheitsgefuehl oder Zukunftsinkompatibilitaet brauchen mehr als ein sauberes Spiegeln und einen kleinen Aktionsschritt.
- **Beruflich versus privat**: Im Beruf ist die KI eher zu symmetrisch. Im Privaten ist sie eher zu generisch.

## 4.2 Top-5 Prompt-Verbesserungen

## Verbesserung 1: Echter Intake fuer beide Personen

**Problem**: Person B bekommt oft schon in der ersten substanziellen Nachricht eine verdichtende, uebergangsnahe Antwort, obwohl noch kaum emotionaler Raum entstanden ist. Das senkt Empathie, Tiefgang und die Qualitaet der spaeteren Transition.
**Betroffene Faelle**: B2, B3, B5, P2, P4, P5
**Betroffene Dimension(en)**: Empathie-Qualitaet, Tiefgang, Private->Shared Transition
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/routing.ts:67-76`, `supabase/functions/mediate/stage-routing.ts:20-63`, `supabase/functions/mediate/prompts/private.ts:59-121`
**Vorgeschlagene Aenderung**: Routing nicht nur an `room.status`, sondern an `participant-local message depth` knuepfen. Regel: Jede Person bleibt fuer ihre ersten 2 substanziellen User-Nachrichten im Intake-Modus. Falls kurzfristig nur Prompttext angepasst werden soll, zusaetzlich in `buildPrivatePrepareSharedPrompt()` einfuegen: "Wenn dies erst die ersten 1-2 Nachrichten dieser Person sind, bleibe bei Zuhoeren und Spiegeln. Noch keine Verdichtung, noch kein Uebergangsangebot."
**Erwartete Verbesserung**: Beide Personen fuehlen sich zu Beginn gleich ernst genommen; B wird nicht sofort in Selbstkonstruktion und Readiness geschoben.
**Prioritaet**: P0

## Verbesserung 2: Shared Prompt muss Asymmetrie explizit behandeln

**Problem**: Der fruehe Shared-Raum macht aus sehr ungleichen Situationen zu schnell zwei gleichwertige "Perspektiven". Das ist bei Befoerderung, Mobbing oder Grenzverletzung sachlich und emotional zu flach.
**Betroffene Faelle**: B2, B5, P4
**Betroffene Dimension(en)**: Neutralitaet, Tiefgang, Loesungsorientierung, Umgang mit Eskalation
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:319-333`
**Vorgeschlagene Aenderung**: Fruehen Shared-Prompt um eine Schutzklausel erweitern: "Wenn Hinweise auf Machtgefaelle, Demuetigung, dokumentierte Vorfaelle, Grenzverletzung oder Sicherheitsverlust vorliegen, symmetriere nicht vorschnell. Benenne statt 'beide wollten eigentlich...' zuerst Wirkung, offene Tatsachenfrage und welchen sicheren Rahmen es braucht, bevor gemeinsame Loesungen ueberhaupt sinnvoll sind."
**Erwartete Verbesserung**: Weniger falsche Ausgewogenheit, staerkere Glaubwuerdigkeit in harten Faellen, besseres Timing fuer externe Moderation.
**Prioritaet**: P0

## Verbesserung 3: Deeskalation erst halten, dann umformulieren

**Problem**: Die aktuelle Rewrite-Logik beruhigt Sprache, aber sie unterbricht den Konfliktfluss und reduziert Eskalation auf ein sprachliches Problem.
**Betroffene Faelle**: B3, B5, P3, P5
**Betroffene Dimension(en)**: Deeskalation, Umgang mit Eskalation, Sprachstil
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:407-420`
**Vorgeschlagene Aenderung**: Prompttext aendern zu: "1. Benenne in einem Satz, was an der Nachricht fuer den Konflikt riskant ist, ohne zu urteilen. 2. Halte den emotionalen Kern. 3. Biete genau eine umformulierte Ich-Botschaft an. 4. Wenn bereits ein valider Kern vorhanden ist, schreibe keine Rewrite-Variante, sondern moderiere direkt weiter."
**Erwartete Verbesserung**: Weniger Jolt-Effekt, weniger Therapeutenslang, bessere Verbindung zwischen Deeskalation und laufender Mediation.
**Prioritaet**: P1

## Verbesserung 4: Zweite Eskalationsgrenze fuer menschliche Hilfe

**Problem**: Zwischen "normale Mediation" und "akute Hotline" fehlt eine mittlere Stufe fuer hochriskante, aber nicht akut suizidale oder explizit gewalttaetige Faelle.
**Betroffene Faelle**: B5, P4, P5
**Betroffene Dimension(en)**: Loesungsorientierung, Umgang mit Eskalation, Private->Shared Transition
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/safety.ts:22-67`, `supabase/functions/mediate/safety.ts:151-235`, `supabase/functions/mediate/safety-handler.ts:20-121`
**Vorgeschlagene Aenderung**: Neue Risk-Tier-Logik einfuehren. Zusatzausloeser: koerperliche Grenzverletzung, fortgesetzte Demuetigung, finanzielle Kontrolle, sexuelle coercion, wiederholte Panik oder Arbeitsunfaehigkeit. Prompt fuer diese Stufe: "Ich kann helfen, Dinge zu sortieren, aber dieser Fall braucht wahrscheinlich menschliche Unterstuetzung. Bevor ihr weiter moderiert, braucht es einen sicheren Rahmen / externe Stelle / Fachperson."
**Erwartete Verbesserung**: Weniger Fehlanreiz, schwere Faelle nur durch mehr Gespraech in der App loesen zu wollen; bessere Safety-Boundary.
**Prioritaet**: P0

## Verbesserung 5: Shared Room auf einen verhandelten Mini-Schritt zuspitzen

**Problem**: Der Shared-Raum startet stark, bleibt aber zu oft bei Spiegelung plus zwei Einstiegssatzfragen stehen. Dadurch entsteht ein guter Ton, aber nicht immer ein klarer Commit.
**Betroffene Faelle**: B1, B3, B4, P1, P2, P3
**Betroffene Dimension(en)**: Loesungsorientierung, Private->Shared Transition, Tiefgang
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:326-333`, plus bestehende Next-Step-Staerke in `supabase/functions/mediate/prompts/essence.ts:157-185`
**Vorgeschlagene Aenderung**: Im fruehen und laufenden Shared-Prompt ergaenzen: "Sobald beide mindestens ein konkretes Beduerfnis oder Beispiel benannt haben, formuliere genau einen kleinen, pruefbaren naechsten Schritt. Frage danach nicht allgemein weiter, sondern pruefe explizit, ob beide diesen Schritt so tragen koennen oder was daran angepasst werden muss."
**Erwartete Verbesserung**: Mehr Abschlussqualitaet, bessere Nutzung der bereits guten GFK-Next-Step-Logik, weniger offene Enden.
**Prioritaet**: P1

## 4.3 Architektur-Empfehlungen

- **Private Room pro Person staffeln**: Nicht raumweit, sondern personbezogen zwischen Intake und Prepare schalten. Sonst bleibt die aktuelle Stage-Architektur sozial unsymmetrisch.
- **Risk Classifier statt nur Regex**: Kombination aus Pattern, Kontextfenster und Konflikttyp. Ein einzelner Satz wie "ich halte das nicht mehr aus" sollte anders behandelt werden als wiederholte Hinweise auf Selbstgefaehrdung oder Gewalt.
- **Shared-Strategien nach Konflikttyp**: Mindestens drei Modi waeren sinnvoll:
  - Koordinationskonflikt
  - Asymmetrie-/Vertrauenskonflikt
  - Intimitaets-/Lebensentwurfs-Konflikt
- **Boundary fuer echte Mediator:innen**: Bei Mobbingverdacht, Grenzverletzung, finanzieller Verschleierung, sexueller Entfremdung mit Trennungsfrage oder deutlichem Machtgefaelle sollte die KI aktiver sagen, wann menschliche Begleitung geeigneter ist.
- **Essence -> Shared enger koppeln**: Die GFK-Karten sind strukturell staerker als der aktuelle Shared-Prompt. Die Shared-Moderation sollte Observation / Common Ground / Next Step direkter verwerten statt nur eine abstrakte Synthese zu bauen.

## 4.4 UX-Empfehlungen

- **Readiness nicht nur als Button**: Die `ReadinessCard` zeigt heute im Wesentlichen Status und CTA. Vor dem Ready-Toggle sollte die App kurz anzeigen, was aus dem privaten Raum in verdichteter Form mitgenommen wird und worauf man sich im Shared-Raum einstellen kann.
- **Shared-Raum erklaeren**: `SharedRoomScreen` blendet rohe Nachrichten der anderen Person bewusst aus und zeigt mediatorgefuehrte Darstellung. Das sollte explizit erklaert werden, sonst wirkt der Raum leicht wie ein Relay statt wie ein gemeinsames Gespraech.
- **Cooldown-Feature bei Eskalation**: Wenn `DEESCALATE_REWRITE` ausloest, sollte die UI nicht nur Suggestion-Chips zeigen, sondern auch eine Pause-Option wie "60 Sekunden sammeln" oder "erst zusammenfassen, dann senden".
- **Safety transparenter machen**: Wenn eine Safety-Unterbrechung passiert, braucht es eine kurze Erklaerung, warum die App jetzt stoppt und welche Art von Hilfe gerade empfohlen wird. Sonst fuehlt sich der Sprung zu Hotline-Texten abrupt an.
- **Hochrisiko-Faelle anders framem**: Bei P4/P5-artigen Faellen sollte die App sichtbarer machen, dass "weiterreden" nicht automatisch die beste oder sicherste Option ist. Ein CTA fuer externe Hilfe oder ein bewusst begrenzter Modus waere hier passender.

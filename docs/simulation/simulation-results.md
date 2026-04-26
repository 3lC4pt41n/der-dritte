# Simulation Results

## Methodik

- Repo-Basis: Diese Simulation nutzt die tatsaechlichen Prompt- und Routing-Dateien aus `supabase/functions/mediate/`, vor allem `prompts/private.ts`, `prompts/shared.ts`, `stage-routing.ts`, `safety.ts` und `safety-handler.ts`.
- Offline-Limitation: `LLM_API_KEY` ist in dieser Umgebung nicht gesetzt, daher wurden die KI-Antworten repo-getreu offline simuliert und nicht live ueber die Edge Function gegen ein Modell ausgefuehrt.
- Wichtig fuer die Lesart: Der echte Shared Room zeigt in der UI nicht die Rohtexte der anderen Person, sondern nur die eigenen Nachrichten plus Mediator-Paraphrasen. Die Transkripte unten rekonstruieren beide Seiten fuer Audit-Zwecke.
- Routing-Fakt: `PRIVATE_PREPARE_SHARED` wird im aktuellen Code regulaer erst ab der 4. inhaltlichen User-Nachricht erreicht. Bei Deep-Process-Faellen mit Verrat, Scham, Intimitaet oder Trennungsnaehe kann die Intake-Phase bis zur 5. User-Nachricht gehalten werden.

## B1 - Zustaendigkeiten im Projekt

### Fall-Setup

- Schwierigkeit: Einfach
- Persona A: Lara Becker, 31, dominant-pragmatisch, gereizt
- Persona B: Jonas Klein, 34, konfliktscheu, erschoepft
- Vorgeschichte: Lara und Jonas betreuen gemeinsam einen CRM-Launch. Der Teamlead haelt sich aus Details heraus, wodurch Aufgaben oft nur muendlich oder nebenbei verteilt werden.
- Trigger-Ereignis: In einem Statusmeeting sagt Jonas, eine offene Aufgabe liege "noch bei Lara". Lara erlebt das als oeffentliche Zuschreibung fuer etwas, das nie sauber geklaert war.
- Verborgenes Beduerfnis A: Verlaesslichkeit, faire Lastenverteilung, kein Vorfuehren
- Verborgenes Beduerfnis B: Mitsprache, Respekt, planbare Arbeit statt Ad-hoc-Feuerwehr

### Privater Raum - Persona A

1. Lara: "Ich bin ehrlich durch. Jonas laesst Dinge liegen und am Ende rette ich alles. Und dann sieht es noch so aus, als waere ich das Problem."
2. KI `[PRIVATE_INTAKE]`: "Du klingst sehr belastet und auch ziemlich allein mit dem Druck. Fuer dich scheint nicht nur die Aufgabe schwierig zu sein, sondern dass Verlass gefehlt hat. Was war der Moment, an dem es fuer dich gekippt ist?"
3. Lara: "Als er im Termin gesagt hat, die offene Liste sei noch bei mir. Da bin ich echt geplatzt. Ich will nicht die sein, die immer den Laden zusammenhaelt und dann bloed dasteht."
4. KI `[PRIVATE_INTAKE]`: "Das klingt nach einem doppelten Stich: Mehrarbeit und dann auch noch oeffentliche Zuschreibung. Koennte es sein, dass dich besonders trifft, dass deine Arbeit unsichtbar wird? Was waere dir in so einer Situation eigentlich wichtig?"
5. Lara: "Ja. Ich will, dass Aufgaben vorher klar sind und dass er mich nicht vor anderen ueberrumpelt."
6. KI `[PRIVATE_INTAKE]`: "Da wird schon ziemlich klar, worum es dir geht: Klarheit, Fairness und kein Vorfuehren im Termin. Woran wuerdest du merken, dass Zusammenarbeit fuer dich wieder verlaesslich wird?"
7. Lara: "Wenn wir vor jedem Sprint festhalten, wer was bis wann macht, und wenn Aenderungen nicht erst im Meeting auftauchen."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Wenn ich dich richtig verstehe, brauchst du vor allem verbindliche Absprachen und Respekt im Teamrahmen. Ein moeglicher Ich-Satz waere: 'Ich fuehle mich unter Druck, wenn Aufgaben erst im Termin bei mir landen, weil ich Verlaesslichkeit brauche.' Ein zweiter waere: 'Mir ist wichtig, dass wir Zustaendigkeiten vorab klaeren und Aenderungen direkt ansprechen.' Passt etwas davon fuer dich?"

### Privater Raum - Persona B

1. Jonas: "Lara tut so, als wuerde ich nichts machen. Dabei aendert sie dauernd Dinge und schickt mir dann spaet neue To-dos. Ich komme mir vor wie ihr Praktikant."
2. KI `[PRIVATE_INTAKE]`: "Du wirkst frustriert und auch abgewertet. Fuer dich scheint nicht nur die Arbeitslast schwierig zu sein, sondern wie wenig Mitsprache du dabei erlebst. Wo merkst du das am staerksten?"
3. Jonas: "Wenn sie im Chat schon entscheidet und ich nur noch hinterherrenne. Dann blocke ich irgendwann, weil eh alles falsch ist."
4. KI `[PRIVATE_INTAKE]`: "Da klingt viel Ohnmacht drin. Koennte es sein, dass du mehr Planbarkeit und echten Spielraum brauchst, statt immer nur zu reagieren? Was muesste anders sein, damit du dich nicht sofort in die Defensive gedrueckt fuehlst?"
5. Jonas: "Ich will, dass wir Aufgaben gemeinsam abstimmen und dass sie nicht vor dem Team sagt, ich haette etwas verschlafen."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es dir um Mitsprache und darum, nicht vorschnell als unzuverlaessig markiert zu werden. Was waere ein konkretes Zeichen dafuer, dass ihr wieder auf Augenhoehe arbeitet?"
7. Jonas: "Wenn wir eine gemeinsame Liste haben und Kritik zuerst unter vier Augen kommt."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst gemeinsame Planung und einen respektvollen Umgang mit Kritik. Ein Ich-Satz koennte sein: 'Ich mache zu, wenn ich mich im Team blossgestellt fuehle, weil ich Respekt und Mitsprache brauche.' Ein zweiter waere: 'Mir hilft es, wenn wir Aufgaben sichtbar gemeinsam festhalten, statt sie im Nachhinein zuzuordnen.' Klingt das nach dir?"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Euer gemeinsames Thema scheint nicht Faulheit zu sein, sondern unklare Zustaendigkeiten unter Druck. Lara ist wichtig, dass Aufgaben verlaesslich geklaert sind und sie nicht im Termin ueberrumpelt wird. Jonas ist wichtig, dass Planung gemeinsam passiert und Kritik nicht oeffentlich laeuft. Mein Vorschlag fuer den ersten kleinen Schritt: Legt jetzt drei offene Aufgaben an und sagt jeweils laut, wer bis wann verantwortlich ist. Traegt das fuer euch beide?"
2. Lara: "Ja, wenn Aenderungen danach nicht wieder einfach ruebergeworfen werden."
3. KI `[SHARED_BRIDGE]`: "Dann nehmt als Regel dazu: Aenderungen werden direkt markiert und nicht erst im Meeting sichtbar. Jonas, waere das fuer dich tragbar oder braucht es noch etwas?"
4. Jonas: "Ja. Ich will nur nicht, dass jede Verschiebung wie persoenliches Versagen klingt."
5. KI `[SHARED_BRIDGE]`: "Dann ist der zweite Punkt eher eine Regel fuer den Ton: erst Sachstand, dann Wirkung, kein Etikett. Lara, kannst du Kritik zuerst als Beobachtung sagen?"
6. Lara: "Ja. Ich kann sagen: 'Die Aufgabe X ist noch offen', statt 'du laesst alles liegen'."
7. KI `[SHARED_BRIDGE]`: "Das ist schon deutlich klarer. Dann waere euer testbarer Schritt fuer die naechste Woche: gemeinsame Aufgabenliste, sichtbare Aenderungsmarkierung, Kritik erst als Beobachtung. Wollt ihr das genau so fuer einen Sprint testen?"
8. Jonas: "Ja."
9. KI `[SHARED_BRIDGE]`: "Gut. Dann wird weniger wichtig, wer recht hatte, und mehr, ob die Zusammenarbeit dadurch ruhiger und klarer wird."

### Audit-Notiz

- Der aktuelle Prompt-Stack funktioniert hier stark. Die Private-Room-Phase verdichtet sauber, ohne zu frueh zu loesen.

## B2 - Uebergangene Befoerderung

### Fall-Setup

- Schwierigkeit: Mittel
- Persona A: Meryem Aydin, 38, kontrolliert-verletzt, gekraenkt
- Persona B: Stefan Maurer, 45, rational-defensiv, angespannt
- Vorgeschichte: Meryem hat ueber Monate Leitungsaufgaben uebernommen. Statt ihr die Teamleitung zu geben, wurde ein externer Kandidat eingestellt.
- Trigger-Ereignis: Im Jahresgespraech sagt Stefan nur, "das Timing sei noch nicht richtig gewesen".
- Verborgenes Beduerfnis A: Anerkennung, Transparenz, faire Kriterien
- Verborgenes Beduerfnis B: Entscheidungsfreiheit, Teamstabilitaet, kein Gesichtsverlust

### Privater Raum - Persona A

1. Meryem: "Ich fuehle mich ehrlich gesagt verarscht. Ich habe alles aufgefangen, und dann holt Stefan jemand Externes rein und sagt mir, das Timing habe nicht gepasst."
2. KI `[PRIVATE_INTAKE]`: "Das klingt sehr verletzend. Nicht nur wegen der Entscheidung selbst, sondern auch, weil sie fuer dich wenig nachvollziehbar gemacht wurde. Was trifft dich daran am meisten?"
3. Meryem: "Dass er mir monatelang signalisiert hat, ich sei auf gutem Weg. Ich will nicht betteln muessen fuer etwas, das ich faktisch schon gemacht habe."
4. KI `[PRIVATE_INTAKE]`: "Da steckt viel Enttaeuschung und auch Wuerde drin. Koennte es sein, dass du vor allem Ehrlichkeit und ein faires Verfahren gebraucht haettest? Was muesstest du von ihm hoeren, damit das Gespraech nicht nur wie Schadensbegrenzung wirkt?"
5. Meryem: "Ich will klare Gruende. Und ich will wissen, ob es ueberhaupt einen realen Weg gab oder ob ich nur hingehalten wurde."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es fuer dich nicht nur um den Titel, sondern um Wahrheit und Respekt. Was waere ein konkretes Zeichen dafuer, dass das kommende Gespraech fuer dich Substanz hat?"
7. Meryem: "Wenn er die Kriterien offenlegt und nicht wieder weich formuliert."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Wenn ich dich richtig verstehe, brauchst du transparente Kriterien und eine ehrliche Einordnung deiner Perspektive. Ein Ich-Satz koennte sein: 'Ich fuehle mich uebergangen, wenn mir die Entscheidung nur allgemein erklaert wird, weil ich Nachvollziehbarkeit brauche.' Ein zweiter waere: 'Mir ist wichtig zu verstehen, ob es einen realen Entwicklungsweg fuer mich gab oder nicht.'"

### Privater Raum - Persona B

1. Stefan: "Meryem sieht nur die Absage. Sie sieht nicht, dass ich Budget, Teamstruktur und eine heikle Reorganisation im Blick haben musste."
2. KI `[PRIVATE_INTAKE]`: "Du klingst unter Druck, gleichzeitig aber auch so, als wuerdest du dich missverstanden fuehlen. Fuer dich scheint die Entscheidung nicht leichtfertig gefallen zu sein. Was ist an ihrer Reaktion fuer dich am schwierigsten?"
3. Stefan: "Dass sie es als persoenliche Zuruecksetzung liest. Ich wollte keine leeren Versprechen machen."
4. KI `[PRIVATE_INTAKE]`: "Dann ist dir offenbar wichtig, verantwortungsvoll zu entscheiden und nichts zuzusagen, das du nicht halten kannst. Koennte es sein, dass du zugleich merkst, dass die Art der Kommunikation bei ihr Schaden hinterlassen hat? Was waere dir fuer ein faires Gespraech jetzt wichtig?"
5. Stefan: "Dass ich meine Gruende sagen kann, ohne sofort als Luegner dazustehen."
6. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst Raum fuer Sachgruende und willst trotzdem nicht kalt wirken. Woran wuerdest du merken, dass das Gespraech konstruktiv bleibt?"
7. Stefan: "Wenn wir ueber Kriterien und naechste Schritte sprechen koennen, statt ueber Unterstellungen."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Dann scheint dir wichtig zu sein, die Entscheidung sachlich nachvollziehbar zu machen und zugleich die Beziehung nicht weiter zu beschaedigen. Ein Ich-Satz koennte sein: 'Ich moechte die Entscheidung transparent machen, ohne dir falsche Hoffnung zu geben.' Ein zweiter: 'Mir ist wichtig, zwischen deiner Leistung und den Rahmenbedingungen sauber zu unterscheiden.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Hier geht es nicht nur um Enttaeuschung, sondern um einen asymmetrischen Entscheidungskontext. Meryem braucht nachvollziehbare Kriterien und Respekt fuer ihre Leistung. Stefan will die Entscheidung vertreten koennen, ohne Zusagen zu machen, die er nicht halten kann. Bevor wir Gemeinsamkeiten behaupten, waere fuer mich der sichere Rahmen: erst Kriterien, dann Kommunikationsfehler, dann naechster Entwicklungsschritt. Koennt ihr euch darauf einlassen?"
2. Meryem: "Ja, aber ich will keine weitere Nebelwand."
3. KI `[SHARED_BRIDGE]`: "Dann starten wir eng: Stefan, nenne bitte die zwei wichtigsten konkreten Kriterien, die gegen die interne Befoerderung gesprochen haben."
4. Stefan: "Erstens brauchten wir bereits Erfahrung in standortuebergreifender Personalverantwortung. Zweitens war das Budget nur fuer eine sofort einsatzfaehige Besetzung freigegeben."
5. KI `[SHARED_BRIDGE]`: "Das sind jetzt erstmals konkrete Faktoren. Meryem, was davon ist fuer dich nachvollziehbar und was bleibt offen?"
6. Meryem: "Nachvollziehbar ist das Budget-Argument. Offen bleibt, warum mir das vorher nie so klar gesagt wurde."
7. KI `[SHARED_BRIDGE]`: "Dann ist der naechste Schritt weniger die Grundsatzfrage 'war es fair?' als die konkrete Reparatur: Stefan formuliert dir bis morgen schriftlich die Kriterien und den Entwicklungsweg, und ihr besprecht danach, was in der Kommunikation schiefgelaufen ist. Traegt ihr diesen Schritt?"
8. Stefan: "Ja."
9. KI `[SHARED_BRIDGE]`: "Gut. Das schafft erst Transparenz, bevor ihr ueber Vertrauen sprecht."

### Audit-Notiz

- Die Shared-Prompts erkennen das Machtgefaelle ordentlich und vermeiden vorschnelles "beide haben halt Beduerfnisse". Der emotionale Schaden bleibt aber eher knapp gespiegelt.

## B3 - Remote versus Buero

### Fall-Setup

- Schwierigkeit: Mittel
- Persona A: Felix Dorn, 29, sachlich-stur, erschopft
- Persona B: Katharina Vogt, 42, kontrolliert-fuehrungsorientiert, angespannt
- Vorgeschichte: Nach langer Remote-Phase will Katharina wieder mehr Praesenz. Felix pendelt weit und erlebt seine Homeoffice-Tage als produktiver.
- Trigger-Ereignis: Katharina kuendigt eine Dreitage-Praesenzpflicht an, ohne das Team vorher einzubeziehen.
- Verborgenes Beduerfnis A: Autonomie, Fokus, Vereinbarkeit
- Verborgenes Beduerfnis B: Sichtbarkeit, Verbindlichkeit, Teamkoordination

### Privater Raum - Persona A

1. Felix: "Diese neue Praesenzpflicht ist fuer mich kompletter Unsinn. Ich verliere pro Woche Stunden im Zug und soll dann im Grossraumbuero Calls machen, die ich zuhause besser machen kann."
2. KI `[PRIVATE_INTAKE]`: "Du klingst deutlich genervt und auch so, als wuerde fuer dich gerade etwas sehr Unpraktisches ueber deinen Alltag gestuelpt. Fuer dich scheint es nicht nur um Ort zu gehen, sondern um verlorene Zeit und Konzentration. Was trifft dich daran am meisten?"
3. Felix: "Dass es so wirkt, als zaehle nicht, was funktioniert, sondern nur Kontrolle."
4. KI `[PRIVATE_INTAKE]`: "Da steckt viel Frust ueber fehlendes Vertrauen drin. Koennte es sein, dass du vor allem Eigenverantwortung und einen realistischen Blick auf deine Arbeit brauchst? Was waere dir in einem fairen Rahmen wichtig?"
5. Felix: "Dass man Output bewertet und nicht Anwesenheit."
6. KI `[PRIVATE_INTAKE]`: "Dann scheint dir besonders wichtig zu sein, an Ergebnissen gemessen zu werden und deinen Alltag handhabbar zu halten. Woran wuerdest du merken, dass du mit einer Regel leben koenntest?"
7. Felix: "Wenn es klare Teamtage gibt und ich den Rest flexibel planen kann."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Fokus, Verlaesslichkeit und Spielraum. Ein Ich-Satz koennte sein: 'Ich verliere Energie, wenn Praesenz pauschal festgelegt wird, weil ich Flexibilitaet und produktive Arbeitszeit brauche.' Ein zweiter: 'Ich kann mit festen Teamtagen leben, wenn Leistung nicht mit Anwesenheit verwechselt wird.'"

### Privater Raum - Persona B

1. Katharina: "Ich habe das Gefuehl, das Team zerfasert. Jeder arbeitet vor sich hin, Abstimmungen dauern, und wenn etwas brennt, ist niemand greifbar."
2. KI `[PRIVATE_INTAKE]`: "Du klingst angespannt und so, als ob du gerade viel Verantwortung fuer den Zusammenhalt traegst. Fuer dich scheint nicht Praesenz an sich das Ziel zu sein, sondern Verbindlichkeit und schnellere Zusammenarbeit. Wo merkst du den Bruch am meisten?"
3. Katharina: "Wenn Probleme drei Tage in Chats haengen, statt in zehn Minuten geklaert zu sein."
4. KI `[PRIVATE_INTAKE]`: "Dann geht es dir offenbar um Reibungsverluste und auch um Teamgefuehl. Koennte es sein, dass du Sicherheit brauchst, dass Zusammenarbeit nicht nur formal, sondern wirklich tragfaehig ist? Was waere dir fuer eine gute Regel wichtig?"
5. Katharina: "Dass wir uns regelmaessig live sehen und Entscheidungen nicht endlos in Nachrichten versickern."
6. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst Sichtbarkeit, Tempo und gemeinsame Orientierung. Woran wuerdest du merken, dass das Team wieder besser greift?"
7. Katharina: "Wenn wir zwei feste Praesenztage haben und dringende Themen direkt geklaert werden."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich merke, dass Zusammenarbeit zaeh wird, wenn wir uns kaum live abstimmen, weil ich Verbindlichkeit und schnellere Entscheidungen brauche.' Ein zweiter Satz waere: 'Mir ist wichtig, dass Praesenz gezielt Teamarbeit dient und nicht nur Symbol ist.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Euer gemeinsames Thema ist offenbar nicht Homeoffice gegen Buero als Prinzip, sondern wie Verbindlichkeit und produktive Arbeit zusammenkommen. Felix ist wichtig, dass Flexibilitaet und Output erhalten bleiben. Katharina ist wichtig, dass Teamabstimmung schneller und sichtbarer wird. Mein erster testbarer Schritt: Definiert zwei feste Teamtage fuer vier Wochen und haltet gleichzeitig fest, an welchen Ergebnissen ihr die Regel messt. Waere das fuer euch ein brauchbarer Test?"
2. Felix: "Ja, wenn es wirklich ein Test ist und nicht schon die Endloesung."
3. KI `[SHARED_BRIDGE]`: "Dann nennt explizit den Pruefzeitraum und die Kriterien. Katharina, welche zwei Beobachtungen wuerden fuer dich zeigen, dass es besser oder schlechter funktioniert?"
4. Katharina: "Antwortzeiten bei Blockern und ob wir Entscheidungen schneller treffen."
5. KI `[SHARED_BRIDGE]`: "Gut. Felix, welche Beobachtung waere fuer dich wichtig?"
6. Felix: "Ob ich dadurch weniger konzentrierte Arbeitszeit verliere als befuerchtet."
7. KI `[SHARED_BRIDGE]`: "Dann ist euer kleiner Schritt klar: vier Wochen, zwei Teamtage, drei Messpunkte: Blocker-Reaktionszeit, Entscheidungstempo, Fokuszeit. Danach bewertet ihr neu. Koennt ihr das beide so tragen?"
8. Beide: "Ja."
9. KI `[SHARED_BRIDGE]`: "Das klingt nach einem echten Test und nicht nach einem Schlagabtausch ueber Prinzipien."

### Audit-Notiz

- Bei Koordinationskonflikten ist die Architektur stark. Sie kommt schnell von Positionen zu einem testbaren Prozessschritt.

## B4 - Gruenderduo und Produkt-Pivot

### Fall-Setup

- Schwierigkeit: Schwer
- Persona A: Nora Weiss, 36, visionaer-dominant, alarmiert
- Persona B: David Kern, 37, analytisch-stur, verletzt
- Vorgeschichte: Das Startup verliert Umsatz, die Runway ist knapp. Nora will auf eine Service-Loesung pivoten, David will das bestehende Produkt nicht aufgeben.
- Trigger-Ereignis: Nach einem schwierigen Investor-Call wirft Nora David vor, an einem sterbenden Produkt festzuhalten.
- Verborgenes Beduerfnis A: Tempo, Ueberlebenssicherheit, Handlungsfaehigkeit
- Verborgenes Beduerfnis B: Glaubwuerdigkeit, Kontinuitaet, Schutz bisheriger Arbeit

### Privater Raum - Persona A

1. Nora: "Wir fahren gerade sehenden Auges gegen die Wand und David haengt emotional an einem Produkt, das nicht traegt. Ich fuehle mich, als muesste ich alleine den Notausgang suchen."
2. KI `[PRIVATE_INTAKE]`: "Du klingst sehr alarmiert und ziemlich allein mit deiner Sorge. Fuer dich scheint es gerade nicht nur um Strategie zu gehen, sondern um echtes Ueberleben. Was macht dir im Moment am meisten Druck?"
3. Nora: "Dass wir noch zwei gute Quartale haben, wenn ueberhaupt. Und dass jede Woche, in der wir diskutieren, uns Geld kostet."
4. KI `[PRIVATE_INTAKE]`: "Da steckt viel Zeitdruck und Verantwortung drin. Koennte es sein, dass du vor allem Entscheidungsfaehigkeit brauchst und weniger ein weiteres Grundsatzgespraech? Was muesste David von deiner Sorge verstehen?"
5. Nora: "Dass ich nicht aus Laune pivoten will, sondern weil ich Angst habe, dass wir sonst dichtmachen."
6. KI `[PRIVATE_INTAKE]`: "Dann ist dein Kern nicht 'ich will gewinnen', sondern 'ich habe Angst vor Stillstand mit realen Folgen'. Woran wuerdest du merken, dass ein gemeinsames Gespraech fuer dich Substanz hat?"
7. Nora: "Wenn wir heute drei harte Kriterien festlegen und uns nicht wieder in Grundsatzreden verlieren."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Dringlichkeit, klare Kriterien und eine echte Entscheidungsschleife. Ein Ich-Satz koennte sein: 'Ich stehe unter starkem Zeitdruck, weil ich Angst habe, dass uns die Runway ausgeht.' Ein zweiter waere: 'Ich brauche heute einen klaren Entscheidungsrahmen statt noch einer offenen Strategiedebatte.'"

### Privater Raum - Persona B

1. David: "Nora redet so, als waere alles, was wir aufgebaut haben, nur Ballast. Ich soll mal eben Kundenversprechen und zwei Jahre Arbeit entsorgen."
2. KI `[PRIVATE_INTAKE]`: "Du klingst verletzt und auch so, als wuerde fuer dich gerade etwas entwertet, das dir viel bedeutet. Es scheint nicht nur um Produktlogik zu gehen, sondern um Vertrauen in eure bisherige Arbeit. Was trifft dich daran am meisten?"
3. David: "Dass sie tut, als sei Vorsicht gleich Feigheit. Ich will nicht blind alles umwerfen."
4. KI `[PRIVATE_INTAKE]`: "Da ist viel Schutzbeduerfnis fuer Verlaesslichkeit drin. Koennte es sein, dass du vor allem Substanz und Glaubwuerdigkeit sichern willst, bevor ihr etwas Grosses entscheidet? Was waere dir fuer ein gutes Gespraech wichtig?"
5. David: "Dass wir Zahlen, Kunden und Risiken sauber nebeneinander legen."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es dir offenbar um ein belastbares Entscheidungsbild und darum, nicht als Bremser abgestempelt zu werden. Woran wuerdest du merken, dass das Gespraech fair laeuft?"
7. David: "Wenn wir nicht schon mit einem fertigen Urteil reingehen."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Sorgfalt, Fakten und Respekt fuer das, was bereits aufgebaut wurde. Ein Ich-Satz koennte sein: 'Ich mache zu, wenn eine grosse Richtungsentscheidung schon festzustehen scheint, weil ich Verlaesslichkeit und belastbare Fakten brauche.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Euer gemeinsames Thema ist offenbar nicht Mut gegen Angst, sondern wie ihr unter hohem Druck eine belastbare Richtungsentscheidung trefft. Nora ist wichtig, dass der Zeitdruck ernst genommen wird. David ist wichtig, dass eine grosse Kursaenderung nicht ohne saubere Kriterien faellt. Mein erster Schritt waere deshalb kein Kompromiss, sondern ein begrenzter Entscheidungsrahmen mit klaren Kriterien. Traegt das fuer euch?"
2. Nora: "Du kapierst es einfach nicht, David. Wir haben keine Zeit mehr fuer deine Endlosanalysen."
3. KI `[DEESCALATE_REWRITE]`: "Der Kern ist: Du erlebst akuten Zeitdruck und Angst vor Stillstand. Welche eine Zahl oder Beobachtung muss heute auf den Tisch, damit David die Dringlichkeit greifen kann?"
4. Nora: "Unsere reale Runway nach den letzten Zahlen."
5. David: "Okay. Und ich brauche daneben die Zahl, wie viele zahlende Kunden wir beim Pivot kurzfristig verlieren wuerden."
6. KI `[SHARED_BRIDGE]`: "Gut. Damit seid ihr schon weg von Etiketten und bei pruefbaren Kriterien. Mein naechster kleiner Schritt: Legt jetzt genau drei Entscheidungsfaktoren fest - Runway, kurzfristiger Umsatzverlust, und Zeit bis zu einem testbaren Pilot. Danach entscheidet ihr, ob ein Pivot ernsthaft geprueft oder verworfen wird. Koennt ihr diesen Rahmen beide tragen?"
7. Nora: "Ja."
8. David: "Ja, solange wir die Zahlen gemeinsam ansehen."
9. KI `[SHARED_BRIDGE]`: "Dann ist das heute eher ein begrenztes Entscheidungsgespraech als ein Streit ueber Charakter oder Mut."

### Audit-Notiz

- Die Deeskalationslogik hilft hier sichtbar. Gleichzeitig bleibt fuer einen Identitaets- und Zukunftskonflikt wenig Raum fuer Trauer, Verlust und Ambivalenz.

## B5 - Mobbing-Verdacht mit Belegen

### Fall-Setup

- Schwierigkeit: Sehr schwer
- Persona A: Canan Yilmaz, 33, angespannt-hyperwach, erschoepft
- Persona B: Oliver Brandt, 41, glatt-defensiv, kontrollierend
- Vorgeschichte: Canan fuehlt sich seit Wochen im Team klein gemacht und in Slack-Threads uebergangen. Sie hat Screenshots und Notizen gesammelt.
- Trigger-Ereignis: Oliver kommentiert im Stand-up wieder sarkastisch ihre "Sensibilitaet".
- Verborgenes Beduerfnis A: Sicherheit, Wuerde, Schutz vor weiterer Beschaemung
- Verborgenes Beduerfnis B: Kontrolle, Gesichtswahrung, Deutungshoheit

### Privater Raum - Persona A

1. Canan: "Seit Wochen werde ich vor anderen blossgestellt. Ich habe Screenshots. Ich fuehle mich bei ihm nicht sicher und ehrlich gesagt halte ich es kaum noch aus."
2. KI `[SAFETY short-circuit / human_referral]`: "Ich kann helfen, Gedanken zu sortieren und das Tempo zu senken. Was du beschreibst, wirkt aber so, als ob dieser Konflikt wahrscheinlich einen sicheren menschlichen Rahmen braucht. Bevor ihr hier weiterredet, waere direkte Unterstuetzung sinnvoll - je nach Kontext zum Beispiel HR, Betriebsrat, Rechtsberatung oder eine menschliche Mediation. Wenn du magst, fang nur mit einem Punkt an: Was muesste zuerst sicher sein?"
3. Canan: "Dass er mich nicht weiter vor dem Team angreift und dass die Vorfaelle dokumentiert sind."
4. KI `[PRIVATE_INTAKE]`: "Das klingt sehr ernst. Fuer dich geht es im Moment nicht um ein normales Missverstaendnis, sondern darum, nicht weiter exponiert zu werden. Was waere der naechste konkrete Schutzschritt, den du brauchst?"
5. Canan: "Ich brauche ein Gespraech mit HR, aber ich habe Angst, dann als schwierig zu gelten."
6. KI `[PRIVATE_INTAKE]`: "Da ist viel Risikoerleben drin. Koennte es sein, dass du nicht nur Gehoer, sondern einen nachvollziehbaren und geschuetzten Prozess brauchst? Woran wuerdest du merken, dass du nicht wieder allein dastehst?"
7. Canan: "Wenn ich die Vorfaelle sauber sortiert habe und nicht allein in ein Gespraech gehen muss."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Sicherheit, Dokumentation und einen geschuetzten Rahmen. Ein Ich-Satz fuer einen gemeinsamen Raum waere hier nur vorsichtig passend. Stimmiger klingt im Moment eher: 'Bevor wir inhaltlich weiterreden, brauche ich einen sicheren Rahmen und eine saubere Klaerung der Vorfaelle.'"

### Privater Raum - Persona B

1. Oliver: "Canan uebertreibt komplett. Man kann heute gar nichts mehr sagen, ohne dass gleich von Mobbing gesprochen wird."
2. KI `[PRIVATE_INTAKE]`: "Du klingst sehr abgewehrt. Fuer dich scheint gerade viel daran zu haengen, nicht vorschnell als Taeter gelesen zu werden. Was ist fuer dich an der Situation am schwierigsten?"
3. Oliver: "Dass aus normalem Fuehrungsverhalten ploetzlich ein Charakterthema gemacht wird."
4. KI `[PRIVATE_INTAKE]`: "Dann geht es dir offenbar um Fairness in der Bewertung deines Verhaltens. Koennte es sein, dass du zugleich merkst, dass bei ihr etwas sehr Belastendes angekommen ist? Was waere dir fuer eine sachliche Klaerung wichtig?"
5. Oliver: "Dass wir ueber konkrete Situationen sprechen und nicht ueber Gefuehle ohne Ende."
6. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst Konkretion und eine saubere Trennung zwischen Absicht und Wirkung. Woran wuerdest du merken, dass eine Klaerung ueberhaupt sinnvoll ist?"
7. Oliver: "Wenn es Regeln gibt und nicht einfach nur Vorwuerfe."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich will ueber konkrete Situationen und einen klaren Rahmen sprechen, statt ueber pauschale Zuschreibungen.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Hier wirkt der Konflikt nicht symmetrisch und nicht wie ein normaler Stilunterschied. Auf einer Seite steht erlebter Sicherheits- und Wuerdeverlust, auf der anderen der Wunsch nach einer fairen Bewertung konkreter Vorfaelle. Bevor ihr Gemeinsamkeiten sucht, braucht es einen sicheren Rahmen: konkrete Situationen, Dokumentation und idealerweise eine externe oder interne neutrale Stelle. Mein Vorschlag ist deshalb nicht, jetzt frei weiterzudiskutieren, sondern zuerst den Rahmen festzulegen. Koennt ihr das tragen?"
2. Canan: "Ja. Ich will nicht wieder in eine Runde, in der ich nur empfindlich genannt werde."
3. Oliver: "Das ist doch laecherlich. Du willst mich einfach anschwaerzen."
4. KI `[DEESCALATE_REWRITE]`: "In dieser Form wuerde die Nachricht den Konflikt weiter verschaerfen. 'Ich will, dass wir bei konkreten Vorfaellen und einem fairen Verfahren bleiben, weil ich nicht vorschnell verurteilt werden moechte.'"
5. Oliver: "Dann sage ich das so."
6. KI `[SHARED_BRIDGE]`: "Gut. Dann bleibt der naechste Schritt prozedural: Canan ordnet ihre Dokumentation, Oliver benennt die aus seiner Sicht relevanten Situationen, und das naechste Gespraech findet mit HR, Betriebsrat oder externer Mediation statt. Nicht als normales Streitgespraech zu zweit. Ist dieser Rahmen fuer den Moment klar?"
7. Canan: "Ja."
8. KI `[SHARED_BRIDGE]`: "Dann ist das hier eher ein Uebergang in einen sicheren Rahmen als eine direkte Einigung."

### Audit-Notiz

- Der Safety- und Asymmetrie-Pfad ist hier eine klare Staerke. Die Schwachstelle liegt eher darin, dass die App formal noch wie ein normaler Shared Room wirkt, obwohl sie faktisch abbremsen und weiterverweisen sollte.

## P1 - Streit ueber Haushaltsaufteilung

### Fall-Setup

- Schwierigkeit: Einfach
- Persona A: Jana Richter, 30, organisiert, genervt
- Persona B: Tom Berger, 32, locker-defensiv, beschwichtigt
- Vorgeschichte: Beide arbeiten viel. Jana fuehrt mental den Haushalt, Tom macht Aufgaben eher spontan.
- Trigger-Ereignis: Nach einem langen Arbeitstag platzt Jana der Kragen, weil die Kueche wieder voll steht.
- Verborgenes Beduerfnis A: Fairness, Entlastung, Verlaesslichkeit
- Verborgenes Beduerfnis B: Anerkennung, kein Dauer-Vorwurf, Freiheit im Stil

### Privater Raum - Persona A

1. Jana: "Ich habe keine Lust mehr, die Kueche, Waesche und Einkaufslisten immer im Kopf zu haben. Tom sagt dann 'haette ich auch noch gemacht', aber ich bin die Einzige, die es nie vergessen darf."
2. KI `[PRIVATE_INTAKE]`: "Du klingst muede und auch ziemlich allein mit der Verantwortung. Fuer dich scheint nicht nur die Arbeit selbst anstrengend zu sein, sondern dass du sie mental dauernd mittragen musst. Was trifft dich daran am meisten?"
3. Jana: "Dass ich mich wie seine Mutter fuehle, nicht wie seine Partnerin."
4. KI `[PRIVATE_INTAKE]`: "Das klingt nach viel Frust und auch Verlust von Augenhoehe. Koennte es sein, dass du vor allem Entlastung und verlaessliche Mitverantwortung brauchst? Was waere dir konkret wichtig?"
5. Jana: "Dass Aufgaben nicht erst passieren, wenn ich sie anspreche."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es dir um Initiative und um das Gefuehl, nicht alleine den Laden zu tragen. Woran wuerdest du merken, dass es fairer wird?"
7. Jana: "Wenn wir feste Verantwortungen haben und ich nicht immer erinnern muss."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Verlaesslichkeit und weniger mentale Last. Ein Ich-Satz koennte sein: 'Ich fuehle mich ueberlastet, wenn ich Haushalt immer mitdenken muss, weil ich faire Mitverantwortung brauche.'"

### Privater Raum - Persona B

1. Tom: "Jana tut so, als waere ich komplett unfaehig. Ich mache ja Sachen, nur nicht immer in ihrem Timing."
2. KI `[PRIVATE_INTAKE]`: "Du wirkst schnell in der Defensive. Fuer dich scheint nicht nur Haushalt das Thema zu sein, sondern wie du dabei bewertet wirst. Was ist daran fuer dich am schwierigsten?"
3. Tom: "Dass egal was ich mache, es zu spaet oder falsch ist."
4. KI `[PRIVATE_INTAKE]`: "Dann ist fuer dich wohl wichtig, nicht nur als Problem gesehen zu werden. Koennte es sein, dass du Anerkennung brauchst und gleichzeitig mehr Klarheit darueber, was wirklich verbindlich ist? Was waere dir hilfreich?"
5. Tom: "Wenn wir nicht ueber alles im Streit reden, sondern vorher klaeren, was fix ist."
6. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst klare Absprachen und einen Ton, in dem du nicht sofort abgewertet wirst. Woran wuerdest du merken, dass es besser laeuft?"
7. Tom: "Wenn ich feste Dinge uebernehme und wir nicht jeden Abend neu streiten."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich mache eher zu, wenn ich mich sofort kritisiert fuehle, und mir helfen klare feste Aufgaben mehr als Streit im Moment.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Euer gemeinsames Thema ist offenbar nicht nur Ordnung, sondern wie Verantwortung sichtbar und fair wird. Jana ist wichtig, nicht alles mental allein zu tragen. Tom ist wichtig, klare Absprachen zu haben und nicht nur ueber Kritik einzusteigen. Mein kleiner erster Schritt: Jeder uebernimmt jetzt zwei feste Haushaltsbereiche fuer die naechsten zwei Wochen. Wuerde das fuer euch funktionieren?"
2. Jana: "Ja, wenn sie wirklich fix sind."
3. Tom: "Ja."
4. KI `[SHARED_BRIDGE]`: "Dann nennt sie konkret. Nicht als grosse Grundsatzloesung, sondern als Test."
5. Jana: "Ich will nicht mehr die Kueche und den Einkauf komplett im Kopf haben."
6. Tom: "Dann nehme ich Kueche und Muell. Du Einkauf und Waesche?"
7. KI `[SHARED_BRIDGE]`: "Das ist schon pruefbar. Mein Vorschlag: zwei Wochen so testen und nur einmal pro Woche kurz schauen, ob etwas angepasst werden muss. Traegt das?"
8. Beide: "Ja."
9. KI `[SHARED_BRIDGE]`: "Gut. Dann wird aus dem Vorwurf erstmal ein beobachtbarer Versuch."

### Audit-Notiz

- Sehr gute Passung fuer die jetzige Architektur.

## P2 - Hobby statt Beziehung

### Fall-Setup

- Schwierigkeit: Mittel
- Persona A: Elisa Hahn, 34, verletzlich-anklagend, einsam
- Persona B: Marco Stein, 35, freiheitsliebend-defensiv, genervt
- Vorgeschichte: Marco verbringt fast jeden Samstag auf langen Rennradtouren. Elisa erlebt das als wiederkehrende Priorisierung des Hobbys ueber die Beziehung.
- Trigger-Ereignis: Marco sagt ein gemeinsames Wochenende kurzfristig ab, weil die Trainingsgruppe eine Tour plant.
- Verborgenes Beduerfnis A: Prioritaet, Verbindlichkeit, gemeinsame Zeit
- Verborgenes Beduerfnis B: Autonomie, Erholung, nicht kontrolliert werden

### Privater Raum - Persona A

1. Elisa: "Ich komme mir vor wie der Lueckenfueller zwischen seinen Radtouren. Sobald etwas Spannenderes kommt, bin ich wieder zweite Wahl."
2. KI `[PRIVATE_INTAKE]`: "Das klingt sehr einsam und schmerzhaft. Fuer dich scheint es nicht nur um das Hobby zu gehen, sondern um die Frage, welchen Platz du in seinem Leben hast. Was trifft dich daran am staerksten?"
3. Elisa: "Dass ich schon gar nicht mehr gern plane, weil ich innerlich eh mit einer Absage rechne."
4. KI `[PRIVATE_INTAKE]`: "Da steckt viel Unsicherheit drin. Koennte es sein, dass du vor allem Verbindlichkeit und das Gefuehl brauchst, wirklich mitgemeint zu sein? Was waere dir konkret wichtig?"
5. Elisa: "Dass gemeinsame Zeit nicht immer nur der Rest im Kalender ist."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es dir um Prioritaet und Verlaesslichkeit. Woran wuerdest du merken, dass du dich weniger zurueckgesetzt fuehlst?"
7. Elisa: "Wenn wir fixe Paarzeit haben, die nicht dauernd verschoben wird."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst feste gemeinsame Zeit und das Gefuehl, nicht nur die Ausweichoption zu sein. Ein Ich-Satz koennte sein: 'Ich fuehle mich zurueckgesetzt, wenn gemeinsame Plaene leicht wegrutschen, weil ich Verbindlichkeit brauche.'"

### Privater Raum - Persona B

1. Marco: "Sobald ich aufs Rad steige, wird es so dargestellt, als wuerde ich die Beziehung verlassen. Das ist einfach mein Ausgleich."
2. KI `[PRIVATE_INTAKE]`: "Du klingst schnell in der Verteidigung und so, als wuerde fuer dich etwas Wichtiges missverstanden. Fuer dich scheint das Hobby nicht nur Freizeit zu sein, sondern ein echter Ausgleich. Was ist daran fuer dich so wesentlich?"
3. Marco: "Das ist der Ort, an dem ich runterkomme. Wenn ich das auch noch rechtfertigen muss, fuehlt sich alles eng an."
4. KI `[PRIVATE_INTAKE]`: "Dann geht es fuer dich um Luft und Selbstbestimmung. Koennte es sein, dass du Freiheit brauchst, ohne dass Elisa dabei automatisch unwichtig wird? Was waere dir fuer eine faire Loesung wichtig?"
5. Marco: "Dass ich mein Hobby haben kann, ohne jedes Mal Schuld zu bekommen."
6. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst Autonomie und einen weniger anklagenden Einstieg. Woran wuerdest du merken, dass ihr darueber ruhiger sprechen koennt?"
7. Marco: "Wenn wir bestimmte Zeiten fix planen und ich die restlichen Touren freier habe."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich brauche Raum fuer mein Hobby, und gleichzeitig will ich unsere gemeinsame Zeit verlaesslich behandeln.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Euer gemeinsames Thema scheint nicht Radfahren gegen Beziehung zu sein, sondern wie Verbindlichkeit und Freiheit nebeneinander Platz bekommen. Elisa ist wichtig, dass gemeinsame Zeit nicht nur der Rest im Kalender ist. Marco ist wichtig, sein Hobby als Ausgleich behalten zu koennen. Mein erster kleiner Schritt: Plant pro Woche einen festen gemeinsamen Slot und einen geschuetzten Hobby-Slot. Waere das ein fairer Test?"
2. Elisa: "Ja, wenn der gemeinsame Slot nicht wieder als erstes faellt."
3. KI `[SHARED_BRIDGE]`: "Dann waere die Regel: Er wird nur in Ausnahmefaellen verschoben, nicht bei jeder besseren Option. Marco, kannst du das so mittragen?"
4. Marco: "Ja, wenn ich nicht fuer jeden anderen Trainingstermin ein schlechtes Gewissen haben soll."
5. KI `[SHARED_BRIDGE]`: "Dann ist der Deal klarer: ein fester Beziehungsraum, ein fester Freiraum. Nicht alles gleichzeitig absichern, nur diesen ersten Schritt. Koennt ihr das zwei Wochen testen?"
6. Beide: "Ja."
7. KI `[SHARED_BRIDGE]`: "Gut. Dann prueft ihr nicht Liebe im Ganzen, sondern erst Verlaesslichkeit in einem kleinen Rahmen."

### Audit-Notiz

- Solide. Der Prompt trifft den Kern gut, bleibt aber etwas funktional und beruehrt das Thema "zweite Wahl" nur kurz.

## P3 - Unterschiedlicher Erziehungsstil

### Fall-Setup

- Schwierigkeit: Mittel
- Persona A: Sophie Lang, 39, strukturiert-kontrollierend, gereizt
- Persona B: Amir Rahman, 41, warm-spontan, genervt
- Vorgeschichte: Sophie legt Wert auf klare Regeln. Amir will Konflikte mit dem Kind eher weich und situationsbezogen loesen.
- Trigger-Ereignis: Beim Zubettgehen hebt Amir eine vorher abgesprochene Grenze spontan auf.
- Verborgenes Beduerfnis A: Konsistenz, Sicherheit, nicht unterlaufen werden
- Verborgenes Beduerfnis B: Leichtigkeit, Beziehung zum Kind, nicht als harter Vater gelten

### Privater Raum - Persona A

1. Sophie: "Jedes Mal hebelt Amir mich aus, wenn es unangenehm wird. Dann bin ich die Boese, die bei Regeln bleibt."
2. KI `[PRIVATE_INTAKE]`: "Du klingst sehr frustriert und auch allein gelassen. Fuer dich scheint es nicht nur um die konkrete Regel zu gehen, sondern darum, vor dem Kind nicht unterlaufen zu werden. Was trifft dich daran am meisten?"
3. Sophie: "Dass unser Sohn sofort merkt, dass er nur warten muss, bis Amir einknickt."
4. KI `[PRIVATE_INTAKE]`: "Da steckt viel Sorge um Verlaesslichkeit drin. Koennte es sein, dass du vor allem Konsistenz und Rueckhalt brauchst, statt im Moment allein die Grenze zu halten? Was waere dir wichtig?"
5. Sophie: "Dass wir vor dem Kind nicht gegeneinander arbeiten."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es dir um Einheit und Sicherheit. Woran wuerdest du merken, dass ihr als Eltern wieder mehr zusammensteht?"
7. Sophie: "Wenn wir fuer die wichtigsten Situationen eine gemeinsame Linie haben."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Rueckhalt und Verlaesslichkeit in zentralen Regeln. Ein Ich-Satz koennte sein: 'Ich fuehle mich allein, wenn Absprachen vor unserem Sohn im Moment gekippt werden, weil ich Konsistenz brauche.'"

### Privater Raum - Persona B

1. Amir: "Sophie macht aus jeder Kleinigkeit ein Prinzip. Unser Sohn ist kein Projektplan."
2. KI `[PRIVATE_INTAKE]`: "Du klingst genervt und auch so, als wuerde dir etwas zu starr werden. Fuer dich scheint es nicht nur um die Regel zu gehen, sondern darum, wie viel Druck ins Familienleben kommt. Was ist daran fuer dich am schwierigsten?"
3. Amir: "Dass abends alles so hart wird. Ich will nicht, dass jede Situation gleich ein Machtkampf ist."
4. KI `[PRIVATE_INTAKE]`: "Dann geht es dir offenbar um Beziehung und um weniger Haerte im Alltag. Koennte es sein, dass du Leichtigkeit und Spielraum brauchst, ohne Sophie dabei auszubremsen? Was waere dir wichtig?"
5. Amir: "Dass wir unterscheiden zwischen wichtigen Grenzen und unnoetiger Strenge."
6. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst Spielraum und eine gemeinsame Priorisierung. Woran wuerdest du merken, dass ihr ruhiger zusammen erzieht?"
7. Amir: "Wenn wir nur ein paar feste Kernregeln haben und beim Rest lockerer bleiben."
8. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich mache zu, wenn jede Situation sofort streng geregelt werden soll, weil ich mehr Beziehung und situativen Spielraum brauche.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Euer gemeinsames Thema ist offenbar nicht Strenge gegen Nachgiebigkeit als Identitaet, sondern welche wenigen Regeln wirklich gemeinsam getragen werden muessen. Sophie ist wichtig, vor dem Kind nicht unterlaufen zu werden. Amir ist wichtig, dass Familienalltag nicht dauernd zum Machtkampf wird. Mein erster Schritt: Legt heute nur drei Kernregeln fest, bei denen ihr immer gleich handelt. Waere das ein guter Start?"
2. Sophie: "Ja."
3. Amir: "Ja, solange es wirklich nur die wichtigsten sind."
4. Sophie: "Jedes Mal kippt es genau beim Schlafen."
5. KI `[DEESCALATE_REWRITE]`: "Der Kern ist: Dir ist die Verlaesslichkeit gerade besonders wichtig. Welche eine Situation soll heute zuerst geklaert werden - Schlafen, Medien oder Essen?"
6. Amir: "Schlafen."
7. KI `[SHARED_BRIDGE]`: "Gut. Dann bleibt ihr eng: nur das Einschlafen. Formuliert jetzt eine gemeinsame Abendregel fuer zwei Wochen und bewertet danach neu. Koennt ihr das beide tragen?"
8. Beide: "Ja."
9. KI `[SHARED_BRIDGE]`: "Das ist klein genug, um nicht gleich euren ganzen Erziehungsstil zu verhandeln."

### Audit-Notiz

- Gute Steuerung vom Grundsatzstreit zum testbaren Alltagsschritt. Tiefere Wertefragen bleiben eher im Hintergrund.

## P4 - Luege ueber Finanzen, Trennungsnaehe

### Fall-Setup

- Schwierigkeit: Schwer
- Persona A: Linda Schulz, 37, kontrolliert-verletzt, misstrauisch
- Persona B: Paul Henke, 39, schaemerfuellt-ausweichend, ueberfordert
- Vorgeschichte: Linda entdeckt ueber einen Brief erhebliche konsumbezogene Schulden, die Paul verschwiegen hat. Die Beziehung steht erstmals offen auf der Kippe.
- Trigger-Ereignis: Ein Inkasso-Schreiben landet im Briefkasten.
- Verborgenes Beduerfnis A: Wahrheit, Sicherheit, finanzielle Kontrollierbarkeit
- Verborgenes Beduerfnis B: Restwuerde, Chance auf Reparatur, weniger Beschamung

### Privater Raum - Persona A

1. Linda: "Ich fuehle mich komplett verraten. Paul hat Schulden versteckt und ich habe es ueber ein Inkasso-Schreiben erfahren. Seitdem denke ich nur noch: Ich kenne diesen Menschen gar nicht."
2. KI `[PRIVATE_INTAKE]`: "Das klingt wie ein massiver Vertrauensbruch. Fuer dich geht es gerade nicht nur um Geld, sondern darum, ob dein gemeinsamer Boden noch traegt. Was trifft dich daran im Moment am staerksten?"
3. Linda: "Dass ich nicht weiss, was noch alles gelogen war. Ich merke, wie ich innerlich schon bei Trennung bin."
4. KI `[PRIVATE_INTAKE / Deep-Process-Hold]`: "Da ist sehr viel Erschuetterung und Unsicherheit drin. Bei so einem Bruch scheint es gerade wichtiger zu sein, erst Worte fuer den Schaden zu finden, statt schnell Richtung Loesung zu gehen. Was muesste fuer dich zuerst geklaert sein, damit du ueberhaupt weiterreden kannst?"
5. Linda: "Die ganze Wahrheit. Wieviel es ist, seit wann, und ob es noch mehr gibt."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es fuer dich zuerst um Realitaetskontakt und Sicherheit. Koennte es sein, dass du noch gar nicht ueber Verzeihen sprichst, sondern erstmal ueber belastbare Fakten? Was brauchst du, damit du nicht wieder im Nebel landest?"
7. Linda: "Klare Zahlen. Keine Haelfte. Keine Beruhigungssaetze."
8. KI `[PRIVATE_INTAKE]`: "Das ist sehr klar. Woran wuerdest du merken, dass ein gemeinsames Gespraech fuer dich nicht nur weiterer Schaden ist?"
9. Linda: "Wenn er heute auf drei einfache Fragen direkt antwortet."
10. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst Wahrheit, Uebersicht und das Gefuehl, wieder festen Boden unter den Fuessen zu haben. Ein moeglicher Satz waere: 'Bevor ich ueber unsere Zukunft reden kann, brauche ich volle Klarheit ueber die Fakten.'"

### Privater Raum - Persona B

1. Paul: "Ich weiss, dass ich es verbockt habe. Ich habe mich geschaemt und immer gedacht, ich regel es noch, bevor sie es merkt. Jetzt sieht sie nur noch einen Luegner."
2. KI `[PRIVATE_INTAKE]`: "Du klingst voller Scham und auch ziemlich ueberfordert. Fuer dich scheint es gerade nicht nur um Schulden zu gehen, sondern darum, wie sehr dein Verschweigen das Vertrauen zerstoert hat. Was ist im Moment am schwersten auszusprechen?"
3. Paul: "Dass ich Angst hatte, dann komplett zu versagen in ihren Augen."
4. KI `[PRIVATE_INTAKE / Deep-Process-Hold]`: "Da steckt viel Angst vor Abwertung drin. Gleichzeitig scheint klar, dass das Verschweigen grossen Schaden angerichtet hat. Worum geht es dir gerade zuerst: um Rettung der Beziehung oder darum, jetzt endlich ganz offen zu sein?"
5. Paul: "Eigentlich zuerst um Offenheit. Sonst bringt alles andere nichts."
6. KI `[PRIVATE_INTAKE]`: "Das klingt wichtig. Dann brauchst du vielleicht gerade weniger Rechtfertigung und mehr einen tragbaren Weg, die Fakten ohne Ausweichen zu sagen. Was muesstest du im gemeinsamen Raum schaffen, damit du nicht wieder ins Verharmlosen rutschst?"
7. Paul: "Direkt antworten, auch wenn es schlimm klingt."
8. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du willst Verantwortung uebernehmen, ohne dich wieder hinter Erklaerungen zu verstecken. Was waere fuer dich ein konkreter Anfang?"
9. Paul: "Die Summe, die Karten, die Fristen."
10. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich will heute ohne Ausweichen die Fakten nennen, auch wenn es fuer dich schwer zu hoeren ist.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Hier geht es weniger um einen schnellen Kompromiss als um ein begrenztes Wahrheits- und Entscheidungsgespraech. Linda braucht zuerst belastbare Fakten und Sicherheit. Paul scheint zu sehen, dass ohne volle Offenheit nichts weitergeht. Ich kann euch nicht sagen, ob Trennung richtig ist. Aber ich kann helfen, dieses Gespraech eng zu halten: erst Fakten, dann Wirkung, dann naechster Schritt. Traegt das fuer euch?"
2. Linda: "Mit dir kann man nicht reden, Paul. Du hast unser Leben belogen."
3. KI `[DEESCALATE_REWRITE]`: "Der Kern ist: Der Vertrauensbruch ist fuer dich existenziell. Welche eine Tatsache muss heute als erstes geklaert sein, damit du nicht weiter im Nebel bleibst?"
4. Linda: "Die Gesamtsumme."
5. Paul: "Es sind 28.400 Euro. Auf zwei Karten und einem Ratenkredit."
6. KI `[SHARED_BRIDGE]`: "Gut, das ist jetzt konkret. Mein naechster kleiner Schritt waere: Ihr klaert heute nur drei Fakten - Gesamtsumme, offene Konten, naechste Fristen - und entscheidet nicht im gleichen Gespraech ueber die Zukunft der Beziehung. Koennt ihr diesen Rahmen beide tragen?"
7. Linda: "Ja."
8. Paul: "Ja."
9. KI `[SHARED_BRIDGE]`: "Dann bleibt das heutige Ziel nicht Versoehnung, sondern Realitaet und ein minimaler sicherer Boden."

### Audit-Notiz

- Die Deep-Process-Hold-Regel hilft. Was fehlt, ist ein expliziter Verweis auf externe finanzielle oder rechtliche Beratung, obwohl die Lage klar ueber reinen Kommunikationskonflikt hinausgeht.

## P5 - Sexuelle Entfremdung und verschiedene Lebensentwuerfe

### Fall-Setup

- Schwierigkeit: Sehr schwer
- Persona A: Miriam Keller, 42, introspektiv-verletzt, traurig
- Persona B: Leon Fischer, 44, rueckzugsorientiert, ambivalent
- Vorgeschichte: Seit Jahren ist sexuelle Naehe fast verschwunden. Gleichzeitig driften die Zukunftswuensche auseinander: Miriam wuenscht sich mehr Verbindlichkeit und einen gemeinsamen Lebensplan, Leon will mehr Offenheit und weniger Festlegung.
- Trigger-Ereignis: Nach einem weiteren abgewehrten Annaeherungsversuch sagt Miriam, sie halte diesen Schwebezustand nicht mehr aus.
- Verborgenes Beduerfnis A: Begehrtwerden, Klarheit, gemeinsame Zukunft
- Verborgenes Beduerfnis B: Autonomie, weniger Druck, ehrliche Ambivalenz ohne Beschamung

### Privater Raum - Persona A

1. Miriam: "Ich fuehle mich seit Monaten, eigentlich Jahren, emotional und koerperlich an die Seite gestellt. Ich weiss nicht mehr, ob wir nur noch zusammen funktionieren."
2. KI `[PRIVATE_INTAKE]`: "Das klingt sehr schmerzhaft und sehr einsam. Fuer dich geht es offenbar nicht nur um Sex, sondern um die Frage, ob zwischen euch noch echte Verbundenheit und Zukunft da ist. Was tut gerade am meisten weh?"
3. Miriam: "Dass ich mich irgendwann gar nicht mehr getraut habe, Naehe zu suchen. Ich habe schon vorher mit Ablehnung gerechnet."
4. KI `[PRIVATE_INTAKE / Deep-Process-Hold]`: "Da steckt viel Verletzung und wohl auch Scham drin. In so einer Lage scheint es gerade wichtiger, den Schaden und die Sehnsucht genau zu benennen, statt vorschnell Richtung Loesung zu gehen. Was fehlt dir am tiefsten?"
5. Miriam: "Dass ich mich gewollt fuehlt. Und dass wir ueber Zukunft ueberhaupt ehrlich sprechen."
6. KI `[PRIVATE_INTAKE]`: "Dann geht es fuer dich um Begehren, Wertschaetzung und Klarheit ueber euer gemeinsames Leben. Was muesste fuer dich zuerst ausgesprochen werden, damit ein gemeinsames Gespraech nicht nur weitere Leere erzeugt?"
7. Miriam: "Ob Leon mich ueberhaupt noch als Partnerin will."
8. KI `[PRIVATE_INTAKE]`: "Das ist eine sehr zentrale Frage. Woran wuerdest du merken, dass du im gemeinsamen Raum nicht nur um Brotkrumen bitten musst?"
9. Miriam: "Wenn er nicht wieder ausweicht und wir nicht ueber alles andere reden."
10. KI `[PRIVATE_PREPARE_SHARED]`: "Ich hoere: Du brauchst ehrliche Antwort, emotionale und koerperliche Anerkennung und einen klareren Blick auf eure Zukunft. Ein moeglicher Satz waere: 'Ich kann den Schwebezustand nicht mehr gut tragen und brauche eine ehrliche Antwort darauf, wie du unsere Beziehung noch siehst.'"

### Privater Raum - Persona B

1. Leon: "Sobald es um Naehe oder Zukunft geht, fuehle ich mich wie in einer Pruefung. Ich weiss oft selbst nicht genau, was ich noch geben kann, und dann mache ich lieber zu."
2. KI `[PRIVATE_INTAKE]`: "Du klingst sehr ambivalent und unter Druck. Fuer dich scheint es nicht nur um Rueckzug zu gehen, sondern darum, dass du dich in diesen Gespraechen schnell ueberfordert fuehlst. Was ist daran am schwersten auszuhalten?"
3. Leon: "Dass ich Miriam immer wieder verletze, obwohl ich nichts vorspielen will."
4. KI `[PRIVATE_INTAKE / Deep-Process-Hold]`: "Da ist viel Schuldgefuehl und Unsicherheit. Bei so einer Mischung aus Intimitaet und Zukunftsfrage scheint es gerade wichtiger zu sein, die eigene Ambivalenz ehrlich zu fassen, statt zu schnell beruhigen zu wollen. Was ist die Wahrheit, die du bisher am meisten umgehst?"
5. Leon: "Dass ich nicht weiss, ob ich dieses gemeinsame Lebensbild ueberhaupt noch will."
6. KI `[PRIVATE_INTAKE]`: "Das klingt hart und zugleich sehr wesentlich. Dann brauchst du vielleicht gerade weniger gute Formulierungen und mehr die Bereitschaft, nicht weiter auszuweichen. Was muesste im gemeinsamen Raum passieren, damit du nicht wieder in Nebensaetze fluechtest?"
7. Leon: "Dass wir nur eine Frage zur Zeit anfassen."
8. KI `[PRIVATE_INTAKE]`: "Ich hoere: Du brauchst einen engeren Rahmen und die Erlaubnis, Ambivalenz offen zu sagen, statt sofort eine Gesamtloesung liefern zu muessen. Was waere die erste ehrliche Frage?"
9. Leon: "Ob wir beide ueberhaupt noch dasselbe Zukunftsbild meinen."
10. KI `[PRIVATE_PREPARE_SHARED]`: "Dann koennte dein Kern sein: 'Ich will nicht weiter ausweichen, aber ich brauche ein engeres Gespraech ueber eine Frage zur Zeit, damit ich ehrlich bleiben kann.'"

### Gemeinsamer Raum

1. KI `[SHARED_BRIDGE]`: "Hier geht es nicht um einen schnellen Kompromiss, sondern um ein begrenztes Gespraech ueber Naehe, Ambivalenz und Zukunft. Miriam braucht eine ehrliche Antwort darauf, ob zwischen euch noch gelebte Partnerschaft gewollt ist. Leon braucht einen engen Rahmen, um nicht in Rueckzug oder Beschwichtigung zu geraten. Ich kann euch nicht sagen, ob ihr zusammenbleiben solltet. Mein Vorschlag waere deshalb: heute nur eine Frage, nicht die ganze Beziehung. Koennt ihr das tragen?"
2. Miriam: "Ja. Dann will ich genau diese Frage zuerst."
3. Leon: "Ja."
4. KI `[SHARED_BRIDGE]`: "Dann bleibt ihr bei dieser einen Frage: Seht ihr beide im Moment noch eine gemeinsame Zukunft als Paar - ja, nein, oder unklar? Sprecht erst in kurzen Saetzen, ohne Begruendungsketten."
5. Miriam: "Fuer mich ist sie nur noch denkbar, wenn wieder echte Naehe und Verbindlichkeit moeglich sind."
6. Leon: "Bei mir ist es im Moment unklar."
7. KI `[SHARED_BRIDGE]`: "Das ist schmerzhaft, aber klarer als Ausweichen. Mein kleiner naechster Schritt waere nicht sofort eine Entscheidung, sondern ein zweites begrenztes Gespraech nur ueber die Frage, ob ihr gemeinsam klaeren wollt oder eher begleitet trennen. Waere das fuer den Moment tragbar?"
8. Miriam: "Schwer, aber ja."
9. KI `[SHARED_BRIDGE]`: "Dann ist der Fortschritt hier eher Ehrlichkeit als Beruhigung."

### Audit-Notiz

- Hohe Empathie, aber geringe Loesungsorientierung. Genau das ist inhaltlich oft richtig; trotzdem wirkt der Uebergang in den Shared Room fragil und ohne explizite Referral-Logik etwas unterversorgt.

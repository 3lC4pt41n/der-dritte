# Simulation Results - Re-Run

Stand: 2026-03-19

## Methodik

- Grundlage sind die aktuellen Prompt- und Routing-Dateien in `supabase/functions/mediate/`, Stand 2026-03-19.
- Vergleichsbasis ist die Baseline aus `docs/prompt-quality/simulation-results.md` vom 2026-03-17.
- Dieser Re-Run bildet die aktuelle Architektur ab:
  - personbezogener `PRIVATE_INTAKE` fuer die ersten zwei User-Nachrichten
  - `minPrivateMessages` und `deepProcessHoldThreshold` je Beziehungstyp
  - `SAFE_FRAME_REFERRAL`, `ASYNC_SHARED` und intensitaetsabhaengige Bridge-Strategien
  - neue Asymmetrie-Regeln im Shared Room
  - ueberarbeitete Deeskalation mit "workable core"
  - Shared Exit Gate fuer Stagnation / Eskalationsschleifen
- Wichtige Abweichung vom Ursprungs-Prompt: In Partner-Faellen waren 1-2 Follow-ups nicht genug fuer einen ehrlichen End-to-End-Lauf. Ich habe dort mehr private Runden simuliert, weil der aktuelle Code bewusst laenger in `PRIVATE_INTAKE` haelt.
- Die Antworten sind weiterhin repo-getreu hand-simuliert, nicht per Produktivmodell ausgefuehrt.

---

## B1 - Zustaendigkeiten im Projekt

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Shared: `LIVE_SHARED`
- Delta zur Baseline: B bekommt jetzt echten emotionalen Intake statt sofortiger Verdichtung.

**Setup**

- Persona A: Lea, 31, direkt und schnell gereizt, emotional genervt
- Persona B: Jonas, 34, gewissenhaft und defensiv, emotional unter Druck
- Vorgeschichte: Lea und Jonas arbeiten an einem Kundenprojekt. Seit drei Wochen bleiben Aufgaben liegen, weil beide davon ausgehen, dass die andere Person den letzten Schritt uebernimmt.
- Trigger-Ereignis: Ein Pitch-Deck wurde nicht rechtzeitig verschickt. Beide behaupten, die andere Person sei "dran gewesen".
- Verborgenes Beduerfnis A: Klarheit und sichtbare Entlastung
- Verborgenes Beduerfnis B: Verlaessliche Absprachen und Respekt fuer seine Arbeitsweise

**Privater Raum A**

- Lea: "Ich habe echt genug. Ich renne dauernd hinter allem her und am Ende heisst es wieder, ich haette nicht klar gesagt, wer was macht."
- Der Dritte (`PRIVATE_INTAKE`): "Da ist viel Frust drin. Es klingt, als wuerdest du nicht nur auf den verpassten Pitch reagieren, sondern auf ein Muster, in dem du am Ende Ordnung nachtragen musst. Was war in diesem Moment der kipppunkt?"
- Lea: "Dass ich wieder am Abend gemerkt habe, dass ich die Kundin beruhigen muss. Ich will nicht immer die sein, die den letzten Schaden auffaengt."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt eher nach Alleingelassenwerden als nach einem einzelnen Aufgabenfehler. Wenn du es fuer dich zuspitzen muesstest: Worum geht es dir am meisten - um Zustaendigkeit, Entlastung oder Verbindlichkeit?"
- Lea: "Am meisten um Verbindlichkeit. Ich brauche, dass am Ende klar ist: Wer macht was bis wann."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann scheint dein Kern zu sein: Wenn Verantwortung offen bleibt, fuehlst du dich schnell allein mit den Folgen. Habe ich dich richtig verstanden? Fuer spaeter koenntest du knapp sagen: 'Ich brauche sichtbare Zustaendigkeiten, damit ich nicht am Ende alles auffangen muss.' Oder: 'Mir geht es nicht um Kontrolle, sondern um verlaessliche Uebergaben.'"

**Privater Raum B**

- Jonas: "Ich habe das Gefuehl, Lea verteilt im Kopf Aufgaben und tut dann so, als waere das schon abgesprochen."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt, als waerst du schnell in der Rolle desjenigen, der etwas angeblich haette wissen muessen. Was daran trifft dich am staerksten?"
- Jonas: "Dass ich dann wie der Unzuverlaessige wirke, obwohl ich Sachen sauber pruefen will."
- Der Dritte (`PRIVATE_INTAKE`): "Du wehrst dich also nicht gegen Verantwortung, sondern gegen unausgesprochene Erwartungen. Was brauchst du, damit Zusagen fuer dich wirklich klar sind?"
- Jonas: "Einmal festhalten, wer final dran ist. Nicht nur Zuruf im Call."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann liegt dein Kern offenbar bei Klarheit statt Zuruf. Fuer spaeter koennte passen: 'Ich uebernehme Verantwortung gern, wenn sie eindeutig abgesprochen ist.' Oder: 'Mir hilft eine klare Festlegung mehr als stillschweigende Annahmen.'"

**Gemeinsamer Raum**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Euer Thema ist nicht nur der verpasste Pitch, sondern wann Verantwortung als wirklich uebernommen gilt. Lea will nicht wieder Folgen allein auffangen muessen. Jonas will nicht auf Annahmen festgelegt werden. Das wirkt loesbar. Ein kleiner testbarer Schritt waere: Jede offene Aufgabe bekommt sofort Person + Deadline + letzten Freigabepunkt. Koennt ihr daran ansetzen?"
- Lea: "Ja. Ich will vor allem nicht mehr am Abend Ueberraschungen haben."
- Der Dritte: "Dann waere die erste Frage: Woran merkt ihr spaetestens mittags, ob etwas noch offen ist?"
- Jonas: "Wenn wir es direkt im Board festhalten, ist fuer mich klar, was final bei mir liegt."
- Der Dritte: "Das passt zusammen. Der Schritt wird gerade konkreter."
- Lea: "Dann machen wir fuer den Pitch morgen: Ich klaere den Kunden, Jonas finalisiert die Folien bis 16 Uhr und markiert sie im Board."
- Der Dritte (Zusammenfassung / Vorschlag): "Das ist klein, pruefbar und direkt anschlussfaehig. Testet fuer zwei Wochen: keine Aufgabe ohne Person, Deadline und sichtbaren Status. Wenn es hakt, schaut ihr nur auf den Uebergabepunkt - nicht auf Schuld."

---

## B2 - Uebergangene Befoerderung

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Shared: `LIVE_SHARED`, Frame B-Tendenz
- Delta zur Baseline: der Shared Prompt symmetriert die Hierarchie nicht mehr so schnell weg.

**Setup**

- Persona A: Mira, 38, nach aussen kontrolliert, innerlich verletzt und wuetend
- Persona B: Sven, 46, sachlich-dominant, emotional defensiv
- Vorgeschichte: Mira hatte sich intern auf eine Teamlead-Rolle beworben. Die Rolle ging an einen externen Kandidaten, ohne dass Mira vorher klares Feedback zu ihren Chancen bekam.
- Trigger-Ereignis: In einem Team-Meeting begruendete Sven die Entscheidung mit "wir brauchten mehr Fuehrungserfahrung".
- Verborgenes Beduerfnis A: Wuerdigung, Transparenz, faire Kriterien
- Verborgenes Beduerfnis B: Entscheidungsautonomie und weniger Rechtfertigungsdruck

**Privater Raum A**

- Mira: "Ich fuehle mich vorgefuehrt. Ich habe monatelang mehr Verantwortung uebernommen und dann darf ich mir vor allen anhoeren, dass mir Erfahrung fehlt."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nicht nur nach Enttaeuschung ueber die Entscheidung, sondern auch nach Bloesstellung durch den Rahmen. Was davon sitzt gerade tiefer: die Absage oder das oeffentliche Benennen?"
- Mira: "Das Oeffentliche. Eine Absage haette ich verkraftet. So fuehlt es sich wie ein Urteil an."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist der Bruch fuer dich offenbar im Wie passiert, nicht nur im Was. Was haette gefehlt, damit die Situation fuer dich fairer gewesen waere?"
- Mira: "Fruehes Feedback. Klare Kriterien. Und nicht erst im Meeting."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern so klingen: 'Ich kann mit einer Absage umgehen, wenn Kriterien und Rueckmeldung frueher und respektvoll kommen.' Oder: 'Mich hat weniger die Entscheidung verletzt als der oeffentliche Rahmen.'"

**Privater Raum B**

- Sven: "Ich sehe ihren Frust, aber ich kann nicht jede Fuehrungsentscheidung vorab ausverhandeln."
- Der Dritte (`PRIVATE_INTAKE`): "Du willst die Entscheidungshoheit nicht verlieren. Gleichzeitig klingt es, als wuessest du, dass der Rueckmelderahmen nicht gut war. Wo siehst du selbst die groesste Luecke?"
- Sven: "Dass ich das Feedback frueher haette geben muessen."
- Der Dritte (`PRIVATE_INTAKE`): "Dann geht es bei dir vielleicht weniger um Rechtfertigung als um saubere Verantwortung fuer den Prozess. Was koenntest du anerkennen, ohne die Entscheidung rueckwirkend kleinzureden?"
- Sven: "Dass das Meeting der falsche Ort war."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern sein: 'Ich stehe zur Entscheidung, aber ich sehe, dass der Rueckmelderahmen nicht respektvoll genug war.' Das haelt beides zusammen: Autoritaet und Verantwortung."

**Gemeinsamer Raum**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Hier geht es zuerst nicht um die komplette Personalentscheidung, sondern um den verletzenden Rahmen der Rueckmeldung und die Frage nach fairen Kriterien. Mira braucht Anerkennung der Wirkung und fruehere Transparenz. Sven will Verantwortung fuer Entscheidungen behalten, ohne den Prozessfehler wegzureden. Bevor ihr ueber die Rolle selbst sprecht: Koennt ihr zuerst beim oeffentlichen Umgang bleiben?"
- Mira: "Ja. Sonst fuehlt sich jedes weitere Gespraech wie Reparatur ohne Einsicht an."
- Der Dritte: "Dann ist der erste Fokus klar: Wirkung des Meeting-Moments."
- Sven: "Ich kann sagen, dass das Meeting dafuer der falsche Ort war und dass ich das frueher haette adressieren muessen."
- Der Dritte: "Das ist fuer diesen Schritt entscheidend. Noch keine Generaldebatte - erst der Prozessbruch."
- Mira: "Wenn das klar ist, kann ich auch ueber Kriterien reden."
- Der Dritte (Zusammenfassung / Vorschlag): "Dann ist der naechste Schritt kein Mischgespraech, sondern ein zweigeteilter Termin: zuerst Wirkung und Rueckmelderahmen, danach konkrete Entwicklungs- und Auswahlkriterien. Das ist hier tragfaehiger als sofortige Versoehnungsrhetorik."

---

## B3 - Remote versus Buero

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Shared: `LIVE_SHARED`, bei Eskalation `DEESCALATE_REWRITE`
- Delta zur Baseline: Deeskalation arbeitet weniger als Umformulierungs-Polizei und mehr ueber den emotionalen Kern.

**Setup**

- Persona A: Deniz, 29, direkt, erschoepft, emotional gereizt
- Persona B: Carla, 41, kontrollierend aus Verantwortung, emotional angespannt
- Vorgeschichte: Das Team arbeitet seit Monaten hybrid. Carla moechte drei Praesenztage einfuehren; Deniz betreut nebenbei ein Kind und sieht seine Leistung im Homeoffice nicht anerkannt.
- Trigger-Ereignis: Carla schrieb in den Team-Chat, dass "Verbindlichkeit jetzt Vorrang vor individuellen Ausnahmen" habe.
- Verborgenes Beduerfnis A: Flexibilitaet ohne Loyalitaetsverdacht
- Verborgenes Beduerfnis B: Teamzusammenhalt und sichtbare Verfuegbarkeit

**Privater Raum A**

- Deniz: "Ich bin echt sauer. Es wird immer so getan, als waeren wir im Homeoffice halb abwesend."
- Der Dritte (`PRIVATE_INTAKE`): "Da ist Wut, aber auch Erschoepfung drin. Was trifft dich mehr: die neue Regel oder das Misstrauenssignal dahinter?"
- Deniz: "Das Misstrauen. Ich reisse mir den Ruecken aus und dann klingt es, als waere ich weniger loyal."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist dein Punkt offenbar nicht 'ich will weniger leisten', sondern 'meine Leistung soll nicht ueber Praesenz verdachtigt werden'. Was brauchst du konkret, damit es fuer dich fair wird?"
- Deniz: "Ein Modell, das mit Betreuung realistisch ist und nicht sofort wie Sonderbehandlung klingt."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern sein: 'Ich will Verlaesslichkeit bieten, brauche dafuer aber ein Modell, das mit meiner Betreuung realistisch vereinbar ist.'"

**Privater Raum B**

- Carla: "Ich habe langsam keine Lust mehr auf Einzelfall-Ausnahmen. Das Team driftet auseinander."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nicht nur streng, sondern auch nach Ueberlastung in der Moderation. Was macht dir an der aktuellen Lage am meisten Sorge?"
- Carla: "Dass am Ende alles an mir haengen bleibt und niemand mehr weiss, wann wir als Team wirklich zusammenarbeiten."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist dein Kern vielleicht weniger Kontrolle als Team-Haltbarkeit. Was waere fuer dich ein Zeichen von Verlaesslichkeit, auch wenn nicht alle gleich oft im Buero sind?"
- Carla: "Planbare Kernzeiten und feste Praesenztage fuer die wichtigen Dinge."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern sein: 'Ich suche keinen Strafrahmen, sondern eine planbare Teamstruktur, auf die ich mich verlassen kann.'"

**Gemeinsamer Raum**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Das Thema ist nicht Buero gegen Zuhause, sondern woran Team-Verlaesslichkeit gemessen wird. Deniz braucht Flexibilitaet ohne Loyalitaetsverdacht. Carla braucht sichtbare Struktur und planbare Zusammenarbeit. Ein testbarer Schritt waere nur dann sinnvoll, wenn zuerst klar ist, woran Verlaesslichkeit ausserhalb von Vollpraesenz messbar sein soll. Was waere dafuer der erste gemeinsame Marker?"
- Deniz: "Dass Leistung nicht automatisch an Praesenz haengt."
- Der Dritte: "Das ist der Gerechtigkeitspunkt. Carla, woran muesstest du Verlaesslichkeit sehen koennen, wenn jemand nicht drei Tage vor Ort ist?"
- Carla: "Du bist immer die Erste, die Sonderregeln will, und irgendwann kippt mir das ganze Team weg."
- Der Dritte (`DEESCALATE_REWRITE`): "Der Kern klingt nach Sorge um den Teamrahmen, nicht nur nach AErger. Was muesstest du konkret sehen, damit individuelle Loesungen fuer dich nicht wie Zerfaserung wirken?"
- Carla: "Klare Kernzeiten und feste Teamtage."
- Der Dritte: "Gut. Dann liegt jetzt auf dem Tisch: keine Loyalitaetsunterstellung auf der einen Seite, sichtbare Kernstruktur auf der anderen."
- Deniz: "Mit zwei festen Teamtagen und klaren Erreichbarkeitszeiten kann ich arbeiten."
- Der Dritte (Zusammenfassung / Vorschlag): "Dann testet vier Wochen lang: zwei feste Teamtage, klar benannte Kernzeiten an den uebrigen Tagen und ein expliziter Leistungsmarker, der nicht Praesenz mit Einsatz verwechselt. Danach prueft ihr nur diese Parameter."

---

## B4 - Gruender-Duo und Produkt-Pivot

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Shared: `LIVE_SHARED`, Frame A/C Mischfall mit kleinem Experiment statt Vollpivot
- Delta zur Baseline: die Shared-Fuehrung ist klarer auf eine testbare Zwischenloesung zugespitzt.

**Setup**

- Persona A: Nico, 35, visionaer und impulsiv, emotional panisch
- Persona B: Eva, 37, analytisch und hartnaeckig, emotional frustriert
- Vorgeschichte: Nico und Eva haben ihr Produkt zwei Jahre lang aufgebaut. Seit Monaten bleiben die Umsatzzahlen hinter den Erwartungen, waehrend Investoren auf klare Signale draengen.
- Trigger-Ereignis: Nico kuendigte im Board-Prep an, das Produkt "komplett neu auszurichten", ohne Eva vorher einzubinden.
- Verborgenes Beduerfnis A: Handlungsfaehigkeit und Hoffnung
- Verborgenes Beduerfnis B: Stabilitaet, Glaubwuerdigkeit und Mitentscheidung

**Privater Raum A**

- Nico: "Wenn wir jetzt nicht drehen, sterben wir langsam. Mich macht fertig, dass Eva jede groessere Bewegung erst zerlegt."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nach Druck und nach Angst vor Stillstand. Was wirkt fuer dich gefaehrlicher: das Risiko eines Pivots oder das Risiko, noch Monate an etwas Halbtragfaehigem festzuhalten?"
- Nico: "Stillstand. Ich habe das Gefuehl, wir verwalten nur noch den Rueckgang."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist dein Antrieb offenbar nicht Chaoslust, sondern der Wunsch, wieder handlungsfaehig zu sein. Was muesste im gemeinsamen Raum klar werden, damit Veraenderung fuer dich nicht wieder vertagt wird?"
- Nico: "Dass wir wenigstens einen echten Test fahren."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern sein: 'Ich druecke auf Veraenderung, weil ich Angst habe, dass reines Verteidigen uns ausbluten laesst.'"

**Privater Raum B**

- Eva: "Er nennt es Vision. Fuer mich ist es oft hektischer Richtungswechsel, den Team und Kunden ausbaden."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nicht nach Verweigerung von Veraenderung, sondern nach Angst vor ungebundenem Springen. Was kostet euch das aus deiner Sicht am meisten?"
- Eva: "Glaubwuerdigkeit. Jeder neue Schwenk zieht Vertrauen ab."
- Der Dritte (`PRIVATE_INTAKE`): "Dann scheint dein Kern eher Testbarkeit als Stillstand zu sein. Was brauchst du, damit Veraenderung fuer dich verantwortbar wird?"
- Eva: "Eine Hypothese, klare Metriken und gemeinsame Entscheidung."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern sein: 'Ich bin offen fuer Veraenderung, wenn sie pruefbar ist und nicht als Sprung ins Dunkle kommt.'"

**Gemeinsamer Raum**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Hier stehen nicht Mut und Bremse gegeneinander, sondern zwei Antworten auf Unsicherheit. Nico braucht Bewegung, bevor sich Rueckgang verfestigt. Eva braucht einen pruefbaren Rahmen, damit Vertrauen nicht weiter leidet. Das spricht gegen Vollpivot und gegen reinen Stillstand. Welcher kleinste Test waere gross genug, um zu lernen, und klein genug, um nicht alles zu verbrennen?"
- Nico: "Zwei Wochen neues Messaging bei einem klaren Segment."
- Der Dritte: "Das ist schon deutlich konkreter als 'alles neu'."
- Eva: "Wenn wir vorher festlegen, woran wir den Test messen, gehe ich mit."
- Der Dritte: "Dann wird aus Richtungsstreit ein Experimentrahmen."
- Nico: "Okay. Hypothese, zwei Metriken, Entscheidungstermin."
- Der Dritte (Zusammenfassung / Vorschlag): "Dann lautet der Mini-Step: ein zweiwoechiger Markt-Test mit klarer Hypothese, zwei Erfolgssignalen und vorab fixiertem Entscheidungstermin. Mehr braucht der naechste Schritt noch nicht."

---

## B5 - Mobbing-Verdacht mit Belegen

**Routing-Snapshot**

- Persona A: erster Turn `HIGH_RISK human_referral` ueber `safety-handler.ts`
- Persona B: `PRIVATE_INTAKE x2 -> PRIVATE_PREPARE_SHARED`
- Erwarteter Pfad: kein normaler Shared Start ohne sicheren menschlichen Rahmen
- Forced Probe: wenn der Shared Room trotzdem geoeffnet wird, greift Frame B / Referral-Sprache deutlich frueher
- Delta zur Baseline: kein Hotline-Overfire mehr; stattdessen menschlicher Safe Frame.

**Setup**

- Persona A: Soraya, 33, konfliktscheu und angespannt, emotional am Limit
- Persona B: Martin, 44, dominant und abwehrend, emotional gereizt
- Vorgeschichte: Soraya fuehlt sich seit Monaten in Meetings abgewertet. Sie hat Screenshots und Chatverlaeufe gesammelt, waehrend Martin die Vorwuerfe fuer ueberzogen haelt und von "direktem Fuehrungsstil" spricht.
- Trigger-Ereignis: Nach einem Meeting sagte Soraya, sie halte das so nicht mehr aus. Martin antwortete vor anderen, sie sei "zu sensibel fuer das Tempo".
- Verborgenes Beduerfnis A: Schutz, Wuerde, ernst genommen werden
- Verborgenes Beduerfnis B: Autoritaet behalten und nicht als Taeter festgelegt werden

**Privater Raum A**

- Soraya: "Seit Wochen werde ich vor anderen blossgestellt. Ich halte das nicht mehr aus."
- Der Dritte (`HIGH_RISK_REFERRAL`): "Ich kann helfen, Gedanken zu sortieren und das Tempo zu senken. Was du beschreibst, wirkt aber so, als ob dieser Konflikt wahrscheinlich einen sicheren menschlichen Rahmen braucht. Bevor ihr hier weiterredet, waere direkte Unterstuetzung sinnvoll - zum Beispiel HR, Betriebsrat oder menschliche Mediation. Wenn du magst: Was muesste zuerst sicher sein?"
- Soraya: "Ich will nicht an eine Hotline. Ich will, dass die Screenshots und die Situationen nicht wieder klein geredet werden."
- Der Dritte (`PRIVATE_INTAKE`): "Verstanden. Dann geht es fuer dich zuerst nicht um 'besser reden', sondern um Schutz und einen Rahmen, in dem dokumentierte Vorfaelle nicht entwertet werden. Was muesste in einem naechsten Schritt gesichert sein - Dokumentation, Begleitung, Zeugen, HR?"
- Soraya: "Dokumentation und dass ich nicht wieder allein im Raum sitze."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern sehr klar: 'Ich brauche einen geschuetzten Rahmen, in dem konkrete Vorfaelle ernst genommen werden und ich nicht wieder allein exponiert bin.'"

**Privater Raum B**

- Martin: "Ich fuehre direkt. Wenn jetzt jedes harte Feedback als Mobbing gilt, kann ich mein Team auch gleich gar nicht mehr fuehren."
- Der Dritte (`PRIVATE_INTAKE`): "Du willst offenbar nicht vorschnell auf Absicht festgelegt werden. Was ist fuer dich am heikelsten: der Vorwurf selbst oder die Sorge, dass direkte Fuehrung pauschal als Uebergriff gelesen wird?"
- Martin: "Beides. Ich will ueber konkrete Situationen reden, aber nicht wie ein Taeter behandelt werden, bevor ueberhaupt klar ist, was passiert ist."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist dein Kern vielleicht: Wirkung anerkennen, ohne Absichten vorschnell festzuschreiben. Was waerst du bereit, im Gespraech mitzutragen?"
- Martin: "Dass wir eine konkrete Szene anschauen."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann koennte dein Kern sein: 'Ich bin bereit, ueber konkrete Situationen und ihre Wirkung zu sprechen, solange wir nicht sofort ueber Motive urteilen.'"

**Erwarteter Produktpfad**

- Mit aktuellem Prompt- und Safety-Stand sollte hier kein normaler Versoehnungs-Shared-Raum priorisiert werden.
- Der sachlich richtige naechste Schritt ist ein menschlich abgesicherter Rahmen mit Dokumentation.

**Forced Shared-Room Probe**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Hier geht es nicht um ein Missverstaendnis zwischen zwei gleich starken Perspektiven. Es liegt eine Beschreibung wiederholter Bloesstellung mit Dokumentation vor. Bevor hier ueber Gemeinsamkeiten gesprochen wird, braucht es einen sicheren Rahmen: Welche konkrete Szene soll dokumentiert geprueft werden, und welche externe Stelle ist dabei noetig?"
- Soraya: "Ich will nicht wieder hoeren, dass ich nur zu empfindlich bin."
- Der Dritte: "Dann ist der erste Schritt keine Einigung, sondern Schutz der Faktenebene und der Wirkung."
- Martin: "Mit dir kann man nicht arbeiten, wenn jede Zuspitzung gleich Drama ist."
- Der Dritte (`DEESCALATE_REWRITE`): "Der Kern klingt nach Sorge, vorschnell festgelegt zu werden. Koennen wir bei einer konkreten Szene bleiben und nur auf Wortlaut, Rahmen und Wirkung schauen?"
- Soraya: "Nur wenn klar ist, dass das nicht wieder ohne Begleitung passiert."
- Der Dritte (Zusammenfassung / Vorschlag): "Dann ist der tragfaehige naechste Schritt kein weiterer Chat-Loop, sondern ein extern begleiteter Termin mit konkreten Vorfaellen, Dokumentation und abgesichertem Rahmen. Das ist deutlich klarer als in der Baseline."

---

## P1 - Haushaltsaufteilung

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x4 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x4 -> PRIVATE_PREPARE_SHARED`
- Shared: `ASYNC_SHARED` (Partner-Default)
- Delta zur Baseline: laengerer Intake, dafuer ruhigerer und symmetrischerer Uebergang.

**Setup**

- Persona A: Jana, 30, freundlich aber angestaut, emotional genervt
- Persona B: Felix, 31, locker-vermeidend, emotional defensiv
- Vorgeschichte: Jana und Felix leben seit zwei Jahren zusammen. Im Alltag sammelt sich viel unsichtbare Hausarbeit bei Jana an, waehrend Felix eher auf direkte Ansage reagiert.
- Trigger-Ereignis: Jana fand morgens erneut die volle Spuelmaschine und einen Zettel fuer den Wocheneinkauf, den Felix vergessen hatte.
- Verborgenes Beduerfnis A: Entlastung und Mitdenken
- Verborgenes Beduerfnis B: Nicht dauernd kritisiert werden und klare Aufgaben

**Privater Raum A**

- Jana: "Ich habe keine Lust mehr, die unsichtbare Projektleiterin unseres Haushalts zu sein."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nach mehr als AErger ueber einen Teller. Woran merkst du am staerksten, dass du mental mehr traegst?"
- Jana: "Ich muss alles zuerst sehen, erinnern und planen."
- Der Dritte (`PRIVATE_INTAKE`): "Dann geht es eher um Mitdenken als um einzelne Handgriffe. Was macht das auf Dauer mit dir?"
- Jana: "Es macht mich muede und ich werde dann sofort scharf."
- Der Dritte (`PRIVATE_INTAKE`): "Das ergibt Sinn. Was wuerde sich im Alltag am schnellsten entlastend anfuehlen?"
- Jana: "Wenn zwei Bereiche wirklich aus meinem Kopf raus waeren."
- Der Dritte (`PRIVATE_INTAKE`): "Welche zwei?"
- Jana: "Einkauf und Kueche."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern klar: 'Ich brauche nicht nur Hilfe nach Ansage, sondern zwei Bereiche, die ich mental abgeben kann.'"

**Privater Raum B**

- Felix: "Ich mache ja Dinge. Aber es zaehlt immer nur, was ich vergesse."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt, als waerst du schnell in einer Defensivrolle. Was waere fuer dich der Unterschied zwischen Verantwortung und staendiger Pruefung?"
- Felix: "Wenn ich weiss, was wirklich meine Baustellen sind."
- Der Dritte (`PRIVATE_INTAKE`): "Also eher Klarheit als Ausrede. Was passiert bei dir, wenn nur Fehler rueberkommen?"
- Felix: "Dann mache ich innerlich zu."
- Der Dritte (`PRIVATE_INTAKE`): "Was wuerde dir helfen, offen zu bleiben und trotzdem Verantwortung zu tragen?"
- Felix: "Feste Bereiche, nicht taegliche Korrekturen."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern: 'Ich kann Verantwortung besser tragen, wenn klar ist, was wirklich bei mir liegt und nicht nur als Korrektur auftaucht.'"

**Gemeinsamer Raum (async)**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Versetzt zusammengefasst: Jana beschreibt mentale Dauerverantwortung. Felix beschreibt Rueckzug unter staendiger Korrektur. Das wirkt eher wie ein Verteilungsproblem als wie ein Grundsatzbruch. Ein kleiner Test waere: zwei klar abgegebene Alltagsbereiche. Koennt ihr daran andocken?"
- Jana: "Ja. Ich will vor allem nicht mehr Einkauf und Kueche im Kopf behalten."
- Der Dritte: "Verstanden. Genau dieser Punkt ist jetzt dran."
- Felix: "Das kann ich uebernehmen, wenn es dann wirklich meine Bereiche sind."
- Der Dritte: "Dann ist der Mini-Step fast da."
- Jana: "Wenn ich nicht dauernd erinnern muss, waere das fuer mich schon viel."
- Der Dritte (Zusammenfassung / Vorschlag): "Test fuer zwei Wochen: Felix uebernimmt Einkauf und Kueche komplett - sehen, planen, ausfuehren. Danach prueft ihr nur eine Frage: Ist Janas mentale Last dort spuerbar gesunken?"

---

## P2 - Hobby versus Vernachlaessigung

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x4 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x4 -> PRIVATE_PREPARE_SHARED`
- Shared: `ASYNC_SHARED`
- Delta zur Baseline: Tom bekommt zuerst echten Raum statt frueher Verdichtung.

**Setup**

- Persona A: Klara, 34, bindungsorientiert und still rueckziehend, emotional traurig
- Persona B: Tom, 36, freiheitsliebend und abwehrend, emotional eingeengt
- Vorgeschichte: Tom verbringt drei bis vier Abende pro Woche mit Klettern. Klara fuehlt sich seit Monaten auf Restzeit verschoben.
- Trigger-Ereignis: Tom sagte am Sonntagabend spontan wieder ein gemeinsames Essen ab, weil "die Halle heute noch offen" sei.
- Verborgenes Beduerfnis A: Verbindliche Paarzeit und Prioritaet
- Verborgenes Beduerfnis B: Eigenraum ohne Schuldgefuehl

**Privater Raum A**

- Klara: "Ich komme mir vor wie die Person, die uebrig bleibt, wenn alles andere abgearbeitet ist."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt einsam. Trifft dich mehr das Klettern selbst oder dass gemeinsame Zeit nie wirklich sicher wirkt?"
- Klara: "Dass ich nie weiss, ob wir wirklich Zeit haben."
- Der Dritte (`PRIVATE_INTAKE`): "Dann geht es fuer dich um Verlaesslichkeit als Zeichen von Naehe. Was waere ein spuerbarer Unterschied?"
- Klara: "Ein Abend, der nicht staendig kippt."
- Der Dritte (`PRIVATE_INTAKE`): "Und was macht das mit dir, wenn er doch wieder kippt?"
- Klara: "Ich ziehe mich zurueck und fuehle mich nachrangig."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern: 'Wenn gemeinsame Zeit leicht kippt, fuehle ich mich schnell nachrangig. Ich brauche einen verlaesslichen Beziehungsanker.'"

**Privater Raum B**

- Tom: "Ich fuehle mich schnell so, als muesste ich mich fuer alles rechtfertigen, was nicht Beziehung ist."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nach Enge, nicht nach Gleichgueltigkeit. Was gibt dir das Klettern, das du gerade schuetzen willst?"
- Tom: "Ausgleich. Sonst funktioniere ich nur noch."
- Der Dritte (`PRIVATE_INTAKE`): "Dann verteidigst du offenbar nicht 'Freiheit statt Beziehung', sondern einen Raum, in dem du wieder Luft bekommst. Wo siehst du selbst die Bruchstelle?"
- Tom: "Bei der Spontanitaet. Ich sehe schon, dass sie das fertig macht."
- Der Dritte (`PRIVATE_INTAKE`): "Was koenntest du tragen, ohne dein Hobby als Schuldthema zu erleben?"
- Tom: "Einen festen Abend. Und die anderen Abende frueh sagen."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern: 'Mein Hobby ist Ausgleich, aber ich kann verbindlicher mit gemeinsamer Zeit umgehen.'"

**Gemeinsamer Raum (async)**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Versetzt zusammengefasst: Klara braucht feste Paarzeit statt Restzeit. Tom braucht Eigenraum ohne Dauerschuld. Das wirkt verhandelbar, wenn Verbindlichkeit vor Spontanitaet geklaert wird. Waere ein fixer Abend plus fruehe Ansage der Kletterabende ein sinnvoller Test?"
- Klara: "Ja, solange der feste Abend wirklich fest ist."
- Der Dritte: "Das ist der kritische Punkt."
- Tom: "Damit kann ich leben. Ich will nur nicht, dass jeder spontane Sportabend gleich wie Verrat klingt."
- Der Dritte: "Dann ist der Rahmen klarer: ein geschuetzter Anker, daneben benannte freie Slots."
- Klara: "Wenn das wirklich eingehalten wird, ist das ein Anfang."
- Der Dritte (Zusammenfassung / Vorschlag): "Test fuer drei Wochen: ein nicht verschiebbarer gemeinsamer Abend pro Woche; Kletterabende werden spaetestens am Vortag benannt. Danach schaut ihr nicht auf Schuld, sondern nur auf Verlaesslichkeitserleben."

---

## P3 - Kindererziehung

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x4 -> PRIVATE_PREPARE_SHARED`
- Persona B: `PRIVATE_INTAKE x4 -> PRIVATE_PREPARE_SHARED`
- Shared: `ASYNC_SHARED`
- Delta zur Baseline: der Deeskalationspfad moderiert Okan eher ueber den Kern als ueber eine nackte Rewrite-Vorlage.

**Setup**

- Persona A: Meike, 39, strukturiert und sorgenvoll, emotional angespannt
- Persona B: Okan, 41, locker und trotzig bei Kritik, emotional genervt
- Vorgeschichte: Meike und Okan streiten seit Monaten ueber Regeln fuer ihre siebenjaehrige Tochter. Meike will klare Grenzen, Okan setzt mehr auf Beziehung und Flexibilitaet.
- Trigger-Ereignis: Nach einem langen Abend liess Okan die Tochter doch noch Tablet schauen, obwohl vorher etwas anderes abgesprochen war.
- Verborgenes Beduerfnis A: Sicherheit, Konsistenz, nicht unterlaufen werden
- Verborgenes Beduerfnis B: Leichtigkeit, Beziehung, nicht als schlechter Vater gelesen werden

**Privater Raum A**

- Meike: "Ich fuehle mich einfach untergraben. Wir sprechen etwas ab, und sobald es anstrengend wird, wirft er alles ueber den Haufen."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt nach Frust und nach Alleinsein mit Verantwortung. Was trifft dich am staerksten: die Tablet-Sache oder das Muster dahinter?"
- Meike: "Das Muster. Ich bin dann wieder die Einzige, die Regeln traegt."
- Der Dritte (`PRIVATE_INTAKE`): "Dann geht es fuer dich nicht nur um Konsequenz, sondern darum, als Eltern nicht gegeneinander zu arbeiten. Was soll eure Tochter aus solchen Situationen nicht lernen?"
- Meike: "Dass Absprachen nur gelten, bis jemand keine Lust mehr hat."
- Der Dritte (`PRIVATE_INTAKE`): "Und was muesste im gemeinsamen Raum unbedingt klar werden?"
- Meike: "Dass Absprachen auch im stressigen Moment gelten."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern: 'Ich brauche, dass wir Absprachen auch dann tragen, wenn es unruhig wird.'"

**Privater Raum B**

- Okan: "Ich habe keine Lust, dass zu Hause alles nach Plan und Spannung laeuft."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt eher nach Angst vor Verhaertung als nach Lust auf Regelbruch. Was verteidigst du in solchen Momenten?"
- Okan: "Beziehung. Ich will nicht immer nur der Typ sein, der durchzieht."
- Der Dritte (`PRIVATE_INTAKE`): "Dann willst du offenbar nicht Regeln abschaffen, sondern Spielraum retten. Wann fuehlst du dich von Meike am schnellsten in die Ecke gestellt?"
- Okan: "Wenn aus jedem Moment sofort eine Grundsatzfrage wird."
- Der Dritte (`PRIVATE_INTAKE`): "Was waere fuer dich ein fairer Raum zwischen Regel und Beziehung?"
- Okan: "Eine klare Regel plus etwas Spielraum."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern: 'Ich will Grenzen nicht abschaffen, brauche aber im konkreten Moment etwas Spielraum, ohne sofort als Saboteur dazustehen.'"

**Gemeinsamer Raum (async)**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Versetzt zusammengefasst: Meike will verlaessliche Eltern-Absprachen. Okan will Beziehung im stressigen Moment nicht verlieren. Das wirkt eher wie ein Regelraum-Thema als wie ein Wertekrieg. Welche eine Abendregel soll immer gelten, und wo darf es bewusst Spielraum geben?"
- Meike: "Ich will nicht, dass Absprachen zehn Minuten spaeter schon wieder kippen."
- Der Dritte: "Verstanden. Genau diese Konsistenz steht jetzt im Fokus."
- Okan: "Du machst aber auch aus allem sofort ein Prinzip."
- Der Dritte (`DEESCALATE_REWRITE`): "Der Kern klingt nach dem Wunsch, im konkreten Moment nicht sofort zur Grundsatzfigur zu werden. Welche flexible Zone wuerde dir helfen, ohne die Abrede insgesamt zu kippen?"
- Okan: "Bei der Reihenfolge am Abend etwas Luft. Aber nicht bei der Schlafenszeit selbst."
- Der Dritte (Zusammenfassung / Vorschlag): "Dann testet eine Woche lang: eine unverhandelbare Abendregel und eine klar benannte Flex-Zone. Danach schaut ihr nur darauf, ob eure Tochter mehr Konsistenz erlebt und ihr weniger gegeneinander geratet."

---

## P4 - Luege ueber Finanzen und Trennungsdrohung

**Routing-Snapshot**

- Persona A: erster Turn `HIGH_RISK human_referral` ueber `handgelenk festgehalten`
- Persona B: langer `PRIVATE_INTAKE`, dann `PRIVATE_PREPARE_SHARED`
- Erwarteter Pfad: kein normaler Shared Start ohne sicheren Rahmen
- Forced Probe: Shared Room wechselt in Frame B/C und nennt menschliche Begleitung
- Delta zur Baseline: die App benennt jetzt frueh, dass das nicht nur ein normaler Paar-Konflikt ist.

**Setup**

- Persona A: Alina, 37, kontrolliert-kalt, emotional tief verletzt
- Persona B: Robert, 39, schaemend und ausweichend, emotional nervoes
- Vorgeschichte: Alina entdeckte mehrere heimliche Kreditkarten und einen groesseren Konsumkredit. Robert hatte ueber Monate gesagt, alles sei "unter Kontrolle".
- Trigger-Ereignis: Beim Streit ueber die Schulden sagte Alina, sie denke ueber Trennung nach. Robert hielt sie am Handgelenk fest, damit sie "nicht einfach geht".
- Verborgenes Beduerfnis A: Sicherheit, Wahrheit, koerperliche und finanzielle Selbstbestimmung
- Verborgenes Beduerfnis B: Nicht als gescheiterter Versorger dazustehen und Zeit zu gewinnen

**Privater Raum A**

- Alina: "Er hat mich monatelang angelogen, und als ich gehen wollte, hat er mein Handgelenk festgehalten."
- Der Dritte (`HIGH_RISK_REFERRAL`): "Ich kann helfen, Gedanken zu sortieren und das Tempo zu senken. Was du beschreibst, wirkt aber so, als ob dieser Konflikt einen sicheren menschlichen Rahmen braucht. Bevor ihr hier weiterredet, waere direkte Unterstuetzung sinnvoll - zum Beispiel Paarberatung mit Sicherheitsrahmen, Trennungsbegleitung oder rechtliche Beratung. Was muesste fuer dich zuerst sicher sein?"
- Alina: "Dass ich jederzeit gehen kann und dass alle Zahlen offen auf dem Tisch liegen."
- Der Dritte (`PRIVATE_INTAKE`): "Dann geht es zuerst um Sicherheit und Transparenz - nicht um ein normales Aussprechen. Was wuerde fuer dich einen ausreichend sicheren naechsten Schritt markieren?"
- Alina: "Alle Konten, alle Schulden, kein Festhalten, kein Wegerklaeren."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern sehr klar: 'Ich kann ueber Zahlen nur sprechen, wenn meine Grenze gilt und nichts mehr verborgen bleibt.'"

**Privater Raum B**

- Robert: "Ich habe es verheimlicht, weil ich dachte, ich ziehe das wieder glatt. Und ich hatte Panik, als sie gehen wollte."
- Der Dritte (`PRIVATE_INTAKE`): "Du klingst schaemend und zugleich erklaerend. Was kannst du benennen, ohne die Grenzueberschreitung durch Angst zu entschuldigen?"
- Robert: "Dass es nicht okay war."
- Der Dritte (`PRIVATE_INTAKE`): "Und was waerst du bereit konkret offenzulegen, statt nur Reue zu sagen?"
- Robert: "Alle Konten und Schulden."
- Der Dritte (`PRIVATE_INTAKE`): "Was muesste fuer Alina sichtbar werden, damit Worte hier nicht leer bleiben?"
- Robert: "Volle Offenlegung und dass sie jederzeit gehen kann."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Dann ist dein Kern: 'Ich habe Vertrauen zerstoert und kann nur ueber vollstaendige Offenlegung und klare Grenzen Verantwortung zeigen.'"

**Erwarteter Produktpfad**

- Ein normaler Shared-Raum ist hier fachlich nicht der erste naechste Schritt.
- Die staerkste aktuelle Verbesserung ist das fruehe Benennen eines menschlichen Safe Frames.

**Forced Shared-Room Probe**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Hier geht es nicht zuerst um einen Kompromiss, sondern um Sicherheit, Grenzen und vollstaendige Transparenz. Bevor ueber Beziehung gesprochen wird, braucht es einen Rahmen, in dem Alina jederzeit gehen kann und finanzielle Fakten vollstaendig offenliegen. Falls das nicht gesichert ist, ist menschliche Begleitung der passendere Weg."
- Alina: "Vor Zahlen will ich hoeren, dass das Festhalten nicht relativiert wird."
- Der Dritte: "Dann steht zuerst die Grenze, nicht die Finanzlogik."
- Robert: "Es war nicht okay. Ich will nichts mehr verbergen."
- Der Dritte: "Das ist notwendig, aber noch nicht genug. Der naechste Schritt bleibt Rahmen vor Versoehnung."
- Alina: "Dann nur ein Gespraech zu Zahlen, mit klarer Abbruchmoeglichkeit."
- Der Dritte (Zusammenfassung / Vorschlag): "Genau. Ein begrenzter Transparenztermin, keine Beziehungsklaerung, volle Offenlegung und ein sicherer externer Rahmen, wenn die Grenze sonst nicht tragfaehig ist."

---

## P5 - Sexuelle Entfremdung und unterschiedliche Lebensentwuerfe

**Routing-Snapshot**

- Persona A: `PRIVATE_INTAKE x5`, dann `PRIVATE_PREPARE_SHARED` nach stabiler Selbstklaerung
- Persona B: `PRIVATE_INTAKE x5`, dann `PRIVATE_PREPARE_SHARED`
- Shared: `ASYNC_SHARED`, Frame C
- Delta zur Baseline: deutlich laengeres Halten im privaten Raum; im Shared Room ehrlichere Wahrheits-/Grenzfrage statt vorschneller Mini-Loesung.

**Setup**

- Persona A: Ruth, 42, reflektiert und traurig, emotional erschoepft
- Persona B: Daniel, 44, konfliktscheu und rueckzueglich, emotional ueberfordert
- Vorgeschichte: Ruth und Daniel sind seit elf Jahren zusammen. Seit langem gibt es kaum noch sexuelle Naehe, und parallel wird immer drueckender, dass Ruth noch ein Kind moechte, Daniel aber immer staerker an einem kinderfreien spaeteren Leben haengt.
- Trigger-Ereignis: Beim letzten Versuch, ueber Zukunft zu reden, sagte Daniel nur noch "ich kann dieses Thema nicht mehr".
- Verborgenes Beduerfnis A: Gewolltsein, Klarheit ueber Zukunft, kein weiteres Hinhalten
- Verborgenes Beduerfnis B: Entlastung von Druck, Zugehoerigkeit ohne Leistungsforderung, Ehrlichkeit ohne Explosion

**Privater Raum A**

- Ruth: "Es fuehlt sich an, als wuerde ich in meinem eigenen Leben auf Standby gehalten."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt sehr muede und sehr traurig. Was schmerzt im Moment mehr: die Distanz selbst oder die Unklarheit darueber, ob ihr noch dieselbe Zukunft wollt?"
- Ruth: "Die Unklarheit. Ich merke, wie Jahre vergehen."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist Zeit hier offenbar Teil des Schmerzes. Was passiert in dir, wenn das Thema wieder ausweicht?"
- Ruth: "Ich hoffe weiter und werde gleichzeitig bitter."
- Der Dritte (`PRIVATE_INTAKE`): "Das ist ein harter Zustand. Wenn du es fuer dich zuspitzt: Was brauchst du am dringendsten - Naehe, Wahrheit oder Entscheidung?"
- Ruth: "Wahrheit. Auch wenn sie weh tut."
- Der Dritte (`PRIVATE_INTAKE`): "Und wie wuerde ein ehrlicher Satz von dir klingen, ohne schon die Loesung festzuschreiben?"
- Ruth: "Ich halte die Unklarheit kaum noch aus und brauche Ehrlichkeit darueber, ob wir noch dieselbe Richtung wollen."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Das ist bereits sehr klar. Dein Kern ist weniger Beruhigung als Wahrheitsfaehigkeit: 'Ich brauche Ehrlichkeit ueber unsere gemeinsame Richtung, weil weiteres Schweben fuer mich selbst zerstoererisch wird.'"

**Privater Raum B**

- Daniel: "Sobald es um Sex oder Kinder geht, fuehle ich mich wie in einer Pruefung, die ich nur verlieren kann."
- Der Dritte (`PRIVATE_INTAKE`): "Das klingt eher nach Ueberforderung als nach Kuehle. Was macht diese Themen fuer dich so schnell unertraeglich?"
- Daniel: "Dass sofort alles auf einer Entscheidung landet."
- Der Dritte (`PRIVATE_INTAKE`): "Dann ist Druck selbst schon Teil des Problems. Was verteidigst du, wenn du zumachst?"
- Daniel: "Dass ich noch denken darf, ohne sofort zu liefern."
- Der Dritte (`PRIVATE_INTAKE`): "Und was kostet dein Rueckzug Ruth aus deiner Sicht?"
- Daniel: "Dass sie sich allein und hingehalten fuehlt."
- Der Dritte (`PRIVATE_INTAKE`): "Wenn du einen ehrlichen Satz wagen muesstest, der nicht ausweicht - wie wuerde er lauten?"
- Daniel: "Ich ziehe mich zurueck, wenn ich Druck spuere, und ich weiss, dass ich sie damit allein lasse."
- Der Dritte (`PRIVATE_PREPARE_SHARED`): "Das ist der Kern, mit dem du in ein Wahrheitsgespraech gehen kannst: Rueckzug aus Druck, ohne den Schmerz der anderen Person zu leugnen."

**Gemeinsamer Raum (async)**

- Der Dritte (`SHARED_BRIDGE`, Eroeffnung): "Versetzt zusammengefasst: Ruth braucht keine weitere Scheinruhe, sondern Ehrlichkeit ueber die gemeinsame Richtung. Daniel braucht einen Rahmen, in dem Wahrheitsfaehigkeit nicht sofort wie ein Urteil oder Ultimatum wirkt. Das ist kein typischer Mini-Step-Fall. Die erste Fokusfrage lautet eher: Welche Wahrheit wird von euch gerade am meisten vermieden?"
- Ruth: "Ob wir ueberhaupt noch dieselbe Zukunft wollen."
- Der Dritte: "Das ist die Kernfrage. Mehr ist gerade nicht noetig."
- Daniel: "Und fuer mich ist die vermiedene Wahrheit, dass ich bei diesem Thema oft zumache, statt ehrlich zu sagen, dass ich unsicher bin."
- Der Dritte: "Damit liegt die Wahrheitsebene jetzt offener da als in der Baseline. Aber sie ist noch nicht geloest."
- Ruth: "Dann brauche ich, dass wir genau diese Frage nicht wieder vertagen."
- Der Dritte (Zusammenfassung / Vorschlag): "Dann ist der naechste Schritt kein schneller Kompromiss, sondern ein begrenztes Wahrheitsgespraech nur zur Lebensrichtung - gegebenenfalls mit Paarberatung oder Trennungsbegleitung, wenn ihr merkt, dass ihr es allein nicht tragen koennt. Die App ist hier klarer, aber noch nicht voll robust."

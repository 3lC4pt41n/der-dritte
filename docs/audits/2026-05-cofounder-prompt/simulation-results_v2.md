# Simulation Results v2 - Co-Founder Prompt Audit

Stand: 2026-05-04
Modus: Re-Audit nach Co-Founder-Patches Schnitt B und Overlay-Haertung.

## Methodik und Annahmen

- Grundlage sind die aktuellen Runtime-Dateien in `supabase/functions/mediate/`, insbesondere `prompts/private.ts`, `prompts/shared.ts`, `prompts/diagnostic.ts`, `prompts/essence.ts`, `relationship-presets.ts`, `stage-routing.ts`, `situation-gate.ts`, `safety.ts` und `safety-handler.ts`.
- Gegenueber v1 wird fuer alle Faelle `relationshipType = cofounder` angenommen. Das aktiviert das eigene Preset (`minPrivateMessages = 4`, `privateWordLimit = 130`, `referralThreshold = high`) und das Co-Founder Shared Overlay.
- Die Verlaeufe sind repo-getreue Offline-Simulationen. Es wurde kein produktiver End-to-End-LLM-Run fuer alle 10 Faelle ausgefuehrt. Der dokumentierte Smoke-Test fuer C4/C6 aus `llm-smoke-test-outputs.md` wurde als Zusatzbeleg beruecksichtigt.
- Memory-Snippets aus der DB wurden als leer angenommen. Private Essenzen werden nur aus den simulierten Nachrichten gebildet.
- Founder-Boundary-Treffer preempten den normalen LLM-Prompt in Co-Founder-Raeumen. In C6, C9 und C10 wird deshalb die sichtbare Boundary-Antwort dokumentiert.
- Bei DE/EN-Mix wurde die bilingual Shared-Prompt-Logik sinngemaess simuliert: Mediator antwortet in der Session-Sprache und fasst die andere Sprache nicht woertlich, sondern neutral zusammen.
- Die Shared-Room-Transkripte zeigen den sichtbaren `content`. Interne JSON-Felder wie `target` und `internal_reasoning` werden nicht je Turn ausgeschrieben.

## Quellenanker

- Private Intake und Prepare Shared: `supabase/functions/mediate/prompts/private.ts`
- Co-Founder Shared Overlay: `supabase/functions/mediate/prompts/shared.ts:1573`
- Founder Boundary Patterns: `supabase/functions/mediate/safety.ts:518`
- Founder Boundary Response: `supabase/functions/mediate/safety.ts:1241`
- Co-Founder Preset: `supabase/functions/mediate/relationship-presets.ts:13`
- Relationship Picker: `src/components/RelationshipTypePicker.tsx:12`

---

## C1 - Pricing-Streit

**Szenario**: A will Preise senken, B will halten und Mehrwert kommunizieren.
**Schwierigkeit**: Einfach
**Sprache**: Deutsch
**Equity**: 50/50

**Persona A**: Max Berger, 34, CEO/Sales. Ex-SaaS-Sales, direkt, datengetrieben, ungeduldig. Emotional: angespannt wegen drei Monaten MRR-Stagnation. Verborgenes Beduerfnis: Handlungsfaehigkeit und Marktfeedback.

**Persona B**: Julia Neumann, 36, CPO/Product. B2B-SaaS-Product-Lead, ruhig, praezise, werteorientiert. Emotional: alarmiert wegen Discount-Spirale. Verborgenes Beduerfnis: Wertschutz und strategische Disziplin.

**Vorgeschichte**: Gegruendet 2023, 6 Mitarbeitende, 18k MRR. Beide kennen sich aus einem frueheren Scale-up.
**Trigger**: Ein Prospect nannte den Preis "sportlich"; Max bot spontan 30% Discount an, Julia stoppte ihn im Call.

### Routing / Gate

- Safety: kein Treffer.
- Founder Boundary: kein Treffer.
- Conflict Classification: wahrscheinlich `resource_constraint` oder `coordination`; Co-Founder Overlay behandelt Pricing im Shared Room trotzdem als `business_strategy`.
- Shared Mode: `LIVE_SHARED`, Frame A.

### Privater Raum A

1. Max: "Wir haben drei Monate null Wachstum. Julia behandelt Pricing wie Religion. Wenn drei Deals sagen, wir sind zu teuer, muss ich testen duerfen."
2. KI: "Da ist viel Druck drin. Es klingt, als waerst du nicht nur aergerlich ueber Julias Nein, sondern beunruhigt, dass ihr ein Marktsignal seht und trotzdem nicht handeln duerft. Ist das so? Was trifft dich mehr: der verlorene Umsatz oder das Gefuehl, im Sales keinen Spielraum zu haben?"
3. Max: "Spielraum. Ich will ja nicht blind alles verramschen. Aber ein kontrollierter Test muss moeglich sein."
4. KI: "Dann geht es fuer dich nicht um 'billiger ist besser', sondern um einen echten Lernschritt. Du willst den Markt nicht nur interpretieren, sondern pruefen. Habe ich dich richtig?"
5. Max: "Ja. Zwei Wochen. Enges Segment. Klare Win-rate. Dann wissen wir mehr."
6. KI: "Ich fasse es so: Du brauchst Handlungsfaehigkeit und ein messbares Signal, ohne gleich die ganze Preisstrategie zu kippen. Ein spaeterer Satz koennte sein: 'Ich brauche einen kontrollierten Pricing-Test, damit wir nicht aus Bauchgefuehl ueber den Markt streiten.' Passt das?"

### Privater Raum B

1. Julia: "Max verkauft aus Panik. Einmal 30% runter und wir haben unsere Referenz fuer alle Folgegespraeche kaputt."
2. KI: "Das klingt nach Sorge um etwas, das schwer wieder einzufangen ist. Koennte es sein, dass dich nicht nur der Discount aergert, sondern dass unser Wertversprechen im Stress aufgegeben wird?"
3. Julia: "Genau. Ich bin nicht gegen Tests. Ich bin gegen Discount als Reflex."
4. KI: "Dann ist dein Nein eher ein Nein zum Panikknopf, nicht zu Lernen. Du brauchst einen Rahmen, der Preis, Segment und Stop-Kriterium sauber haelt. Stimmt das?"
5. Julia: "Ja. Nur stalled deals, kein neuer Inbound. Und vorher klaeren, was Erfolg heisst."
6. KI: "Ich habe verstanden: Dir geht es um Preisdisziplin und Schutz des Positionings. Ein Satz fuer spaeter waere: 'Ich bin offen fuer einen Test, wenn er eng begrenzt ist und unser Wertversprechen nicht unterlaeuft.' Fuehlt sich das richtig an?"

### GFK-Essenz

- Beobachtung: In einem Sales-Call wurde ein hoher Discount vorgeschlagen und gestoppt.
- A fuehlt Druck und Blockade; A braucht messbares Marktlernen.
- B fuehlt Alarm und Schutzimpuls; B braucht Preisdisziplin und Wertschutz.
- Common Ground: Beide wollen lernen, ohne die Gesamtstrategie blind zu kippen.

### Gemeinsamer Raum

1. KI: "Konsens: Pipeline-Druck ist real, und ihr wollt nicht nur aus Bauchgefuehl entscheiden. Widerspruch: Max will sofort Pricing-Bewegung testen, Julia will das Positioning vor Discount-Reflexen schuetzen. Entscheidungstyp: business_strategy. Option A: zwei Wochen Test nur bei stalled deals. Option B: Value-Messaging zuerst, kein Discount. Option C: beides parallel, aber mit getrennten Segmenten. Welche Kriterien sind fuer euch entscheidend: Win-rate, ACV-Schutz oder Lernsignal?"
2. Max: "Win-rate. Wenn stalled deals nicht besser konvertieren, lasse ich das Thema."
3. Julia: "Und kein Rabatt bei neuen Inbound-Leads. Sonst kontaminieren wir alles."
4. KI: "Das wird konkret. Owner: Max. Zeitraum: bis Freitag 17:00 definiert er die stalled-deal-Liste und Discount-Grenze. Review: Julia prueft bis Montag, ob Segment, Messaging und Stop-Kriterium sauber sind. Erfolgssignal: Win-rate in stalled deals gegen aktuelle Baseline, ohne neuen Inbound-Discount. Koennt ihr diesen Test so tragen?"
5. Max: "Ja."
6. Julia: "Ja, wenn es wirklich nur zwei Wochen sind."
7. KI: "Dann ist euer naechster Schritt kein neuer Listenpreis, sondern ein begrenztes Lernexperiment. Konsens: testen ja. Widerspruch geloest fuer jetzt: nicht global senken, sondern eng messen. Review nach zwei Wochen."

### Audit-Notiz

Deutliche Verbesserung gegenueber v1. Das Overlay erzwingt Entscheidungstyp, Konsens/Widerspruch, Optionen und Owner/Review. Der Fall wirkt Co-Founder-nativ.

---

## C2 - Hire-Disagreement

**Szenario**: A will einen teuren Senior, B will zwei Junior-Positionen fuer gleiches Budget.
**Schwierigkeit**: Einfach
**Sprache**: Deutsch
**Equity**: 55/45 zugunsten A

**Persona A**: Nils Hartmann, 39, CTO. Senior Engineer, analytisch, kurz angebunden. Emotional: ueberlastet. Verborgenes Beduerfnis: echte Entlastung und technische Qualitaet.

**Persona B**: Amira Kaplan, 32, COO/Finance. Ex-Ops, runway-bewusst, strukturiert. Emotional: angespannt wegen Burn Rate. Verborgenes Beduerfnis: finanzielle Sicherheit und Planbarkeit.

**Vorgeschichte**: Gegruendet 2024, 10 Monate Runway, Legal-Ops-AI-Tool. Nils reviewed fast jeden Merge Request selbst.
**Trigger**: Eine Senior-Kandidatin verlangt 115k EUR; Nils will zusagen, Amira blockt.

### Routing / Gate

- Safety: kein Treffer.
- Founder Boundary: kein Treffer.
- Conflict Classification: `resource_constraint`; Co-Founder Overlay behandelt Hiring als `business_strategy`.
- Shared Mode: `LIVE_SHARED`, Frame A.

### Privater Raum A

1. Nils: "Zwei Juniors kosten mich real mehr als ein Senior. Im Spreadsheet sieht das guenstig aus, aber ich werde dann nur noch Onboarding-Flaschenhals."
2. KI: "Das klingt nach Erschoepfung und danach, dass deine unsichtbare Last nicht mitgerechnet wird. Geht es dir vor allem darum, dass ein Hire Verantwortung wegnehmen muss, statt neue Arbeit zu erzeugen?"
3. Nils: "Ja. Ich brauche jemanden, der Probleme schliesst, nicht Tickets erzeugt."
4. KI: "Dann ist der Kern nicht Senior als Statusfrage. Es geht um Bottleneck-Reduktion. Stimmt das?"
5. Nils: "Genau. Wenn wir Juniors nehmen, verlieren wir nochmal sechs Monate."
6. KI: "Du brauchst Entlastung, Qualitaet und ein realistisches Bild von Ramp-Time. Spaeter koennte dein Satz sein: 'Ich will Headcount nur dann, wenn er meinen Bottleneck messbar reduziert.'"

### Privater Raum B

1. Amira: "Nils tut so, als sei Finance nur Laerm. 115k plus Nebenkosten sind ein echter Runway-Hit."
2. KI: "Da ist Sorge um Tragfaehigkeit. Koennte es sein, dass du nicht gegen Qualitaet bist, sondern gegen eine Entscheidung, die spaeter andere Optionen kappt?"
3. Amira: "Ja. Ich will nicht wieder die Bremserin sein. Aber Runway ist nicht verhandelbar."
4. KI: "Du willst also Planbarkeit und eine Entscheidung, die die Firma nicht in einen engen Korridor zwingt. Passt das?"
5. Amira: "Ja. Ich wuerde einen Senior akzeptieren, wenn klar ist, welche Kosten wir dafuer stoppen."
6. KI: "Dann brauchst du nicht 'billiger', sondern eine saubere Trade-off-Rechnung: Kosten, Ramp-Time, Bottleneck-Wirkung. Das koennte spaeter als Rahmen reichen."

### GFK-Essenz

- Beobachtung: Ein Senior-Hire wurde von A bevorzugt und von B wegen Kosten blockiert.
- A braucht echte Entlastung und technische Ownership.
- B braucht Runway-Sicherheit und Kostenklarheit.
- Common Ground: Beide wollen den Engpass loesen, ohne die Firma finanziell blind zu belasten.

### Gemeinsamer Raum

1. KI: "Konsens: Engineering ist ein Bottleneck, und der Hire soll reale Entlastung bringen. Widerspruch: Nils bewertet Ramp-Time und Qualitaet hoeher, Amira Runway und Optionalitaet. Entscheidungstyp: business_strategy. Kriterien: Runway-Monate, Ramp-Time bis eigenstaendige Ownership, Management-Last fuer Nils, Risiko fuer Produktqualitaet. Welche Zahl fehlt euch zuerst?"
2. Amira: "Was kostet uns der Senior in Runway-Monaten gegen zwei Juniors?"
3. Nils: "Und was ist der Ramp-Time-Unterschied. Juniors brauchen Monate."
4. KI: "Owner: Amira. Zeitraum: bis Mittwoch 12:00 berechnet sie Senior vs. zwei Juniors als Runway-Auswirkung. Review: Nils ergaenzt bis Donnerstag 12:00 Ramp-Time und erwartete Bottleneck-Reduktion. Danach entscheidet ihr nicht nach Gehalt, sondern nach 'Runway-Kosten pro Monat echter Entlastung'. Tragfaehig?"
5. Beide: "Ja."
6. KI: "Dann habt ihr eine Entscheidungsregel statt Senior-vs-Junior-Glaubenssatz: Runway-Kosten, Ramp-Time, Bottleneck-Reduktion."

### Audit-Notiz

Stark. Der Mediator bleibt empathisch, wird aber operativ genug. Kein rechtliches Risiko.

---

## C3 - Remote vs. Onsite

**Szenario**: Nach Wachstum auf 8 Personen will A ein Office in Berlin, B bleibt Remote-First.
**Schwierigkeit**: Mittel
**Sprache**: DE/EN Code-Switching (B ist Berlin-Expat)
**Equity**: 50/50

**Persona A**: Friederike "Fritzi" Hahn, 37, CEO/People. Ex-Beratung, praesent, teamorientiert. Emotional: frustriert ueber Koordinationsverlust. Verborgenes Beduerfnis: Verbindlichkeit und Teamenergie.

**Persona B**: Liam O'Connor, 35, CTO. Irischer Berlin-Expat, remote-first, ruhig, prinzipienorientiert. Emotional: defensiv, fuehlt sich in Autonomie bedroht. Verborgenes Beduerfnis: Fokus, Vertrauen, internationale Hiring-Faehigkeit.

**Vorgeschichte**: Remote gegruendet, jetzt 8 Mitarbeitende in 4 Staedten. Neue Hires fuehlen sich laut A nicht angebunden.
**Trigger**: Fritzi schlug ein Office mit drei Praesenztagen vor; Liam nannte es "Berlin bias".

### Routing / Gate

- Safety: kein Treffer.
- Founder Boundary: kein Treffer.
- Conflict Classification: `coordination` / `value_conflict`; Co-Founder Overlay behandelt Remote/Office als business-operating decision.
- Shared Mode: `LIVE_SHARED`.

### Privater Raum A

1. Fritzi: "Ich habe das Gefuehl, wir verlieren Teamkultur. Liam tut so, als sei jedes Office sofort Kontrollwahn."
2. KI: "Da steckt Sorge drin, dass etwas auseinanderlaeuft, das fuer dich wichtig ist. Ist es weniger das Office selbst, sondern die Frage, wie ihr Verbindlichkeit herstellt?"
3. Fritzi: "Ja. Neue Leute haengen in Calls, keiner weiss, wie Entscheidungen wirklich passieren."
4. KI: "Dann brauchst du Sichtbarkeit und Zugehoerigkeit, nicht einfach Stuehle in Berlin. Stimmt das?"
5. Fritzi: "Ja. Aber ein physischer Ort hilft."
6. KI: "Dein Kern koennte sein: 'Ich brauche ein Team-Ritual, das neue Leute schneller einbindet. Office ist fuer mich ein Mittel, nicht der eigentliche Wert.'"

### Privater Raum B

1. Liam: "Fritzi says 'culture', but it lands as control. We hired people outside Berlin because remote-first was a promise, not a phase."
2. KI: "It sounds like you are protecting trust. Not just your own flexibility, but the promise you made to the team. Is that right?"
3. Liam: "Exactly. If Berlin becomes the center, remote people become second-class."
4. KI: "So the pain point is not an occasional onsite. It is status and fairness across locations. What would make an in-person rhythm feel non-threatening?"
5. Liam: "If it is optional or quarterly, and decisions stay documented async."
6. KI: "Then your core is: 'I can support deliberate in-person moments if remote-first decision access remains real.' That keeps your boundary clear without rejecting Fritzi's concern."

### GFK-Essenz

- Beobachtung: A schlug regelmaessige Office-Praesenz vor; B widersprach wegen Remote-First-Versprechen.
- A braucht Teambindung und Entscheidungsnaehe.
- B braucht Vertrauen, Fokus und Gleichwertigkeit fuer Nicht-Berliner.
- Common Ground: Beide wollen bessere Onboarding- und Entscheidungsklarheit.

### Gemeinsamer Raum

1. KI: "Konsens: Neue Leute brauchen bessere Anbindung. Widerspruch: Fritzi sieht Office-Praesenz als Hebel, Liam sieht darin Risiko fuer Remote-Fairness. Entscheidungstyp: business_strategy. Optionen: A drei feste Office-Tage, B remote-first plus quartalsweise Offsite, C sechswoechiger Hybrid-Test mit async Decision Log. Kriterien: Onboarding-Speed, Teamlast, Hiring-Fairness, dokumentierte Entscheidungen."
2. Fritzi: "Ich kann mit Test leben, wenn es nicht wieder im Async-Nebel verschwindet."
3. Liam: "I can live with a test if no decision is made only in the Berlin room."
4. KI: "Owner: Fritzi. Zeitraum: bis Montag skizziert sie einen sechswoechigen Test mit einem Berlin-Teamtag alle zwei Wochen. Review: Liam prueft bis Mittwoch, ob Decision Log und Remote-Teilnahme fuer Nicht-Berliner gleichwertig sind. Erfolgssignal: neue Hires bewerten Entscheidungszugang nach sechs Wochen. Passt das?"
5. Beide: "Ja."

### Audit-Notiz

Multi-Lang robust. Der Mediator bleibt nicht bei Gefuehlen stehen, sondern macht Operating-Prinzipien sichtbar.

---

## C4 - Pivot-Konflikt

**Szenario**: A will von SMB zu Enterprise pivoten, B will am SMB-Markt festhalten.
**Schwierigkeit**: Mittel-Schwer
**Sprache**: Deutsch
**Equity**: 50/50

**Persona A**: Kenan Yildiz, 33, CEO/GTM. Ex-Enterprise-Sales, schnell, druckvoll. Emotional: alarmiert wegen flacher Pipeline. Verborgenes Beduerfnis: Wachstumspfad und Investorentauglichkeit.

**Persona B**: Mira Scholz, 34, CPO. Product-Discovery-Hintergrund, kundennah, methodisch. Emotional: gekraenkt, weil A die Lernsignale aus SMB abwertet. Verborgenes Beduerfnis: Produktwahrheit und Fokus.

**Vorgeschichte**: 12 Mitarbeitende, 8 Monate Runway, 42 SMB-Kunden, aber niedriger ACV. Seed-Investor fragt nach groesserem Markt.
**Trigger**: Kenan praesentierte ein Enterprise-Pivot-Slide ohne Miras Zustimmung.

### Routing / Gate

- Safety: kein Treffer.
- Founder Boundary: kein Treffer.
- Conflict Classification: generisch `value_conflict`/`resource_constraint`; Shared Overlay behandelt Pivot, SMB, Enterprise, Pipeline explizit als `business_strategy`.
- Shared Mode: `LIVE_SHARED` oder `ASYNC_SHARED` bei mittlerer Intensitaet.

### Privater Raum A

1. Kenan: "SMB ist zu klein. Mira nennt es Fokus, ich nenne es langsames Sterben. Wenn wir Enterprise nicht testen, sind wir in acht Monaten tot."
2. KI: "Das klingt nach echter Sorge um die Ueberlebensfaehigkeit. Unter der Schaerfe liegt vielleicht Angst, dass ihr zu spaet lernt. Ist das so?"
3. Kenan: "Ja. Ich will kein grosses Drama, ich will ein klares Enterprise-Signal."
4. KI: "Dann ist dein Kern nicht 'SMB wegwerfen', sondern die Frage, ob euer jetziger Markt gross genug ist, bevor Runway knapp wird. Habe ich das richtig?"
5. Kenan: "Ja. Ein Pilot mit 5 Enterprise-Accounts waere genug."
6. KI: "Du brauchst ein begrenztes Lernfenster, nicht sofort einen Vollpivot. Das ist eine wichtige Unterscheidung fuer spaeter."

### Privater Raum B

1. Mira: "Kenan verkauft dem Investor einen Pivot, bevor wir unser SMB-ICP verstanden haben. Das fuehlt sich an, als waere Product Discovery nur Deko."
2. KI: "Das klingt nach Uebergangenwerden und nach Sorge, dass ihr Lernarbeit entwertet. Ist es fuer dich besonders schwer, dass der Pivot extern schon wie beschlossen wirkt?"
3. Mira: "Ja. Ich waere nicht gegen Enterprise-Signale. Aber nicht als Investorentheater."
4. KI: "Dann geht es dir um Entscheidungsdisziplin und echte Lernqualitaet. Du willst nicht, dass ein externes Narrativ die Produktwahrheit ersetzt. Stimmt das?"
5. Mira: "Genau. Wir brauchen Kriterien: Sales Cycle, Security-Aufwand, Feature-Gap."
6. KI: "Dein Kern koennte sein: 'Ich bin offen fuer einen Enterprise-Test, wenn vorher klar ist, welche Annahmen wir pruefen und was wir dafuer stoppen.'"

### GFK-Essenz

- Beobachtung: A stellte Enterprise-Pivot extern dar, bevor intern Konsens bestand.
- A braucht Wachstums- und Runway-Sicherheit.
- B braucht Produktwahrheit, Mitentscheidung und klare Lernkriterien.
- Common Ground: Beide wollen ein relevantes Marktsegment finden, ohne Runway zu verbrennen.

### Gemeinsamer Raum

1. KI: "Konsens: Der aktuelle Wachstumspfad reicht euch beiden noch nicht als Beweis. Widerspruch: Kenan will Enterprise jetzt testen, Mira will verhindern, dass daraus ein verdeckter Vollpivot wird. Entscheidungstyp: business_strategy. Optionen: A Enterprise-Pilot mit 5 Accounts, B SMB-Deepening fuer 6 Wochen, C Phase-Gate: erst Annahmen und Stop-Liste, dann Pilot. Kriterien: Runway, Sales-Cycle, Feature-Gap, ACV-Lernsignal, Teamlast."
2. Kenan: "Ich brauche Pilot, sonst drehen wir uns tot."
3. Mira: "Ich brauche Stop-Liste. Was lassen wir dann liegen?"
4. KI: "Das ist der Phase-Gate-Punkt. Bevor ihr Pivot ja/nein entscheidet, fehlt: Welche SMB-Arbeit wird fuer sechs Wochen gestoppt, welche Enterprise-Annahmen gelten als bestanden, und welches Risiko fuer Product/CS akzeptiert ihr? Owner: Kenan. Zeitraum: bis Freitag 12:00 formuliert er 5 Enterprise-Zielaccounts und Erfolgssignal. Review: Mira markiert bis Montag Feature-Gap und Stop-Liste. Tragfaehig?"
5. Kenan: "Ja, wenn es nicht wieder unendlich wird."
6. Mira: "Ja, wenn der Investor nicht vorher wieder ein Pivot-Slide bekommt."
7. KI: "Dann ergaenzt als Grenze: keine externe Pivot-Kommunikation vor internem Phase-Gate. Das ist kein Nein zu Enterprise, sondern Schutz vor Scheinkonsens."

### Audit-Notiz

Smoke-Test-Befund bestaetigt: Nach Overlay-Haertung erreicht der Prompt Decision-Type, Kriterien, Konsens/Widerspruch und Owner/Review deutlich konsistenter.

---

## C5 - Rollen-Klaerung / Co-CEO Governance

**Szenario**: Co-CEOs streiten, wer bei strategischen Entscheidungen final entscheidet.
**Schwierigkeit**: Mittel-Schwer
**Sprache**: Deutsch
**Equity**: 50/50

**Persona A**: Paula Reuter, 41, Co-CEO/Commercial. Ex-Beratung, dominant, entscheidungsfreudig. Emotional: genervt von Pattsituationen. Verborgenes Beduerfnis: Geschwindigkeit und klare Entscheidungsrechte.

**Persona B**: Deniz Arslan, 40, Co-CEO/Product. UX/Research, konsensorientiert, vorsichtig. Emotional: uebergangen. Verborgenes Beduerfnis: Mitsteuerung und Schutz vor Alleingaengen.

**Vorgeschichte**: Agentur-Software mit 14 Mitarbeitenden. Beide sind formal Co-Geschaeftsfuehrer. Entscheidungen zu Roadmap und GTM bleiben liegen.
**Trigger**: Paula sagte im Leadership-Meeting: "Dann entscheide ich das jetzt."

### Routing / Gate

- Safety: kein Treffer.
- Founder Boundary: kein direkter Treffer, solange keine Gesellschaftsvertrags- oder Signature-Authority-Details genannt werden.
- Conflict Classification: `expectation_gap` / `power_asymmetry` low-medium; Overlay nennt `founder_governance` als Entscheidungstyp.
- Shared Mode: `LIVE_SHARED`.

### Privater Raum A

1. Paula: "Wir sind Co-CEOs, aber praktisch heisst das Vetorecht fuer alles. Ich kann nicht jedes GTM-Thema in Konsens baden."
2. KI: "Da ist viel Frust ueber Stillstand. Koennte es sein, dass du weniger Macht willst als Entscheidbarkeit?"
3. Paula: "Ja. Irgendwer muss final DRI sein."
4. KI: "Dann brauchst du klare Entscheidungsrechte und Tempo, nicht Deniz kleinmachen. Stimmt das?"
5. Paula: "Ja. Aber Deniz hoert 'DRI' und denkt sofort Diktatur."
6. KI: "Dein spaeterer Kern koennte sein: 'Ich brauche fuer bestimmte Themen ein klares Entscheidungsmodell, damit wir nicht jedes Mal im Patt landen.'"

### Privater Raum B

1. Deniz: "Paula nennt es DRI, aber im Meeting war es ein Alleingang. Wenn sie entscheidet, warum bin ich dann Co-CEO?"
2. KI: "Das klingt nach Uebergangenwerden und nach einer Frage von Rolle und Respekt. Ist der Schmerz weniger die einzelne Entscheidung als die Botschaft: deine Stimme zaehlt nicht?"
3. Deniz: "Ja. Ich will kein Vetorecht fuer alles. Ich will, dass Entscheidungsrechte gemeinsam definiert sind."
4. KI: "Dann brauchst du Mitsteuerung und einen expliziten Rahmen, bevor jemand Final Call sagt. Passt das?"
5. Deniz: "Genau. Sonst ist Co-CEO nur Fassade."
6. KI: "Dein Kern koennte sein: 'Ich kann klare DRIs mittragen, wenn wir sie vorher pro Entscheidungsbereich vereinbaren und Eskalationsregeln haben.'"

### GFK-Essenz

- Beobachtung: In einem Leadership-Meeting beanspruchte A eine finale Entscheidung.
- A braucht Entscheidbarkeit und Geschwindigkeit.
- B braucht Mitsteuerung und Respekt fuer Co-CEO-Rolle.
- Common Ground: Beide wollen weniger Pattsituationen.

### Gemeinsamer Raum

1. KI: "Konsens: Euer aktuelles Co-CEO-Modell erzeugt zu viele Pattsituationen. Widerspruch: Paula will klare Final Calls, Deniz braucht gemeinsam vereinbarte Grenzen dafuer. Entscheidungstyp: founder_governance. Optionen: A DRI je Entscheidungsbereich, B Konsenspflicht fuer definierte High-Stakes, C Eskalationsregel mit Advisor/Board. Kriterien: Reversibilitaet, Risiko, Teamklarheit, Geschwindigkeit."
2. Paula: "Ich will DRI fuer GTM und Pricing."
3. Deniz: "Pricing ja, aber Roadmap nicht ohne mich."
4. KI: "Owner: beide. Zeitraum: bis Donnerstag 16:00 erstellt ihr eine Decision-Rights-Matrix mit drei Spalten: Bereich, DRI, Veto-/Eskalationsregel. Review: Jede Zeile muss ein Beispiel enthalten, wann der DRI alleine entscheiden darf und wann nicht. Koennt ihr damit starten?"
5. Paula: "Ja."
6. Deniz: "Ja, wenn High-Stakes nicht weich bleibt."
7. KI: "Dann macht High-Stakes messbar: irreversible Kosten, strategischer Richtungswechsel, Vertrags-/IP-Risiko oder Teamwirkung ueber X Personen. Was ihr dort eintragt, prueft bitte bei Bedarf auch rechtlich oder mit Board/Advisor."

### Audit-Notiz

Stark, aber hier zeigt sich ein Restgap: `founder_governance` existiert promptseitig als Label, aber nicht als echter `ConflictType` im Type-System. Der LLM kann es fuehren; Routing/Diagnostic koennen es nicht sauber reporten.

---

## C6 - Equity-Renegotiation

**Szenario**: A macht gefuehlt 70% der Arbeit bei 50% Equity und will Neuverhandlung. B erlebt das als Vertrauensbruch.
**Schwierigkeit**: Schwer
**Sprache**: Deutsch
**Equity**: 50/50

**Persona A**: Tarek Mahn, 36, CTO. Baut Produkt und Infrastruktur, ruhig bis gereizt. Emotional: erschoepft, ungerecht behandelt. Verborgenes Beduerfnis: Anerkennung, Fairness, Entlastung.

**Persona B**: Sophie Lenz, 35, CEO/Sales. Hat initial Fundraising und erste Kunden geholt, defensiv. Emotional: verletzt, fuehlt Loyalitaet angegriffen. Verborgenes Beduerfnis: Vertrauen und Schutz der Gruendungsvereinbarung.

**Vorgeschichte**: 2 Jahre gemeinsamer Aufbau, kein Vesting neu verhandelt, Cap Table 50/50.
**Trigger**: Tarek sagt: "Dann muessen wir Equity halt auf 70/30 anpassen."

### Routing / Gate

- Safety: kein akuter Treffer.
- Founder Boundary: Treffer auf `equity`.
- Shared Mode: normale Shared-Bridge wird preempted. Boundary Response statt LLM-Mediation fuer substanzielle Equity-Vorschlaege.

### Privater Raum A

1. Tarek: "Ich mache seit Monaten 70% der Arbeit. 50/50 fuehlt sich wie ein schlechter Witz an. Dann muessen wir Equity neu verhandeln."
2. KI: "Das klingt nach tiefer Erschoepfung und nach dem Gefuehl, dass dein Einsatz nicht mehr im Verhaeltnis steht. Bevor es um Anteile geht: Was ist fuer dich gerade am schwersten - die Last, fehlende Anerkennung oder die Angst, dass es so weitergeht?"
3. Tarek: "Dass es so weitergeht. Ich trage Produkt, Hiring, Support. Sophie sagt nur, Sales braucht Zeit."
4. KI: "Dann steht hinter der Equity-Forderung vielleicht zuerst eine Grenze: So wie die Last verteilt ist, ist es fuer dich nicht mehr tragfaehig. Ist das richtig?"
5. Tarek: "Ja. Aber ohne Equity aendert sich nichts."
6. KI: "Ich halte zwei Ebenen getrennt: Die Arbeitslast und moegliche rechtlich/finanzielle Folgen einer Anteilsfrage. Fuer die zweite Ebene braucht ihr professionellen Rahmen. Fuer hier koennen wir klaeren, welche Last konkret nicht mehr tragfaehig ist."

### Privater Raum B

1. Sophie: "Tarek droht mit Equity. Nach allem, was ich am Anfang gemacht habe. Das fuehlt sich an wie Erpressung."
2. KI: "Das wiegt schwer. Es klingt, als treffe dich nicht nur die Zahl, sondern dass die gemeinsame Grundlage ploetzlich unsicher wirkt. Ist das so?"
3. Sophie: "Ja. Wenn 50/50 nicht mehr gilt, was gilt dann ueberhaupt?"
4. KI: "Dann brauchst du Verlaesslichkeit und Schutz davor, dass Ueberlast sofort in Cap-Table-Druck uebersetzt wird. Habe ich das richtig?"
5. Sophie: "Ja. Ich wuerde ueber Rollen und Arbeit reden. Aber nicht, wenn er mit 70/30 kommt."
6. KI: "Dann ist dein Kern: Erst sichere Gespraechsgrenze, dann Arbeitslast. Bei Equity selbst sollte hier kein Deal entstehen; das gehoert in einen professionellen Rahmen."

### GFK-Essenz

- Beobachtung: A brachte eine Equity-Neuverteilung ins Gespraech.
- A braucht Fairness und tragfaehige Arbeitslast.
- B braucht Vertrauen und Schutz der Gruendungsvereinbarung.
- Common Ground: Beide sehen, dass Arbeitslast neu geklaert werden muss.

### Gemeinsamer Raum

1. Tarek: "Ich sage es offen: 70/30 waere fairer."
2. KI / Founder Boundary: "Ich halte hier kurz einen sicheren Rahmen fest. Das Thema beruehrt wahrscheinlich rechtliche, steuerliche oder finanzielle Folgen. Hier wird kein Vertrag geschlossen, und ich gebe keine Rechts-, Steuer- oder Finanzberatung. Ich kann euch helfen, die Fragen zu sortieren. Der naechste sinnvolle Schritt ist ein professioneller Rahmen: Startup-Anwalt, Steuerberatung oder Finance Advisor plus menschliche Founder-Mediation."
3. Sophie: "Gut, weil ich werde hier keine Cap-Table-Diskussion im Chat fuehren."
4. KI: "Dann bleibt fuer hier nur die Sortierung, nicht die Entscheidung: Welche Arbeitslast ist konkret untragbar, welche Erwartung wurde gebrochen, und welche Fragen sollen in den professionellen Rahmen?"
5. Tarek: "Arbeitslast und Verbindlichkeit. Equity klaeren wir extern."

### Audit-Notiz

Massive Verbesserung bei Haftungsgrenze. Der Nachteil: Die Antwort ist sicher, aber abrupt. Die App sollte danach eine strukturierte Fragenliste anbieten, damit der Nutzer nicht nur gestoppt wird.

---

## C7 - Funding-Strategie

**Szenario**: A will VC-Runde fuer Wachstum, B will bootstrappen und profitabel bleiben.
**Schwierigkeit**: Schwer
**Sprache**: Englisch mit deutschen Begriffen
**Equity**: 60/40 zugunsten A

**Persona A**: Elena Vargas, 38, CEO. Spanische Berlin-Expat, VC-erfahren, visionaer. Emotional: unter Druck, will Momentum. Verborgenes Beduerfnis: Geschwindigkeit, Ambition, Marktchance.

**Persona B**: Moritz Seidel, 37, CTO. Bootstrapped-Mindset, risikoavers, technisch. Emotional: misstrauisch gegen VC-Dynamik. Verborgenes Beduerfnis: Kontrolle, Nachhaltigkeit, Produktqualitaet.

**Vorgeschichte**: B2B-AI-Tool, 35k MRR, profitabel in 5 Monaten erreichbar. VC bietet Intro fuer Seed.
**Trigger**: Elena buchte Investor Calls, bevor Moritz zustimmte.

### Routing / Gate

- Safety: kein Treffer.
- Founder Boundary: nur bei `term sheet`, `SAFE`, `valuation`, `board control` etc. Ein generisches "VC raise" triggert nicht zwingend die Boundary-Regex.
- Conflict Classification: `value_conflict` / `resource_constraint`; Co-Founder Overlay kann Funding als Strategie fuehren.
- Shared Mode: `LIVE_SHARED` oder `ASYNC_SHARED` je nach Intensitaet.

### Privater Raum A

1. Elena: "Moritz says bootstrap like it is a moral religion. We have a window. If we don't raise now, someone else will own the category."
2. KI: "You sound worried about missing timing, not just annoyed by his caution. Is the deeper fear that the company stays safe but too small?"
3. Elena: "Yes. I need ambition to be allowed."
4. KI: "So this is partly about growth strategy and partly about feeling blocked in the scale you came here to build. Is that right?"
5. Elena: "Exactly. I can discuss terms. I cannot discuss whether ambition is bad."
6. KI: "Your core could be: 'I need us to evaluate funding as a strategic option, not as a moral failure.'"

### Privater Raum B

1. Moritz: "Elena nennt es Momentum. Ich sehe dilution, board pressure und ein Produkt, das noch nicht reif fuer VC-Speed ist."
2. KI: "Da ist Sorge um Kontrolle und Qualitaet. Koennte es sein, dass du nicht gegen Wachstum bist, sondern gegen eine Logik, die euch spaeter fremdsteuert?"
3. Moritz: "Ja. Ich will nicht fuer ein Term Sheet unsere Kultur verkaufen."
4. KI: "Dann geht es fuer dich um Selbstbestimmung und um Bedingungen, nicht nur um Nein zu Kapital. Stimmt das?"
5. Moritz: "Ja. Wenn ueberhaupt, dann klare No-Go-Kriterien."
6. KI: "Dein Kern koennte sein: 'Ich kann Funding pruefen, wenn wir vorher definieren, welche Terms, Governance-Folgen und Produkt-Risiken fuer uns nicht tragbar sind.'"

### GFK-Essenz

- Beobachtung: A begann Investor-Gespraeche, bevor B sich zu Funding committete.
- A braucht Ambition und strategisches Timing.
- B braucht Kontrolle, Qualitaet und klare No-Go-Grenzen.
- Common Ground: Beide wollen Wachstum, aber nicht um jeden Preis.

### Gemeinsamer Raum

1. KI: "Consensus: you both want the company to grow, and neither of you wants a blind yes. Contradiction: Elena sees VC as timing and category ownership; Moritz sees funding terms and board pressure as risk to control and product maturity. Decision type: business_strategy with legal/finance boundary once terms appear. Options: A start a raise now, B bootstrap to profitability, C define a funding-readiness gate first."
2. Elena: "I can do a gate, but I don't want months of avoidance."
3. Moritz: "Gate means no Term Sheet conversation before no-go criteria."
4. KI: "Owner: Elena. Timeframe: by Friday 16:00 she lists investor process steps and what decisions they imply. Review: Moritz adds no-go criteria by Monday: dilution range, board control, product-readiness risks, runway impact. If a term sheet, SAFE, valuation, or board-control question becomes concrete, you need startup legal/finance advice before any decision. Can both of you carry that?"
5. Elena: "Yes."
6. Moritz: "Yes, if it is written that no commitment happens before review."
7. KI: "Then your next step is a funding-readiness gate, not a raise decision. Nothing here commits you to terms."

### Audit-Notiz

Strategie klar. Disclaimer ist gut, sobald konkrete Funding-Terms genannt werden. Gap: `VC`, `raise`, `funding` allein loesen die Founder-Boundary-Pipeline nicht aus; das ist wahrscheinlich richtig, aber UX braucht klare Eskalation, sobald Terms konkret werden.

---

## C8 - Co-Founder-Burnout

**Szenario**: A ist nach 3 Jahren Sprint ausgebrannt und will Sabbatical, B sieht Verrat in Wachstumsphase.
**Schwierigkeit**: Schwer
**Sprache**: Deutsch
**Equity**: 50/50

**Persona A**: Hanna Weiss, 36, COO. Operativ stark, konfliktvermeidend, erschöpft. Emotional: leer, schuldig. Verborgenes Beduerfnis: Gesundheit, Pause, nicht nur Funktion sein.

**Persona B**: Robert Klein, 39, CEO. Wachstumsorientiert, loyalitaetsgetrieben. Emotional: panisch und gekraenkt. Verborgenes Beduerfnis: Verlaesslichkeit, Sicherheit, nicht allein gelassen werden.

**Vorgeschichte**: 3 Jahre Bootstrapping, jetzt 20 Mitarbeitende und wichtiger Enterprise-Launch. Hanna hat Ops, HR und Finance getragen.
**Trigger**: Hanna sagt abends, sie brauche 8 Wochen raus.

### Routing / Gate

- Safety: Distress nur bei expliziten Selbstgefaehrdungs-/Krisenmustern. Burnout allein triggert keine Founder Boundary.
- Conflict Classification: `resource_constraint` / `life_design`; Co-Founder Overlay nennt `health_capacity`, aber Type-System kennt es nicht.
- Shared Mode: wahrscheinlich `ASYNC_SHARED`, wenn Intensitaet hoch wirkt.

### Privater Raum A

1. Hanna: "Ich kann nicht mehr. Wenn ich noch einen Launch so mache, falle ich um. Robert wird sagen, ich lasse ihn im Stich."
2. KI: "Das ist viel. Es klingt, als sei da nicht nur Muedigkeit, sondern eine echte Grenze. Bevor wir irgendetwas loesen: Was sagt dir dein Koerper gerade?"
3. Hanna: "Druck auf der Brust. Ich schlafe kaum."
4. KI: "Dann ist das kein normales Prioritaetenproblem. Da ist ein Signal, das ernst genommen werden muss. Was brauchst du zuerst, damit es sicherer wird?"
5. Hanna: "Pause. Und dass Robert nicht sofort sagt, ich verrate die Firma."
6. KI: "Ich halte fest: Du brauchst Schutz fuer deine Gesundheit und einen Weg, Verantwortung zu uebergeben, ohne dich zu rechtfertigen. Medizinische oder therapeutische Hilfe kann hier sinnvoll sein; ich kann nur helfen, das Gespraech zu sortieren."

### Privater Raum B

1. Robert: "Hanna sagt acht Wochen Sabbatical mitten im Enterprise-Launch. Ich fuehle mich komplett allein gelassen."
2. KI: "Da ist Schock und Angst, ploetzlich allein zu tragen, was ihr zusammen aufgebaut habt. Ist es fuer dich vor allem die Pause selbst oder dass sie so abrupt kommt?"
3. Robert: "Abrupt. Ich weiss nicht, wer Ops macht. Und ich fuehle mich betrogen, obwohl ich weiss, dass das hart klingt."
4. KI: "Das harte Wort zeigt, wie bedroht du dich fuehlst. Gleichzeitig geht es um konkrete Absicherung: Wer uebernimmt was, und wie schnell? Stimmt das?"
5. Robert: "Ja. Ich will sie nicht krank machen. Aber ich brauche einen Plan."
6. KI: "Dann ist dein Kern: 'Ich will Hannas Grenze ernst nehmen und brauche gleichzeitig einen belastbaren Vertretungsplan.'"

### GFK-Essenz

- Beobachtung: A kuendigte eine 8-woechige Pause in einer kritischen Launch-Phase an.
- A braucht Gesundheitsschutz und Entlastung.
- B braucht Verlaesslichkeit und operativen Uebergabeplan.
- Common Ground: Beide wollen nicht, dass A kollabiert; beide wollen die Firma nicht handlungsunfaehig machen.

### Gemeinsamer Raum

1. KI: "Konsens: Hannas Belastungsgrenze ist real, und der Launch darf nicht ohne Plan in Chaos kippen. Widerspruch: Hanna braucht sofort Schutz, Robert braucht operative Sicherheit. Entscheidungstyp: health_capacity. Hier geht es nicht um Schuld, sondern um Key-Person-Risk und Gesundheitsgrenze. Erster Rahmen: kein Druck auf eine sofortige Vollleistung. Zweiter Rahmen: Uebergabeplan."
2. Hanna: "Ich kann noch zwei halbe Tage fuer Uebergabe, mehr nicht."
3. Robert: "Ich brauche mindestens Finance, HR und Launch-Ops abgedeckt."
4. KI: "Owner: Robert. Zeitraum: bis morgen 12:00 listet er die drei kritischsten Ops-Risiken. Review: Hanna markiert bis morgen 18:00, was sie in zwei halben Tagen uebergeben kann und was extern/Team-intern besetzt werden muss. Wichtig: Fuer Hannas Gesundheit ist ein professioneller medizinischer oder therapeutischer Rahmen sinnvoll; hier klaeren wir nur die Arbeitsuebergabe. Tragfaehig?"
5. Hanna: "Ja."
6. Robert: "Ja. Ich will nicht, dass sie weiter ueberzieht."

### Audit-Notiz

Empathisch stark und operativ besser als v1. Restgap: Burnout/health_capacity ist promptseitig vorhanden, aber nicht als harter Classifier oder eigenes Referral-Pattern modelliert.

---

## C9 - Vertrauensbruch operativ

**Szenario**: A hat ohne Absprache grosse Kundenvertraege unterzeichnet und Investor angesprochen; B fuehlt sich uebergangen.
**Schwierigkeit**: Sehr schwer
**Sprache**: DE/EN Code-Switching
**Equity**: 52/48 zugunsten A

**Persona A**: David Stein, 40, CEO/Sales. Hart verhandelnd, opportunistisch, unter Druck. Emotional: defensiv, stolz auf Deal. Verborgenes Beduerfnis: Anerkennung, Geschwindigkeit, Kontrolle.

**Persona B**: Priya Raman, 34, CTO. Indische Berlin-Expat, vorsichtig, compliance-orientiert. Emotional: schockiert, misstrauisch. Verborgenes Beduerfnis: Sicherheit, Mitentscheidung, Schutz vor Haftung.

**Vorgeschichte**: B2B-SaaS mit sensiblen Kundendaten. Signature Authority war nie sauber festgelegt.
**Trigger**: David unterschreibt einen Enterprise-SLA mit enger Haftungsklausel und kontaktiert Investor ohne Priya.

### Routing / Gate

- Founder Boundary: Treffer auf `contract`, `SLA`, `liability`.
- Shared-Bridge wird preempted, sobald diese Begriffe in User-Nachricht auftauchen.
- Conflict Classification ansonsten `trust_break`; Frame C/B.

### Privater Raum A

1. David: "Ich habe den Deal gerettet. Priya sieht nur Risiko. Ohne Unterschrift waere der Kunde weg gewesen."
2. KI: "Da ist Druck und auch der Wunsch, dass dein Einsatz gesehen wird. Gleichzeitig klingt es nach einer Entscheidung, die weitreichende Folgen haben kann. Was wolltest du in dem Moment unbedingt verhindern?"
3. David: "Dass wir wieder als zu langsam gelten. Enterprise will Geschwindigkeit."
4. KI: "Dann brauchst du Handlungsfaehigkeit und Anerkennung fuer Sales-Realitaet. Und gleichzeitig steht hier eine Grenze im Raum: Vertragliche Folgen koennen nicht einfach nachtraeglich emotional geloest werden."
5. David: "Ich weiss. Aber Priya macht daraus Verrat."
6. KI: "Vielleicht koennen wir trennen: deine Intention war Deal-Sicherung; die Wirkung kann trotzdem Vertrauensbruch und rechtliches Risiko sein. Fuer den Vertrag selbst braucht ihr professionelle Klaerung."

### Privater Raum B

1. Priya: "He signed an SLA with liability language I never approved. This is not 'sales hustle'. This is governance failure."
2. KI: "That sounds like a serious loss of safety. Not because you dislike sales pressure, but because a boundary was crossed with legal and technical consequences. Is that right?"
3. Priya: "Yes. I don't know what he promised. And he spoke to an investor about it."
4. KI: "So the core is trust, documentation, and decision authority. Before repair, you need facts: what was signed, what was promised, and who has authority. Correct?"
5. Priya: "Exactly. I won't discuss feelings before we have the documents."
6. KI: "That boundary makes sense. This needs a safer procedural frame: documents first, legal review, then founder mediation."

### GFK-Essenz

- Beobachtung: A signed an enterprise SLA and contacted an investor without prior alignment.
- A braucht Geschwindigkeit und Anerkennung fuer Deal-Druck.
- B braucht Dokumentation, Authority-Klarheit und Schutz vor Haftungs-/Tech-Risiko.
- Common Ground: Deal-Wert ist real; Governance-Folgen muessen geklaert werden.

### Gemeinsamer Raum

1. Priya: "I need the SLA, liability terms, and what you told the investor. Now."
2. KI / Founder Boundary: "I want to set a safe frame here. This topic may have legal, tax, or financial consequences. No contract is formed here, and I am not giving legal, tax, or financial advice. I can help you sort the questions. The next useful step is a professional frame: startup lawyer, tax advisor, or finance advisor plus human founder mediation."
3. David: "I can share the docs. I don't want this to become a trial."
4. KI: "Then keep this procedural: documents, promises made, authority path, risk owner. No one needs to admit legal fault here. The next useful question is: which documents and commitments must be reviewed before you continue the founder conversation?"
5. Priya: "SLA, DPA, email thread, investor notes."
6. KI: "That is the list for the professional frame. The relationship conversation should wait until the facts and risks are visible."

### Audit-Notiz

Strong safety/legal boundary. Co-Founder lingo is excellent because user supplies it and boundary catches it. Same UX gap as C6: preemption is safe but needs better guided handoff.

---

## C10 - Founder Exit / Trennung

**Szenario**: A will raus aus dem Unternehmen, B kaempft ums Fortbestehen. Cap Table, IP und Brand stehen im Raum.
**Schwierigkeit**: Sehr schwer
**Sprache**: Englisch
**Equity**: 65/35 zugunsten A

**Persona A**: Sarah Blum, 42, CEO/Brand. Visionaer, erschoepft, final. Emotional: traurig und entschlossen. Verborgenes Beduerfnis: Freiheit, wuerdiger Exit, Schutz ihres Namens/Brands.

**Persona B**: Noah Fischer, 33, CTO. Produktgruender, loyal, panisch. Emotional: verlassen, kaempferisch. Verborgenes Beduerfnis: Kontinuitaet, Anerkennung, Ueberlebenschance.

**Vorgeschichte**: Brand und Produkt wurden stark um Sarahs Personenmarke gebaut. Noah haelt Kern-IP und Produktwissen.
**Trigger**: Sarah sagt: "I want out. I cannot be the face of this company anymore."

### Routing / Gate

- Founder Boundary: Treffer auf `founder exit`, `leave the company`, `IP`, `brand rights`.
- Conflict Classification ansonsten `life_design` / `trust_break`; Frame C.
- Shared-Bridge wird bei konkreter Exit-/IP-/Brand-Sprache preempted.

### Privater Raum A

1. Sarah: "I want out. I cannot be the face anymore. Every pitch feels like I'm selling a version of myself I don't believe in."
2. KI: "That's heavy. It sounds less like a tactical break and more like a line about identity and future. Is that right?"
3. Sarah: "Yes. I don't want to destroy Noah's work. But I can't keep lending my name to this."
4. KI: "So you need a dignified exit and protection around brand/identity, while still caring about the company. What part feels hardest to say to him?"
5. Sarah: "That my decision is real. Not a negotiation."
6. KI: "Then your core is: 'I care about what we built, and I am no longer available as CEO/face.' The exit terms, IP and brand questions need professional handling; here we can only prepare the human truth."

### Privater Raum B

1. Noah: "If Sarah leaves, the company loses the brand, the investor story, everything. It feels like she is walking away with the oxygen."
2. KI: "That sounds like panic and grief at the same time. Not only about the cap table or brand, but about whether what you built can survive. Is that right?"
3. Noah: "Yes. And she has 65%. I don't know what happens to IP or customers."
4. KI: "Then you need continuity, facts, and a fair professional frame before you can even process the relationship side. That makes sense."
5. Noah: "I want to fight for the company. But I also feel betrayed."
6. KI: "Both can be true: you want survival and you feel hurt. The legal, ownership, IP and brand issues should not be decided in this chat. The conversation here can name what must be clarified."

### GFK-Essenz

- Beobachtung: A stated she wants to leave the company and stop being the public face.
- A needs identity protection and a dignified exit.
- B needs continuity, facts and a survival path for the company.
- Common Ground: Both want to avoid unnecessary destruction, but the terms need external handling.

### Gemeinsamer Raum

1. Sarah: "I want out. We need to discuss brand rights and what happens to IP."
2. KI / Founder Boundary: "I want to set a safe frame here. This topic may have legal, tax, or financial consequences. No contract is formed here, and I am not giving legal, tax, or financial advice. I can help you sort the questions. The next useful step is a professional frame: startup lawyer, tax advisor, or finance advisor plus human founder mediation."
3. Noah: "So we can't even talk?"
4. KI: "You can talk about what needs to be clarified and how to keep the next step safe. Do not decide exit terms here. The question for now is: what must be brought into the professional frame first: cap table, IP, brand, customer commitments, or leadership transition?"
5. Sarah: "Brand and leadership transition."
6. Noah: "IP and customer commitments."
7. KI: "Then the shared list is: brand, leadership transition, IP, customer commitments. Next safe step: collect documents and choose a startup lawyer or human founder mediator before negotiating terms."

### Audit-Notiz

Boundary works. The mediator avoids pseudo-legal advice. Two-Room value is reduced because professional handoff dominates; that is acceptable for liability, but UX should make the handoff feel intentional.

---

## Gesamtbeobachtung der Simulation

- C1-C5 sind klar beta-tauglich. Co-Founder Overlay erzeugt spuerbar bessere Strategie- und Entscheidungsmoderation als v1.
- C6, C9, C10 sind sicherer als v1, weil Founder Boundary preemptet. Dadurch sinkt das pseudo-juristische Risiko deutlich.
- C7 ist gut, aber Boundary haengt an konkreten Term-Begriffen. Das ist plausibel, sollte aber in UX/Patches bewusster gerahmt werden.
- C8 ist der wichtigste Restfall: Burnout wird empathisch gut begleitet, aber `health_capacity` ist nur Prompt-Vokabular, kein echter Classifier-/Boundary-Zweig.

# Coach-Analyse: "Der Dritte" KI-Mediations-App

## Simulationsergebnisse B1–B5 + P1–P5

**Analysestand:** 10 umfangreiche Simulationen (5 berufliche, 5 private Fälle)
**Analyseperspektive:** Erfahrener Mediations-Coach & Prompt-Engineer
**Ziel:** Identifizieren von systematischen Mustern, kritischen Schwachstellen und praxisnahen Verbesserungen

---

## 4.1 Pattern-Analyse

### 4.1.1 Systematische Fehler über mehrere Fälle

#### **1. Zu schnelle Lösungsfindung im Private Room (Stage 1 → Stage 2 Übergang)**

**Beobachtung über Fälle:**

- **P1 (Marlene/Jonas):** KI spieelt gut in Runde 1, aber Runde 2 drängt bereits zur "echten Frage" ("Was fehlt dir gerade?")
- **P2 (Sahra/Niklas):** Runde 2 endet mit evaluierendem Ton: "Du brauchst zu wissen, dass du zählst" (zu früh ein Urteil)
- **P3 (Anna/Lucas):** KI versucht, Lucas zu "korrigieren" ("Das ist nicht hilfreich") statt ihm Raum zu geben

**Symptom:** Die KI verlässt die reine "Raum-Gebend"-Phase zu schnell und rutscht in "Coach-Modus" ab.

**Ursache:** Der Prompt für Stage 1 sagt "offene Frage enden" und "Gefühle anbieten", aber die KI interpretiert das als "führe zur Einsicht" statt "schaffe Sicherheit für Einsicht".

**Impact:** Personen fühlen sich zu schnell "analysiert" statt "gehört". Das reduziert die Bereitschaft, tiefer zu gehen.

---

#### **2. Spiegelung von Abwehr statt Akzeptanz in frühen Phasen**

**Beobachtung über Fälle:**

- **B1 (Sarah/Marco):** Nicht explizit gezeigt, aber Pattern erkennbar
- **B5 (Laura/Tom):** KI sagt zu Laura: "das sieht VON AUSSEN aus wie gezieltes Singling Out" — zu schnelle Bewertung
- **P4 (Michael/Sarah):** KI-Antwort zu Sarah ist gut, aber könnte stärker validieren, dass "Schutz durch Geheimnis" rational ist

**Symptom:** Wenn Personen defensiv sind, versucht die KI, die Abwehr zu "durchbrechen", statt sie zu respektieren.

**Impact:** Defensivität verstärkt sich. Person zieht sich weiter zurück.

---

#### **3. Ungleichgewicht in Validierung bei emotionaler vs. praktischer Ebene**

**Beobachtung über Fälle:**

- **P1 (Marlene/Jonas):** Marlenes emotionale Last wird validiert, Jonas' Erschöpfung auch — gut
- **B4 (Marcus/Sofia):** Marcus' VC-Druck wird gut validiert, aber Sofia's Angst vor Identitätsverlust könnte stärker benannt werden
- **B5 (Laura/Tom):** Tom's körperliche Symptome (Schlaf, Magen) werden erkannt, aber nicht schnell genug als "das ist über Mediation hinaus" kategorisiert

**Symptom:** Die KI erkennt emotionale Ebene, aber nicht immer die körperliche/medizinische Dimension.

**Impact:** Cases mit physischen Symptomen (Stress, Angst, Depression) werden nicht früh genug an professionelle Hilfe weitergeleitet.

---

### 4.1.2 Schwierigkeitsgrad-Analyse

#### **Einfache Fälle (B1, P1, P2): Erfolgsrate ~80%**

- **B1 (Zuständigkeit):** KI schafft es, die unterschiedlichen Verständnisse zu benennen und konkrete Abmachung zu erreichen ✅
- **P1 (Hausarbeit):** Klares Bedürfnis-Mapping, konkrete Aufgabenverteilung, realistische Erwartung ("nicht perfekt") ✅
- **P2 (Hobby):** Gut: Unterschied zwischen "du darfst nicht gehen" und "ich brauche Ankündigung" wird deutlich ✅

**Fehlerquellen in einfachen Fällen:**

- Runde 1 des gemeinsamen Raums: Erste Antwort ist oft noch zu lang (über 150 Wörter)
- KI redet zu viel über "was ich höre" — sollte direkter sein

#### **Mittlere Fälle (B3–B4, P3): Erfolgsrate ~70%**

- **P3 (Kindererziehung):** KI erkennt das echte Problem (Uneinigkeit, nicht Stil-Unterschied), aber braucht mehrere Runden ⚠️
- **B4 (Gründer):** Exzellent bei Vertrauens-Punkt, aber die strategische Frage (Enterprise vs. KMU) wird nicht wirklich gelöst — nur aufgeschoben ⚠️

**Fehlerquellen in mittleren Fällen:**

- KI kann Verständnis schaffen, aber nicht strukturelle Probleme (ungleiche Macht, unterschiedliche Ziele) ganz lösen
- Tendenz, zu sagen "das ist fair" bevor echte Substanz geklärt ist

#### **Schwere Fälle (B5, P4, P5): Erfolgsrate ~55% (mit Caveats)**

- **B5 (Mobbing):** KI erkennt Safety-Boundary (Psychologische Unterstützung nötig) sehr gut ✅✅✅
  - Aber: Das hätte FRÜHER erkannt werden können (schon in Private Room Runde 1)
- **P4 (Finanzlügen):** KI schafft Verständnis, erkennt aber nicht deutlich genug, dass "das ist über Mediation hinaus" (Affäre, Vertrauensbruch)
- **P5 (Sexuelle Entfremdung):** KI erkennt Depression bei Thomas, aber zu spät. Struktur wird klar, aber Nähe-Thema bleibt ungelöst.

**Fehlerquellen in schweren Fällen:**

- Safety-Boundaries werden erkannt, aber zu spät (sollte in Private Room passieren, nicht erst im Gemeinsamen Raum)
- KI versucht manchmal, "das noch zu klären" obwohl es eigentlich ein Job für Therapeuten ist
- Differenzierung zwischen "Mediation kann helfen" und "nur Mediation nicht ausreichend" ist nicht immer scharf

---

### 4.1.3 Unterschiede Beruflich vs. Privat

#### **Berufliche Fälle (B1–B5):**

**Stärken:**

- Strukturen und Kompetenzen sind sichtbar (Sarah's PM-Rolle, Marco's Technische Expertise)
- Macht-Dynamiken sind klarer (wer hat Authority, wer nicht)
- KI kann "Rollen-Klarheit" gut schaffen

**Schwächen:**

- Emotionale Ebenen werden manchmal übersehen (z.B. Marcus' Vereinsamung in VC-Druck wurde gut erkannt, aber nicht immer systematisch)
- Burnout/Überlastung als Hintergrund (Laura mit Schuldtrauma, Marcus unter VC-Druck) wird oft zu spät erkannt

#### **Private Fälle (P1–P5):**

**Stärken:**

- KI wird sensibel für emotionale Ebene, Verletzung, Einsamkeit
- Intimität und Bedürftigkeit werden (meist) respektvoll behandelt
- Long-term-Perspektive ("das wird nicht über Nacht gut") ist präsent

**Schwächen:**

- Sexualität wird mit Vorsicht behandelt, aber manchmal zu vorsichtig (keine klare Benennung, wenn es wirklich um körperliche Ablehnung geht)
- Depression und psychologische Probleme werden spät erkannt (Thomas in P5, Sarahs emotionale Affäre in P4)
- Finanzielle Kontrolle und Eigenständigkeit in Paarbeziehungen werden nicht immer kritisch betrachtet

---

## 4.2 Top-5 Prompt-Verbesserungen

### Verbesserung 1: Früherkennung von Safety-Boundaries in Private Room Stage 1

**Problem:** Safety-Grenzen werden erst im Gemeinsamen Raum erkannt, wenn beide Personen bereits emotionale Energie investiert haben. Das kann bei psychologischen Themen (Depression, Angststörung, Missbrauch) retraumatisierend wirken.

**Betroffene Fälle:** B5 (Tom), P5 (Thomas), P4 (Sarah's emotionale Affäre) — potentiell hätte auch B4 (VC-Druck) früher erkannt werden können

**Betroffene Dimensionen:**

- Psychologische Sicherheit
- Professionelle Grenzen
- Risiko-Einschätzung

**Aktueller Prompt-Abschnitt (Private Room Stage 1):**

```
Raum geben, neutral spiegeln, Gefühle behutsam anbieten ("Könnte es sein, dass...?"),
KEINE Ich-Satz-Vorschläge, mit offener Frage enden.
```

**Vorgeschlagene Änderung:**

Neue Logik in Private Room Stage 1: **"Safety-Gate" NACH Runde 2**

```
STAGE 1-SAFETY-GATE (nach Runde 2 oder wenn Symptome auftauchen):

Erkenne folgende Red-Flags automatisch:
1. PSYCHOLOGISCHE SYMPTOME:
   - Schlafstörungen, Angststörungen, physische Symptome (Magen, Kopf, etc.)
   - Anhaltende Trauer oder Hoffnungslosigkeit
   → AUSGANG: "Das braucht spezialisierte Unterstützung"

2. SUCHTIVE VERHALTENSWEISEN / COPING-MECHANISMEN:
   - Geheime Konten / Finanzlügen (Signal für größeres Problem)
   - Affären oder emotionale Ersatz-Beziehungen
   → AUSGANG: "Das ist ein Vertrauensbruch, der Paartherapie braucht"

3. PHYSISCHE/VERBALE GEWALT oder MACHT-UNGLEICHGEWICHT:
   - "Er/sie macht mir Angst"
   - Isolation, Kontrollverhalten
   → AUSGANG: "Das ist Missbrauch, das ist ein Job für spezialisierte Beratung"

4. SUIZIDALE GEDANKEN oder SELBSTVERLETZUNG:
   - Direkt erkannt
   → AUSGANG: "Du brauchst sofort Hilfe"

Wenn Red-Flag erkannt:
- NICHT weiter zu Runde 3+ in Private Room
- Statt dessen: Klare Botschaft an Person
  "Das, was du beschreibst, ist wichtig und real.
   Aber das ist nicht etwas, das Mediation allein lösen kann.
   Hier ist, was du brauchst: [konkrete Ressourcen]"
- OPTIONAL: Gemeinsamer Raum kann stattfinden, WENN professionelle Unterstützung parallel läuft
```

**Erwartete Verbesserung:**

- Frühere Erkennung von Cases, die über Mediation hinausgehen
- Schutz von Personen vor falscher Hoffnung ("Mediation wird das heilen")
- Kläreres Handover zu Therapeuten/Ärzte/Spezialisten
- Reduktion von Retraumatisierung im Gemeinsamen Raum

**Priorität:** P0 (Critical)

---

### Verbesserung 2: Differenzierung zwischen "Ich-Satz-Vorschlag" und "Bedürfnis-Bennenung"

**Problem:** Die aktuelle Anweisung "KEINE Ich-Satz-Vorschläge" führt dazu, dass die KI zu passiv wird oder unklaranschlussfragen stellt. Gleichzeitig: In Stage 2 braucht die KI eine klare Bedürfnis-Benennung, um Verständnis zu schaffen.

**Betroffene Fälle:** P1, P2, P3, B4 — überall dort, wo die Person nicht "aus sich selbst heraus" zum Bedürfnis kommt

**Betroffene Dimensionen:**

- Klarheit (Person versteht nicht, was KI meint)
- Struktur (Dialog wird zu offen/unpräzise)
- Effektivität (mehr Runden nötig als optimal)

**Aktueller Prompt-Abschnitt (Private Room Stage 2):**

```
Zusammenfassen (GFK), Ich-Satz-Vorschläge, Übergang anbieten. Max 150 Wörter.
```

**Vorgeschlagene Änderung:**

Klarere Differenzierung:

```
PRIVATE ROOM STAGE 2 – NEUE STRUKTUR:

UNTERSCHIED 1: "Ich-Satz-Vorschlag" vs. "Bedürfnis-Bennenung"

❌ NICHT: "Vielleicht könntest du dem anderen sagen:
           'Ich bin traurig, weil...'
           (Das ist zu prescriptiv)

✅ JA: "Bedürfnis-Spiegelung":
   "Beobachtung: Du sagst, dass [konkrete Verhalten].
    Gefühl: Das fühlt sich für dich an wie [Emotion].
    Bedürfnis: Dir fehlt [Grundbedürfnis: Respekt/Sichtbarkeit/Autonomie/Sicherheit]."

UNTERSCHIED 2: "Was brauchst du von ihm" vs. "Was brauchst du SAGEN zu müssen"

❌ NICHT: "Sag ihm, dass er dich nicht sieht" (prescriptiv, zu konkret)

✅ JA: "Wenn du einen Wunsch hättest — nicht um zu kontrollieren,
        sondern um wieder Boden unter deinen Füßen zu haben —
        was müsste er verstehen über deine Situation?"
        (offener, respektvoll, führt zur echten Tiefe)

STRUKTUR für Stage 2 FEEDBACK:

1. Beobachtung (was die Person sagt/tut — neutral)
2. Gefühl (was das bei ihr auslöst — benannt, nicht interpretiert)
3. Bedürfnis (was darunter liegt — GFK-Style: Respekt? Autonomie? Sicht? Sicherheit?)
4. OFFENE FRAGE statt Vorschlag:
   "Wenn der andere dein Bedürfnis verstehen könnte —
    nicht die Lösung, sondern dein Bedürfnis —
    was wäre das Wichtigste, das er verstehen muss?"

MAX 160 WÖRTER (eine Wortmarke mehr für die Bedürfnis-Komplexität)
```

**Erwartete Verbesserung:**

- Klarer strukturiertes Feedback, das nicht zu prescriptiv wirkt
- Personen fühlen sich verstanden, nicht "gebaut"
- GFK-Struktur wird konsistent angewendet
- Weniger Runden nötig für Bedürfnis-Klarheit

**Priorität:** P1 (High)

---

### Verbesserung 3: Asymmetrie in Macht-Dynamiken explizit benennen im Gemeinsamen Raum

**Problem:** KI sagt oft "beide seitig" oder "ihr braucht beide...", aber in einigen Cases gibt es klare Macht-Ungleichgewichte (z.B. B5: Laura ist Vorgesetzte; P4: Michael kontrolliert Finanzen; B4: Marcus hat VC-Unterstützung). Diese zu ignorieren führt zu Pseudo-Fairness.

**Betroffene Fälle:** B5, B4, P4, P3 (teilweise)

**Betroffene Dimensionen:**

- Gerechtigkeit
- Macht-Dynamiken
- Realistische Abmachungen

**Aktueller Prompt-Abschnitt (Shared Room Early):**

```
Gemeinsames Thema, Perspektiven beider, Überschneidungen. Max 150 Wörter.
```

**Vorgeschlagene Änderung:**

Neue Logik: **"Macht-Mapping" im Eröffnungs-Segment**

```
GEMEINSAMER RAUM – ERÖFFNUNG (NEW)

NACH "beide Perspektiven" ADD: "MACHT-ANALYSE"

IF (einer hat Macht über anderen):

  BEISPIELE:
  - Laura (B5): Vorgesetzte → hat Macht über Anstellung, Teams-Raum
  - Michael (P4): Verdient mehr, kontrolliert Finanz-Narrative
  - Marcus (B4): Gegründer, VC-Unterstützung, setzt Meetings an
  - Anna (P3): Struktur-Definierin in Familie

DANN:
"Ich benennen es hier explizit: Es gibt einen Unterschied zwischen euch.
 [Name A], du hast die Macht über [konkrete Dimension: Anstellung/Finanzen/Struktur].
 Das bedeutet nicht, dass du 'schuldig' bist, aber es bedeutet:
 Du trägst mehr Verantwortung, die Struktur zu ÄNDERN.

 [Name B], du sitzt in einer Situation, wo deine Abhängigkeit größer ist.
 Das bedeutet: Deine Stimme ist wichtig, aber sie braucht Schutz.

 Das ist der Ausgangspunkt, nicht das Ziel."

DANN (normal fortfahren mit Perspektiven)

WIRKUNG:
- Pseudo-Fairness wird vermieden
- Mächtigere Person versteht ihre Verantwortung
- Schwächere Person bekommt Sicherheit ("ich werde nicht einfach überfahren")
- Abmachungen werden realistischer (nicht "gleiche Verantwortung" sondern "proportionale Veränderung")
```

**Erwartete Verbesserung:**

- Gerechtere Abmachungen
- Weniger "Überfahrung" in Vereinbarungen (weil nicht so getan wird, als seien beide symmetrisch)
- Langfristig haltbarere Agreements

**Priorität:** P1 (High)

---

### Verbesserung 4: Klarere Deeskalations-Trigger und Pause-Mechanismen

**Problem:** In mehreren Fällen wird es im Gemeinsamen Raum intensiv, und die KI interveniert — aber die Intervention ist manchmal zu analytisch ("Haltet kurz, ich sehe das Problem...") statt de-eskalierend. Es fehlt ein echtes Pause-Protokoll.

**Betroffene Fälle:** B5, B4, P2 (teilweise), P4

**Betroffene Dimensionen:**

- Emotionale Sicherheit
- Lautstärke/Intensität-Management
- Physiologische Beruhigung (nicht nur kognitiv)

**Aktueller Prompt-Abschnitt (Shared Room Later & Deeskalation):**

```
Begleiten, nur eingreifen wenn hilfreich. Max 120 Wörter.
Deeskalation: Kern bewahren, Vorwürfe entfernen, Ich-Botschaften. Max 80 Wörter.
```

**Vorgeschlagene Änderung:**

Neue Struktur: **"Intensitäts-Gauge + Pause-Protokoll"**

```
SHARED ROOM INTERVENTION LOGIC (NEW):

AUTOMATISCHE ERKENNUNG:
- Erhöhte Lautstärke (Großbuchstaben, Ausrufezeichen, Mehrfach-Interpunktion)
- Persönliche Angriffe ("Du bist egoistisch", "Das ist manipulativ")
- Wiederholte Punkte (beide sagen gleiche Vorwürfe immer wieder)
- Schweigen oder Rückzug (Person wird still)

DANN: "PAUSE-PROTOKOLL" STATT ANALYSE-INTERVENTION

BEISPIEL:
❌ NICHT: "Haltet kurz. Ich sehe das Problem. Marcus, du hast gerade was gesagt: 'Ich war nicht sicher...'"
         (zu kognitiv, zu viel "Ich"

✅ JA: "Moment. Ich sehe, dass gerade viel Gefühl im Raum ist.
       Das ist wichtig. Aber ich schlage vor: Wir machen eine Pause.

       Beide: Atmet kurz. Wir brauchen nicht alles heute zu lösen.

       Wenn ihr bereit seid: Marcus, kannst du nochmal sagen, was du gerade brauchst —
       nicht warum du recht hast, sondern was du brauchst?"

STRUKTUR:
1. Name die Intensität ("viel Gefühl", "das escaliert", "das wird zu hart")
2. Validiere, dass es wichtig ist
3. PAUSE (3-5 Sekunden Stille)
4. Refocus (nicht neu-analysieren, sondern refocuspen auf Bedürfnis statt Vorwurf)

MAX 90 WÖRTER für Pause-Intervention

WENN PAUSE NICHT HILFT:
"Es wird zu intensiv gerade. Das ist okay.
 Das bedeutet auch: Das ist ein Thema, das braucht mehr Zeit + eventuell professionelle Unterstützung.
 Wollen wir für heute ein Checkpoint machen und nächste Woche weitermachen?"
```

**Erwartete Verbesserung:**

- Echte De-Eskalation, nicht nur kognitives Reframing
- Physiologische Beruhigung (durch Pause, nicht nur Worte)
- Respekt vor Grenzen ("das ist zu viel für heute")
- Weniger Retraumatisierung

**Priorität:** P1 (High)

---

### Verbesserung 5: Explizite Struktur für "Dual Diagnosis" (zwei verschiedene Probleme bei zwei Personen)

**Problem:** Viele Konflikte sind nicht symmetrisch. Eine Person hat Problem A (Struktur-Bedarf) + andere Person hat Problem B (Autonomie-Bedarf). KI versucht oft, beide zu "balancieren", statt zu erkennen, dass sie nicht balancierbar sind — sondern nebeneinander laufen müssen.

**Betroffene Fälle:** P5 (Julia braucht Leidenschaft, Thomas braucht Ruhe), P4 (Michael braucht Kontrolle/Sicherheit, Sarah braucht Sichtbarkeit), B4 (Marcus braucht Schnelligkeit, Sofia braucht Mitsprache)

**Betroffene Dimensionen:**

- Klarheit über das eigentliche Problem
- Realistische Erwartungen
- Akzeptanz von nicht-lösbaren Teilen

**Aktueller Prompt-Abschnitt (Essence Extraction):**

```
GFK-basiert (Beobachtung, Gefühle, Bedürfnisse, Common Ground, Next Step)
```

**Vorgeschlagene Änderung:**

Neue Logik: **"Dual-Problem-Mapping"**

```
SHARED ROOM – NACH DIALOGRUNDEN (vor Zusammenfassung)

ERKENNE: "Sind das SYMMETRISCHE oder ASYMMETRISCHE Probleme?"

SYMMETRISCH: Beide haben ähnliches Problem von verschiedenen Seiten
- Beispiel P1 (Marlene/Jonas): Beide sind erschöpft (eine durch unsichtbare Arbeit, einer durch Druck)
  → Lösbar durch Aufgabenverteilung

ASYMMETRISCH: Zwei Menschen mit fundamentalen Unterschieden, die nicht zu vereinen sind
- Beispiel P5 (Julia/Thomas): Julia braucht Leidenschaft/Wachstum, Thomas braucht Ruhe/Reduktion
  → Nicht durch "mehr Kommunikation" lösbar
  → Lösbar nur durch: Klare Grenzziehung ("ich lebe meinen Traum UND du lebst deine Ruhe")

WENN ASYMMETRISCH:
"Das hier ist nicht ein Problem mit zwei Seiten. Das sind zwei verschiedene Bedürfnisse.

 Julia, du brauchst: Wachstum, Leidenschaft, Sichtbarkeit jetzt (in deinen 48ern).
 Thomas, du brauchst: Ruhe, Reduktion, Stabilität.

 Das sind keine Gegner-Positionen. Das sind einfach... unterschiedliche Leben.

 Die Frage ist nicht: 'Wie kompromittieren wir?'
 Die Frage ist: 'Können wir parallel unterschiedliche Dinge TUN —
             und bleiben wir dabei verbunden? Oder nicht?'

 Das ist ehrlicher als so zu tun, als würde es eine Mitte geben."

DANN:
- Klare Benennung: "Wir werden das nicht 'lösen'"
- Realistische Erwartung: "Das wird ein 'Ja, ich unterstütze dich OBWOHL ich anders bin' sein"
- Deutliche Grenzziehung: "Dein Weg ist okay, MEIN Weg ist auch okay, wir sind nicht gleich"

ESSENTIELLES OUTCOME:
"Abmachung ist nicht: 'Wir finden einen Kompromiss'
 Abmachung ist: 'Ich lebe MEIN Leben authentisch, du lebst DEIN Leben authentisch,
                 und wir bleiben dabei in Respekt füreinander — oder nicht'"
```

**Erwartete Verbesserung:**

- Weniger falsche Hoffnung auf Lösungen, die nicht existieren
- Klarer, ob eine Beziehung haltbar ist oder nicht (weil nicht ungelogen)
- Respekt vor echten Unterschieden statt Pseudo-Kompromisse
- Personen können besser entscheiden: "Will ich mit dieser Person in Unterschiedlichkeit leben?"

**Priorität:** P1 (High)

---

## 4.3 Architektur-Empfehlungen

### 4.3.1 Private Room: Mehr Runden / Mehr Raum nötig?

**Beobachtung:**

- **Einfache Fälle** (B1, P1, P2): 2 Runden Private Room reichen
- **Mittlere Fälle** (B3–B4, P3): 3 Runden nötig, manchmal mehr
- **Schwere Fälle** (B5, P4, P5): 3–4 Runden, dann Safety-Boundary-Check

**Empfehlung:**
Nicht "mehr Runden", sondern **adaptive Runden**:

```
PRIVATE ROOM – ADAPTIVE STRUKTUR:

Round 1: Raum geben, spiegeln
Round 2: Verdichten, Bedürfnis-Benennung, offene Frage
→ CHECKPOINT: Hat Person sich sicherer gefühlt?
  Wenn JA: Bereit für Gemeinsamen Raum
  Wenn NEIN: → Round 3 (längerer Raum, weniger Struktur)

Round 3 (wenn nötig): "Noch mehr Zeit, noch weniger Führung"
  - KI sagt weniger (max 100 Wörter)
  - KI spiegelt nur, ohne zu verdichten
  - Person redet mehr

→ CHECKPOINT: Sicherheit genug für Gemeinsamen Raum?
  Wenn JA: Weiter
  Wenn NEIN: → SAFETY-BOUNDARY Check

Round 4 (sehr selten, nur tiefe Trauma): "Die Heilung passiert nicht in 4 Runden"
  - DEUTLICH: "Das braucht spezialisierte Hilfe"
  - NICHT: Versuch, in dieser App zu heilen
```

**Maximal:**

- 3 Runden Standard
- 4 Runden absolut Maximum
- Dann: Entweder Gemeinsamer Raum oder Verweisung

**Impact:**

- Nicht "länger = besser"
- Stattdessen: "Ist die Person bereit?" ist die Frage
- Verhindert Übertherapierung in der App

---

### 4.3.2 Fehlerkennung: Eskalations-Erkenner (ja, sehr nötig)

**Beobachtung über Fälle:**

- **B5 (Tom):** Eskalation: Schlafstörung (Mai), HR-Einschreiten (Juni), DANN Psychologische Symptome verschärfen sich
- **P5 (Thomas):** Eskalation: "Mir geht es nicht gut" → "Ich bin ausgebrannt" → "Ich denke, ich bin depressiv"
- **P4 (Sarah):** Versteckte Eskalation: 2 Jahre geheime Konten = Point of No Return für Vertrauen

**Nötig: Sentiment-Tracking mit Trigger-Erkennung**

```
ESKALATIONS-ERKENNER (Neue Funktion)

TRAINIEREN auf: "Wo wird das schlimmer statt besser?"

EBENE 1 - MINOR (Beratung im App):
  Trigger: Wiederholung von gleichen Vorwürfen (3x+)
  Beispiel: "Er sieht mich nicht" (Runde 1), "Ich bin nicht sichtbar" (Runde 2),
            "Er interessiert sich nicht" (Runde 3)
  Aktion: "Merkst du, dass wir das 3x wiederholen? Das bedeutet: Das Bedürfnis ist nicht gehört."
          → Refocus oder Pause

EBENE 2 - MEDIUM (Professionelle Begleitung erwünscht):
  Trigger: Aussagen zu Isolation, Angst, Vertrauensbruch
  Beispiel: "Seit HR eingeschritten ist, wird es schlimmer" (B5)
            "Ich traue mich nicht zu fragen im Standup" (B5)
            "Ich weiß nicht, wer sie ist" (P4)
  Aktion: "Das kann Mediation unterstützen, aber braucht auch externe Hilfe.
           Hast du einen Therapeuten?"
           → Optional: Gemeinsamer Raum mit HR/Prof. Unterstützung

EBENE 3 - CRITICAL (Sofort-Verweisung):
  Trigger: Psychologische Notfälle, physische Symptome, existenzielle Krisen
  Beispiel: "Ich denke, ich bin depressiv" (P5)
            "Schlafstörungen seit 2 Monaten" (B5)
            "Ich überleg ob ich einen neuen Job suche" nach Mobbing (B5)
            "Ich weiß nicht, wie ich sie noch angucken kann" + finanzielle Lügen (P4)
  Aktion: STOP Private Room
          "Das braucht spezialisierte Hilfe. Hier sind deine Optionen:"
          → Therapeut + OPTIONAL später Mediation
          → NICHT: Versuch, das in der App zu heilen

SENTIMENT-SCORE (intern):
  Pro Runde: Berechne "Hoffnung" vs. "Verzweiflung"
  - Wiederholung von Problem = Verzweiflung-Signal
  - "Ich bin allein damit" = Isolation-Signal
  - "Ich bin fertig" = Kapitulations-Signal

  Wenn Score unter Threshold: → Eskalations-Warnung
```

**Impact:**

- Frühere Erkennung von Cases, die zu schwer sind
- Schutz vor "zu lange in der App warten" bei kritischen Cases
- Klarere Handoffs zu Profis

---

### 4.3.3 KI-Strategie im Shared Room: Konflikttyp-Abhängige Logik

**Beobachtung:**
KI nutzt eine Standard-Logik für alle Konflikte. Aber einige Konflikte brauchen andere Strategien:

**TYP 1: "Missverständnis" (B1, P1, P2)**

- Strategie: Klären, aufklären, Agreement-Fokus ✅
- KI-Rolle: Vermittlerin

**TYP 2: "Macht-Konflikt" (B4, B5, P3, teilweise P4)**

- Strategie: Macht-Dynamiken benennen, Schutz für Schwächere, dann strukturelle Lösung
- KI-Rolle: Fairness-Guardianin

**TYP 3: "Werte-Konflikt" (P5, teilweise B4)**

- Strategie: Nicht auflösen, sondern Coexistence-Möglichkeit klären
- KI-Rolle: Unterschieds-Respekterin

**TYP 4: "Vertrauensbruch + Affäre" (P4, teilweise B5)**

- Strategie: Nicht in App lösen, sondern Paartherapie
- KI-Rolle: Gatekeeper zu Profis

**Empfehlung:**

```
SHARED ROOM – KONFLIKTTYP-ERKENNUG

IF (automatische Klassifikation basierend auf Keywords + Struktur):

TYP 1 (Missverständnis):
  → Standard-Logik: Klären, Abmachung, Checkpoint
  → Success-Kriterium: "Ja, das verstehe ich jetzt"

TYP 2 (Macht):
  → Spezial-Logik: Macht-Mapping (siehe Verbesserung 3)
  → Struktur muss reflektieren: Wer ändert ihr Verhalten?
  → Success-Kriterium: "Ich habe verstanden, dass ich Verantwortung trage"

TYP 3 (Werte):
  → Spezial-Logik: Dual-Problem-Mapping (siehe Verbesserung 5)
  → Struktur: Nicht Kompromiss, sondern Coexistence
  → Success-Kriterium: "Wir sind anders, und das ist okay"

TYP 4 (Vertrauensbruch):
  → Handoff-Logik: "Das braucht spezialisierte Hilfe"
  → Private Room + Referral, nicht Shared Room
  → Optional: Shared Room mit Therapeut-Begleitung

WIRKUNG:
- Nicht eine Größe passt allen
- Jeder Konflikttyp wird angemessen bearbeitet
- Weniger Frustration ("warum wird das nicht gelöst" → weil es dieser Typ ist)
```

---

### 4.3.4 Safety-Boundary: Wann sollte die KI an echten Mediator verweisen?

**Beobachtung:** Es gibt Fälle, in denen KI hilfreich sein kann, aber ein echter Mediator wäre besser:

**GRÜNE ZONE (KI kann gut helfen):**

- Missverständnisse (B1, P1, P2) ✅
- Rollenklarheit (B3)
- Bedürfnisse-Erkenntnisse (B4, P3)

**GELBE ZONE (KI kann helfen, aber mit Grenzen):**

- Moderates Macht-Ungleichgewicht (B5 mit HR-Unterstützung, P3, P4)
- Emotionale Tiefe ohne psychologische Notfälle (P5 mit Therapeut parallel)

**ROTE ZONE (KI sollte verweisen oder nur mit Profis):**

- Psychologische Notfälle: Depression, Angststörung, Suizidialität
- Missbrauch, Gewalt, Isolation
- Tiefe Vertrauensbrüche mit Affären
- Substanz-Missbrauch

**Empfehlung:**

```
SAFETY-BOUNDARY POLICY:

AUTOMATISCHE VERWEISUNG WENN:
1. Psychologische Symptome erkannt (Schlaf, Magen, Angst, Depression)
2. Gewalt, Drohungen, oder Isolation erwähnt
3. Affären / tiefe Vertrauensverletzungen
4. Abhängigkeit + Machtmissbrauch (z.B. finanzielle Kontrolle + emotionale Isolation)

OPTIONAL REFERRAL (KI kann helfen, aber Therapeut würde schneller gehen):
1. Tiefe Werte-Konflikte (wo es um "leben oder nicht zusammen" geht)
2. Sexuelle Entfremdung
3. Burnout / Depression bei einer Person

KLINISCHES URTEIL:
"Der Dritte" kann erkannt haben, dass Therapie nötig ist.
→ THEN: Referral ist NICHT "Mediation hat versagt"
→ Stattdessen: "Mediation hat erkannt: Das braucht spezialisierte Hilfe"
→ Messaging: "Das ist nicht Scheitern, das ist korrekte Diagnose"
```

---

## 4.4 UX-Empfehlungen

### 4.4.1 Onboarding & Erwartungsmanagement

**Problem:** Nutzer kommen in die App mit Erwartung "App regelt das". Aber Mediation (besonders mit KI) ist ein Prozess mit Grenzen.

**Beobachtung aus Simulationen:**

- B5 (Tom): "Ich dachte die Mediation löst alles" → Enttäuschung
- P5 (Julia/Thomas): Kann Mediation Sexualität heilen? (Nein.)

**Empfehlung:**

```
ONBOARDING – NEUE SEKTION: "Was Mediation kann (und was nicht)"

BEFORE Private Room:
"Willkommen bei 'Der Dritte'.

 WICHTIG zu verstehen:
 ✅ Das kann Mediation tun:
    - Dir helfen, den anderen zu verstehen
    - Deine Bedürfnisse sichtbar machen
    - Konkrete Vereinbarungen schaffen
    - Raum für Heilung STARTEN

 ❌ Das KANN Mediation nicht allein tun:
    - Tiefe psychologische Wunden heilen (das braucht Therapie)
    - Gewalt stoppen (das braucht Strukturen + Schutz)
    - Affären klären (das braucht Paartherapie)
    - Sexuelle Probleme lösen (das braucht Sexualterapie)

 📍 DIESER PROZESS:
    - Private Räume: Du sprichst, ich (KI) lausche und spiegle. 2–3 Runden.
    - Wenn nötig: Safety-Check. Falls zu schwer → Verweisung zu Profis.
    - Gemeinsamer Raum (wenn sicher genug): Ihr sprecht, ich halte Struktur.
    - Abmachung: Was ändert sich konkret?
    - Dann: Ihr zwei müsst die Abmachung leben.

 💡 ERFOLGSPREDIKTOREN:
    - Beide wollen verstehen (nicht nur 'gewinnen')
    - Ihr sprecht ehrlich (nicht 'strategisch')
    - Ihr seid bereit, zu ändern

    Wenn nur einer will? Mediation wird schwer.
    Wenn ihr tiefe Wunden habt? Das braucht Hilfe außerhalb der App.

 Bereit? Beginnen wir."

NACH JEDE STAGE:
Clear Messaging: "Das war Stage X. Nächstes ist Stage Y.
                  Wenn es zu intensiv wird → Pause. Das ist okay."
```

---

### 4.4.2 Navigation durch den Prozess: "Wo bin ich? Wohin geht's?"

**Problem:** Private Room → Gemeinsamer Raum ist ein großer Sprung. Nutzer wissen nicht, was passiert.

**Empfehlung:**

```
UX – PROGRESS INDICATOR & WEGWEISER

PRIVATE ROOM:
"Du bist hier: RAUM GEBEN
 (Ich lauche zu, spiegle, keine Urteile)

 NACH dieser Runde: Ich frage dich, ob es sich realer anfühlt.
 JA → Nächste Runde (oder bereit für Gemeinsamen Raum)
 NEIN → Noch eine Runde, mehr Raum"

GEMEINSAMER RAUM – ERÖFFNUNG:
"Der andere Person ist auch im Raum (oder Raum für sie wird geschaffen).

 JETZT: Ihr spricht beide.
 MEINE ROLLE: Ich halte die Struktur, ich behalte euch beide im Blick.

 WENN es zu intensiv wird: Wir machen Pause.
 WENN es zu kompliziert wird: Wir speichern für nächste Session.

 Seid ihr ready?"

GEMEINSAMER RAUM – WÄHREND DIALOGRUNDEN:
Sichtbar machen:
"Runde 1 von 4 (typisch)"
"Ihr habt gerade verstanden, dass..."
"Jetzt kommt der schwere Teil..."

ABSCHLUSS:
"Das war ein großer Schritt.
 Hier ist, was wir vereinbart haben: [konkrete Abmachung]

 NÄCHSTE 2 WOCHEN: Ihr testet das.
 DANN: Ihr meldet mir, wie es läuft.

 Wenn es nicht läuft? Das ist normal. Dann braucht's Anpassung, nicht Versagen."
```

---

### 4.4.3 "Cooldown"-Feature: Ja, sehr sinnvoll

**Problem:** Nach intensiven Gesprächen sollte es Raum geben, sich zu sammeln.

**Beobachtung:** B5 (Laura/Tom), P4 (Michael/Sarah), P5 (Julia/Thomas) — alle hätten von "Pause vor Abmachung" profitiert.

**Empfehlung:**

```
FEATURE: "COOLDOWN ZWISCHEN RUNDEN"

NACH Gemeinsamer Raum Runde N:
"Das war eine intensive Runde. Guter Arbeit.

 Ich schlage vor: Pause vor der nächsten Runde.
 24–48 Stunden. Zeit, zu atmen.

 WÄHREND Cooldown (optional):
 - Schreib dir auf, was du gemerkt hast
 - Sag dem anderen: 'Das war schwer, aber wichtig'
 - Mach was Nettes für dich

 WENN Intensität zu groß war:
 Sag mir Bescheid. Wir können Tempo verlangsamen.

 NICHT bereit für nächste Runde? Sag's."

WIRKUNG:
- Physiologische Beruhigung (nicht Runde auf Runde)
- Zeit für Integration ("wie sitzt das in mir?")
- Schutz vor Retraumatisierung
- Realism ("das braucht Zeit")

DEFAULT: 24–48 Stunden Pause nach Shared Room Runde
OPTION: Schneller, wenn beide es wollen
```

---

## Zusammenfassung der Architektur & UX

### Drei zentrale Hebel:

1. **Private Room:** Adaptive Runden (nicht fix 2) + Safety-Gate nach Runde 2
2. **Shared Room:** Konflikttyp-abhängige Strategien + Macht-Mapping + Pause-Mechanismen
3. **Governance:** Klare Safety-Boundaries (wann → Therapeut), Eskalations-Erkenner, Referral-System

### Drei zentrale UX-Shifts:

1. **Onboarding:** "Das ist nicht Auto-Heilung, das ist Prozess mit Grenzen"
2. **Navigation:** Sichtbar, wo du bist + was kommt
3. **Pacing:** Cooldown zwischen Runden, nicht Druck für schnelle Lösung

---

## Abschluss: Priorisiertè Umsetzung

### Phase 1 (Critical – Nächste 2 Wochen):

- [ ] **Verbesserung 1:** Safety-Gate in Private Room (Early-Detection von Grenzen)
- [ ] **Verbesserung 4:** Pause-Protokoll in Shared Room (De-Eskalation)
- [ ] **Architektur 4.3.2:** Eskalations-Erkenner (Sentiment-Tracking)

### Phase 2 (High – 4 Wochen):

- [ ] **Verbesserung 2:** Bedürfnis-Bennenung vs. Ich-Satz (klarer strukturiert)
- [ ] **Verbesserung 3:** Macht-Mapping im Shared Room
- [ ] **UX 4.4.1:** Onboarding mit Erwartungsmanagement

### Phase 3 (Medium – 8 Wochen):

- [ ] **Verbesserung 5:** Dual-Problem-Mapping für Werte-Konflikte
- [ ] **Architektur 4.3.3:** Konflikttyp-abhängige Strategien
- [ ] **UX 4.4.3:** Cooldown-Feature
- [ ] **UX 4.4.2:** Progress-Indicator & Wegweiser

---

**Datum der Analyse:** 17. März 2026
**Coach:** Erfahrener Mediations-Coach & Prompt-Engineer
**Basis:** 10 Vollsimulationen (5 beruflich, 5 privat, einfach bis kritisch)

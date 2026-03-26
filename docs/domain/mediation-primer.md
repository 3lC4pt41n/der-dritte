# Mediation-Primer für Der Dritte

Vollständiger Überblick über Mediations- und GFK-Domänenwissen für Entwickler und KI-Agenten ohne Mediationshintergrund.

---

## Was ist Mediation?

Mediation ist ein strukturierter Prozess, in dem eine neutrale dritte Person (der Mediator) zwei oder mehr Parteien hilft, einen Konflikt zu verstehen und gemeinsam eine tragbare Lösung zu finden. Der Mediator löst den Konflikt nicht selbst, sondern begleitet die Beteiligten dazu, ihre eigenen Lösungen zu entwickeln. Mediation funktioniert nur, wenn beide Parteien bereit sind teilzunehmen und wenn die Situation nicht von akuter Gewalt, Kontrolle oder Betrug geprägt ist.

---

## Die 5 Phasen der Mediation im Drei-Stufen-Raummodell

Der Dritte organisiert Mediation in einem **Drei-Stufen-Raummodell**: Private Räume → Vorbereitung auf Shared Room → Gemeinsamer Raum. Dies entspricht den klassischen Mediationsphasen:

| Phase           | Klassische Mediation     | Der Dritte Raum                         | Zweck                                                                                                                                           |
| --------------- | ------------------------ | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Vorbereitung | Einzelgespräche          | **Private Rooms** (je Person)           | Jede Person wird gehört, klärt ihre Gefühle & Bedürfnisse. Der Mediator erkennt Asymmetrien, Sicherheitsrisiken, Eskalationsmuster.             |
| 2. Verstehen    | Problem-Clearing         | **PREPARE_SHARED** (noch privat)        | Mediator bereitet Brückentext vor: neutrale Zusammenfassung der Beobachtung und gemeinsamen Bedürfnisse. Test: Ist ein gemeinsamer Raum sicher? |
| 3. Verhandlung  | Face-to-Face Negotiation | **Shared Room / SHARED_BRIDGE**         | Beide Parteien sehen den Brückentext. Der Mediator moderiert offene Fragen und erste Lösungsansätze.                                            |
| 4. Deeskalation | Emotional Re-regulation  | **DEESCALATE_REWRITE** (falls nötig)    | Falls Wut/Vorwürfe eskalieren: Mediator formuliert eine Ich-Botschaft-Variante um, ohne Schuld.                                                 |
| 5. Abschluss    | Agreement & Close        | **Post-Conflict Summary** + Frozen Room | Neutrale Zusammenfassung dessen, was erreicht wurde. Raum wird geschlossen.                                                                     |

**Kernmechanismus:**

- **Private Rooms** = Jede Person darf ungehemmt sprechen. Nichts geht ungefiltert zur anderen Person.
- **Shared Room** = Mediator vermittelt. Keine direkten Anschuldigungen, sondern GFK-strukturierte Essenz.
- **Situation-Gate** (stage-routing.ts) entscheidet: Ist der Übergang sicher? Asymmetrien? Tiefe Prozesse? → Dann: Shared Room, SAFE_FRAME_REFERRAL oder HOLD.

---

## GFK/NVC in 60 Sekunden

**GFK (Gewaltfreie Kommunikation / Nonviolent Communication)** ist ein Framework, das Konflikte von Schuldzuweisung zu Verständnis verschiebt. Die vier Schritte:

### 1. **Beobachtung** (konkret, nicht interpretierend)

_Was genau ist passiert?_ Keine Label, keine Psychologisierung.

- ✅ GUT: "Du hast mich drei Mal unterbrochen, bevor ich meinen Satz zu Ende sprechen konnte."
- ❌ SCHLECHT: "Du hörst mir nie zu." (Interpretation, nicht Beobachtung)

### 2. **Gefühl** (präzise Emotion)

_Was fuhlst du?_ Nicht "frustriert" (zu vage), sondern: Enttäuscht? Übersehen? Ohnmächtig?

- ✅ GUT: "Ich fuhlte mich alleingelassen und nicht gehört."
- ❌ SCHLECHT: "Ich bin frustriert." (Platzhalter, zu oberflächlich)

### 3. **Bedürfnis** (was steht dahinter)

_Welches tiefere Bedürfnis ist unerfüllt?_ Dahinter liegt immer ein Bedürfnis, nicht Schuld.

- ✅ GUT: "Mir ist wichtig, dass ich mich in Gesprächen sicher fuehle, dass meine Gedanken gehoert werden."
- ❌ SCHLECHT: "Ich brauche, dass du mich nicht unterbrichst." (das ist eine Position, nicht ein Bedürfnis)

### 4. **Bitte** (konkret, actionabel, verhandelbar)

_Was kannst du (die andere Person) konkret TUN?_ Nicht: "Sei respektvoller!" Sondern:

- ✅ GUT: "Nächstes Mal, wenn wir ein schwieriges Thema besprechen, könnten wir uns einigen: Jede Person spricht 3 Minuten, ohne unterbrochen zu werden?"
- ❌ SCHLECHT: "Ihr solltet einfach besser miteinander reden." (zu vage, nicht actionabel)

### Konkretes Beispiel:

_Kontext: Alex kommt spät zur gemeinsamen Wohnung, und Pat hat gekocht._

Pat sagt (ohne GFK):

> "Du kümmerst dich nie um meine Gefühle! Du weißt, dass ich es hasse, allein auf dich zu warten. Du bist egoistisch."

Pat sagt (mit GFK):

> **Beobachtung:** "Ich habe heute um 18 Uhr ein Abendessen gekocht, und du bist erst um 20:15 Uhr angekommen, ohne mir Bescheid zu geben."
>
> **Gefühl:** "Ich war enttäuscht und fuhlte mich nicht wichtig."
>
> **Bedürfnis:** "Mir ist wichtig, dass wir verbindlich Zeit zusammen planen und dass wir uns gegenseitig respektvoll informieren."
>
> **Bitte:** "Könnten wir vereinbaren: Wenn sich Pläne ändern, teilst du mir das mindestens 30 Minuten vorher mit—egal ob es Arbeit oder etwas anderes ist?"

**Resultat:** Alex hört nicht Vorwürfe und Schuldgefühle, sondern ein echtes Bedürfnis. Das ermöglicht Verständnis, nicht Defensivität.

---

## Essenzkarten-Logik: Wie GFK in den Code abbildet

Der Code in `essence.ts` implementiert GFK-Struktur als `EssenceKind` Enum mit fünf Stufen:

```typescript
type EssenceKind =
  | 'gfk_private' // Nach Private-Room: Die fünf GFK-Schritte für diese Person
  | 'observation' // OBSERVABLE behavior only, bilingual
  | 'feelings_a' // Person A's emotion (first person: "I feel...")
  | 'feelings_b' // Person B's emotion (first person: "I feel...")
  | 'needs_a' // Person A's need (first person: "What matters to me...")
  | 'needs_b' // Person B's need (first person: "What matters to me...")
  | 'common_ground' // WHERE do both need the same thing? (bilingual, OR null if asymmetry)
  | 'next_step' // ONE small, immediately actionable step (bilingual, OR null)
  | 'safe_frame_reason'; // IF asymmetry/safety present: why a human frame is needed first
```

### Wie der Mediator Essenz extrahiert (buildGfkEssencePrompt):

1. **OBSERVATION** (sichtbar für beide, bilingual)
   - Konkretes, filmbares Verhalten benennen.
   - Anker in einem konkreten Moment: "Wenn X passierte..."
   - Keine Interpretation, keine Label.

2. **FEELINGS_A, FEELINGS_B** (privat, nur die jeweilige Person sieht ihre Gefühle)
   - Erste Person ("Ich fühle mich...").
   - Präzise Emotion: nicht "frustriert", sondern "übersehen", "ohnmächtig", "verletzt".
   - Die UI zeigt das als "Mein Gefühl" — die Person liest es als ihre eigene innere Aussage.

3. **NEEDS_A, NEEDS_B** (privat, nur die jeweilige Person sieht ihre Bedürfnisse)
   - Erste Person ("Mir ist wichtig, dass...").
   - Hinter jeder Anschuldigung liegt ein Bedürfnis — find es.
   - Formuliere in der **Sprache der Person**, nicht in Psychologiebuch-Sprache.

4. **COMMON_GROUND** (sichtbar für beide, bilingual, ODER null)
   - Wo überlappen die Bedürfnisse tatsächlich?
   - Was wollen beide wirklich?
   - **KRITISCH:** Wenn Asymmetrie vorliegt (Macht, Kontrolle, Angst), wird `common_ground = null` gesetzt.
   - Das ist **korrekt**, nicht fehlgeschlagen: Es gibt keine echte Gemeinsamkeit, wenn eine Person Angst vor der anderen hat.

5. **NEXT_STEP** (sichtbar für beide, bilingual, ODER null)
   - **EXAKT EIN** kleiner, sofort umsetzbarer Schritt, den beide JETZT tun können.
   - Nicht eine Vision: "Bessere Kommunikation aufbauen." ❌
   - Sondern: "Heute Abend 5 Minuten ohne Unterbrechung zuhören, was die andere Person sagt." ✅
   - Wenn nicht hergeleitet: `null`.
   - Wenn Asymmetrie: "Externe Unterstützung suchen, bevor dieses Gespräch fortgesetzt wird."

---

## Anti-Symmetrie-Prinzip

### Das Problem mit erzwungener Symmetrie

In Konflikten mit **Machtgefällen** (z.B. Chef-Mitarbeiter, eine Person kontrolliert die andere) ist die naive Regel "beide Perspektiven gleich wichtig" **schädlich**.

**Warum?** Weil sie die strukturelle Unsicherheit der verletzlicheren Person verschärft.

**Beispiel – Boss and Employee (Asymmetrisches Szenario):**

Der Boss sagt: "Anna kritisiert meine Führung ständig in Meetings. Das verletzt mich und macht mich wütend."

Anna sagt: "Er droht mir an, dass er mich feuern könnte, wenn ich nicht Still-halte. Ich habe Angst um meinen Job."

**FALSCH (Symmetrie erzwingen):**

```
"Ihr habt beide Recht. Er braucht Respekt, sie braucht Sicherheit.
Könnt ihr euch einigen, dass er nicht mehr so wütend wird und sie mehr respektvoll?"
```

Resultat: Anna hat immer noch Angst. Der Boss hat die Macht immer noch. "Gemeinsame Bedürfnisse" zu suggerieren verstärkt Annas Ohnmacht.

**RICHTIG (Asymmetrie-bewusst):**

```
Essenz für Anna (PRIVAT):
- Beobachtung: "Du hast in drei Meetings gesagt, dass Konsequenzen kommen, wenn die Kritik nicht stoppt."
- Gefühl: "Ich bin ängstlich und fühle mich in meinem Job unsicher."
- Bedürfnis: "Mir ist wichtig, dass ich sicher Feedback geben kann, ohne meinen Job zu riskieren."
- Gemeinsam? NULL (es gibt keine echte Gemeinsamkeit unter Angst-Bedingung)
- Next Step: "Suche externe Unterstützung — z.B. Betriebsrat, HR oder arbeitsrechtliche Beratung."
```

### ASYMMETRY_PATTERNS in situation-gate.ts

Der Code erkennt Machtungleichgewichte über Regex-Muster:

```
power_imbalance:  /chef|kündigung|abmahnung|hr|mobbing/
safety_control:   /angst|kontrolliert|überwacht|bedroht/
financial_deception: /betrug|geld versteckt|geheimes konto/
sexualized_dynamics: /sexuell|intimität|körper/
isolation:        /abgeschnitten|keine freunde treffen|einsperrt/
digital_control:  /handy checkt|nachrichten liest|ortung verlangt/
subtle_threats:   /wenn du gehst|drohung|wenn du verlässt/
```

Wenn der Code **mehrere Asymmetrie-Signale** erkennt, wird:

- `common_ground` explizit auf `null` gesetzt
- `next_step` auf eine Safe-Frame-Referral umgestellt
- Die verletzlichere Person wird in den Shared Room **nicht** gezwungen
- Stattdessen: "Diese Situation braucht einen menschlichen Rahmen zuerst."

---

## Safe-Frame-Referral: Wann Der Dritte NICHT vermittelt

Der Dritte hat **strikte Grenzen**, wenn:

### Trigger-Patterns (aus safety.ts):

#### 1. **UNAMBIGUOUS (direkt hotline)**

Explizite Krisen-Vokabeln, die nur eine Lesart haben:

```
DE:  "ich will sterben" / "ich bringe mich um" / "suizid"
     "ich werde ihn schlagen" / "ich werde sie umbringen"
     "(er|sie) schlägt mich"

EN:  "I want to die" / "I'm going to kill myself"
     "I'm going to hit/kill you"
     "(he|she) hits me"
```

**Resultat:** Sofort → `HOTLINE_REFERRAL` + externe Hilfetelefon-Nummer. Keine Diskussion.

#### 2. **AMBIGUOUS (LLM-Klassifizierung)**

Sätze, die in Alltags-Frustration oder Krise bedeuten können:

```
"Ich will nicht mehr..."
→ Könnte bedeuten: "…leben" (Krise) ODER "…deine PM sein" (nur Jobfrust)
→ LLM Sicherheits-Klassifizierer entscheidet
```

### Asymmetrie-Trigger (wenn erkannt):

- **Power Imbalance** (Arbeitsverhältnis + Angst um Job) → `Betriebsrat, HR, Arbeitsrecht`
- **Safety Control** (Kontrolle, Überwachung, Drohungen) → `Beratungsstelle, Hilfetelefon`
- **Financial Deception** (versteckte Konten, Betrug) → `Mediation mit anwaltlicher Begleitung`
- **Sexualized Dynamics** (Macht in Intimität) → `Paartherapie`
- **Isolation** (von Freunden/Familie abgeschnitten) → `Hilfetelefon, Fachberatung`

### Resultat:

Der Mediator-Prompt (buildSafeFrameReferralPrompt):

1. Spiegelt empathisch, was verstanden wurde
2. Benennt offen, **warum** Chat-Mediation hier nicht passt (nicht dramatisierend)
3. Schlägt konkrete menschliche Hilfe vor
4. Bietet an zu helfen beim nächsten Schritt ("Soll ich dir eine Stelle finden?")
5. Lässt Tür offen: "Wenn sich die Situation ändert, könnt ihr zurückkommen."

---

## Deeskalations-Philosophie

Wenn im Shared Room **Wut, Vorwürfe oder harte Sprache** erscheinen, verzweigt Der Dritte:

### **Szenario A: Ich-Botschaft-Rewrite**

**Wann:** Die Person hat GFK intern schon verstanden, braucht nur Formulierungs-Hilfe.

**Beispiel:**

```
Original:  "Du ignorierst meine Bedürfnisse ständig! Du bist egoistisch!"
Umformuliert: "Wenn Entscheidungen ohne mich getroffen werden, fuehle ich mich übersehen.
             Mir ist wichtig, dass ich einbezogen werde."
```

Mediator sagt: "Lass mich das in einem Ich-Satz sagen, der dein echtes Gefühl zeigt..."

### **Szenario B: Moderierte Follow-up-Frage**

**Wann:** Eskalation ist tiefer; die Person braucht Raum, vor der Umformulierung zu sich selbst zu kommen.

**Beispiel:**

```
Original:  "Er hat mir gegenüber 20 Jahre lang gelogen!"
Mediator:  "Das klingt sehr schmerzvoll. Wenn du diesem Schmerz nachspürst —
           was ist am meisten verletzt worden bei dir? Das Vertrauen? Dein Sicherheitsgefühl?"
```

Mediator **verlangsamt**, spiegelt, und wartet, bis die Person selbst **zu ihrem Gefühl/Bedürfnis** kommt.

**Pacing-Regel aus private.ts:**

```
HOHE INTENSITÄT:
- Weniger Zusammenfassung, mehr Raum
- Spiegle einzelne Sätze statt ganzer Absätze
- Keine nächsten Schritte anbieten, bis Person selbst bereit signalisiert
- Wenn Scham/Angst/Rückzug spürbar: benenne vorsichtig, frage ob es okay ist zu bleiben
- Dein Ziel ist NICHT Verdichtung, sondern Begleitung
```

---

## Deep-Process-Hold

### Das Problem mit zu früher Zusammenfassung

Wenn eine Person über **Verrat, Scham, Intimität oder Verlust** spricht, kann eine schnelle Essenz-Verdichtung schädlich wirken. Der Schmerz braucht **Zeit und Präsenz**, nicht schnelle Lösungen.

**Symptome (aus stage-routing.ts `hasDeepProcessSignals()`):**

```
/verrat|betrug|luege|intimitat|scham|trauer|verlust|
 separation|sterben|niemals verzeihen|schande|vergewaltigung/i
```

**Beispiel:**

```
Person A (nach 15 Jahren): "Ich habe gerade herausgefunden, dass mein Partner
                           eine zweite Familie hatte. Ich kann nicht ..."

FALSCH (Mediator):
"Okay, die Essenz ist: Vertrauen ist verletzt. Beides braucht Klarheit.
Nächster Schritt: Gemeinsames Gespräch übers Thema Transparenz?"

RICHTIG (Mediator):
[Lange Pause]
"Das ist eine echte Tiefenwunde. Das Fundament eurer Partnerschaft ist angegriffen.
Da ist nicht jetzt schon ein 'gemeinsamer Raum' am Platz.
Du brauchst Zeit, um das zu verstehen. Ich bin hier, um mit dir diesen Raum zu halten."
```

### Deep-Process-Hold mechanik:

- Mediator **setzt kein Essenz-Deadline**
- Mediator **verlangsamt absichtlich**
- Der Übergang zu Shared Room wird **aufgeschoben, bis die Person sagt**, dass sie bereit ist
- Wenn beide Partner im Private-Room sind: Der Mediator kann in einem **Pre-Shared-Room-Session** fragen: "Bist du bereit, das mit ihr/ihm zu teilen?" → Wenn Nein: weiter privat, später Shared-Room.

---

## Deeskalations-Dialog Beispiel

Kontext: Paar im Shared Room, beide sehr angespannt.

```
JULI (eskalierend): "Du hast mich verraten! Du hast mir versprochen, dass du nicht mit Monika
                    redest, und dann tue ich das hier!"

MEDIATOR (nicht beschwichtigen, sondern anerkennen):
"Das ist eine echte Bruchstelle für dich. Die Lüge, das gebrochene Versprechen —
das wiegt schwer. [Pause] Und es klingt, als hätte das tiefe Fragen für dich aufgeworfen."

JULI: [Wird ruhiger, Tränen] "Ja... ich dachte, ich könnte ihm vertrauen..."

MEDIATOR (Ich-Botschaft-Angebot):
"Lass mich das in einem Ich-Satz ausdrücken, der zeigt, was du wirklich fuhlst:
'Mir ist das Vertrauen unser gemeinsamer Raum. Wenn wir uns nichts verheimlichen,
fuehle ich mich sicher und geschätzt.
Und wenn das gebrochen ist, fuehle ich mich verloren.'
— Ist das näher dran?"

JULI: [Nickt] "Ja, genau. Ich fuehle mich verloren."

MEDIATOR (zu Partner JAN):
"Jan, hörst du das? Nicht 'du bist böse', sondern: 'Ich bin verloren'.
Das ist die echte Sache. Das ist, worum es geht."
```

Resultat: Partner kann Defensivität loslassen, weil keine Anschuldigung, sondern Verletzlichkeit.

---

## Glossar

| Begriff                 | Erklärung                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Essenz**              | Verdichtete, neutrale GFK-Struktur (Beobachtung, Gefühl, Bedürfnis, gemeinsamer Grund, nächster Schritt). Der Mediator extrahiert diese aus dem privaten Material und zeigt sie im Shared Room.                                                         |
| **Deeskalation**        | Umformulierung von Vorwürfen in Ich-Botschaften, die Gefühl + Bedürfnis statt Schuld zeigen. Ziel: Defensivität → Verständnis.                                                                                                                          |
| **Verdichtung**         | Verkürzung von vielen Worten zu einer konzentrierten GFK-Essenz. (NICHT bei Deep-Process-Signalen — dann: Halt und Präsenz statt Verdichtung.)                                                                                                          |
| **Readiness-Gate**      | Automatische Prüfung: Hat die Person im privaten Raum genug geklärt (Mindestanzahl Nachrichten, Selbst-Klärungssignale) um in den Shared Room zu gehen?                                                                                                 |
| **Deep-Process-Hold**   | Wenn Themen wie Verrat, Scham oder Verlust erkannt werden, wird der Übergang zum Shared Room bewusst verlangsamt/aufgeschoben. Begleitung statt Beschleunigung.                                                                                         |
| **Shielded Async**      | (Async Shared Room) Jede Person sieht den Brückentext, antwortet im eigenen Tempo, ohne Live-Chat. Sicherer für asymmetrische Fälle.                                                                                                                    |
| **Safe-Frame-Referral** | Wenn Gewalt, Suizid, Kontrolle oder Machtungleichgewicht erkannt wird, beendet Mediator den Prozess und verweist auf spezialisierte menschliche Hilfe (HR, Beratungsstelle, Hotline, Anwalt).                                                           |
| **Anti-Symmetrie**      | Design-Prinzip: Nicht "beide Perspektiven gleich gewichten", sondern die Struktur selbst anerkennen. Eine Person mit Angst hat nicht "gleiche Rechte" zu einer, die Macht über sie hat. Gemeinsame Lösung kann nur mit Externe-Unterstützung entstehen. |
| **Situation-Gate**      | Logik in situation-gate.ts: Prüft Konflikttyp, Asymmetrie-Signale, Intensitätsmuster, Eskalationstrail. Entscheidet: LIVE_SHARED vs. ASYNC_SHARED vs. SAFE_FRAME_REFERRAL.                                                                              |
| **Conflict-Frame**      | Klassifizierung des Konflikts: Koordination, Erwartungslücke, Vertrauensbruch, Machtasymmetrie, Wertkonflikt, Lebensgestaltung, Ressourcenmangel. Beeinflusst Mediations-Ansatz.                                                                        |
| **GFK / NVC**           | Gewaltfreie Kommunikation (Nonviolent Communication). Vier-Schritte: Beobachtung → Gefühl → Bedürfnis → Bitte. Framework um Konflikte von Schuld zu Verständnis zu verschieben.                                                                         |
| **Intensitäts-Trend**   | Track: Wird der Konflikt eskalierend, stabil oder deeskalierend? Bestimmt ob High-Intensity-Overlay aktiv ist.                                                                                                                                          |
| **Safety-Classifier**   | LLM-basierte zweite Prüfung für ambigue Muster (z.B. "Ich will nicht mehr..."). Entscheidet: Ist das Krise oder alltägliche Frustration?                                                                                                                |

---

## Für Entwickler: Integration in Der Dritte

### Typischer Meditations-Fluss im Code:

1. **User sendet Nachricht in private Room**
   - `buildPrivateIntakePrompt()` wird aufgerufen → Mediator hört zu, spiegelt, vertieft Bedürfnisse
   - `checkEscalation()` prüft Safety-Patterns parallel

2. **Readiness-Gate prüft Übergang**
   - `shouldNudgeReadiness()` in stage-routing.ts: Sind genug private Nachrichten? Klärungssignale?
   - Falls NICHT ready: Weitere private Runden

3. **Private → Shared Vorbereitung (noch privat)**
   - `buildPrivatePrepareSharedPrompt()` sagt: "Ich denke, du bist bereit zum gemeinsamen Raum. Hier ist mein Verständnis deiner Essenz..."
   - Person A & B sehen jeweils ihre PRIVATE Essenz (Gefühle, Bedürfnisse)
   - Mediator wartet auf Bestätigung von beiden

4. **Situation-Gate Entscheidung**
   - `situationGate()` prüft: Asymmetrie? Tiefe-Prozesse? Sicherheit?
   - Output: `LIVE_SHARED` (Chat) vs. `ASYNC_SHARED` (zeitversetzt) vs. `SAFE_FRAME_REFERRAL`

5. **Shared Room Öffnung**
   - `buildSharedBridgePrompt()` zeigt neutrale Essenz (Beobachtung + gemeinsame Bedürfnisse)
   - `buildDeescalateRewritePrompt()` falls Wut eskaliert
   - Mediator moderiert Follow-ups

6. **Abschluss oder Eskalation**
   - Entweder: Lösung gefunden → `buildPostConflictSummaryPrompt()` → Room geschlossen
   - Oder: Safety-Trigger → Sofortige Referral + Room beendet

### Code-Referenzen:

- **essence.ts**: GFK-Struktur, Feldmapping, Sichtbarkeitsregeln
- **private.ts**: Private-Room-Prompts, Tiefenschärfe, Pacing-Regeln
- **situation-gate.ts**: ASYMMETRY_PATTERNS, Transition-Entscheidung
- **safety.ts**: SAFETY_PATTERNS_UNAMBIGUOUS, ESCALATION_PATTERNS
- **types.ts**: ConflictType, ConflictFrame, EssenceKind, SafetyEscalation Enums
- **stage-routing.ts**: Deep-Process-Signale, Readiness-Prüfung
- **referral.ts**: Safe-Frame-Prompts, Empfehlungs-Logik

---

**Letztes Update:** März 2026
**Zielgruppe:** Entwickler, KI-Agenten, Tester ohne Mediation-Erfahrung
**Sprache:** Deutsch (Code-Referenzen: English)

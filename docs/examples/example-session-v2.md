# Beispiel-Session v2: Lisa und Marc (Prompt-basiert)

> Diese Session simuliert die tatsaechlichen LLM-Antworten auf Basis der System-Prompts
> aus `supabase/functions/mediate/index.ts`. Wortlimits, Antwortstruktur und
> Modus-Auswahl entsprechen der Edge-Function-Logik.

## Kontext

Lisa (32) und Marc (34) sind seit sechs Jahren zusammen. Seit Wochen streiten sie ueber dasselbe Thema: Marc arbeitet viel, Lisa fuehlt sich allein gelassen. Die Gespraeche enden immer gleich — Vorwurf, Verteidigung, Stille.

Lisa installiert "Der Dritte", erstellt einen Raum, schickt Marc den Einladungscode. Marc tritt bei. Beide starten in ihren privaten Raeumen.

---

## Phase A: Lisas privater Raum

**Modus:** `PRIVATE_CLARIFY` (scope=private, keine Eskalation erkannt)
**System-Prompt:** PRIVATE_CLARIFY_PROMPT (max 150 Woerter)
**Aufgabe:** 1) Spiegeln, 2) Beduerfnisse anbieten, 3) Max 2 Ich-Saetze, 4) Eine Frage

### Nachricht 1

**Lisa:**

> Ich bin so muede von diesem Streit. Jedes Mal wenn ich sage dass mir Zeit fehlt dreht er es so als waere ich undankbar. Er arbeitet ja SO viel und ich soll froh sein. Aber ich bin nicht froh. Ich bin einsam.

**Der Dritte** (PRIVATE_CLARIFY, ~95 Woerter):

> Was ich bei dir hoere: Du sprichst etwas an, das dir wichtig ist, und es kommt so zurueck, dass du dich dafuer schlecht fuehlen sollst.
>
> Ein moegliches Beduerfnis: Dein Vermissen als das stehen lassen koennen, was es ist — ohne dass es zur Anklage wird.
>
> Moegliche Ich-Saetze:
> "Ich vermisse gemeinsame Zeit. Das ist keine Kritik an deiner Arbeit."
> "Wenn ich hoere, ich soll dankbar sein, fuehle ich mich nicht ernst genommen."
>
> Was genau passiert in dem Moment, wenn er sagt, du seist undankbar?

### Nachricht 2

**Lisa:**

> Na er sagt dann sowas wie "Was soll ich denn machen, soll ich kuendigen?" Und dann fuehle ich mich schlecht weil ich natuerlich nicht will dass er kuendigt. Ich will nur dass er SIEHT dass ich da bin.

**Der Dritte** (PRIVATE_CLARIFY, ~85 Woerter):

> Was ich bei dir hoere: Seine Antwort macht dein Anliegen klein, weil sie es ins Extreme zieht. Du bleibst dann mit deinem eigentlichen Gefuehl allein.
>
> Ein moegliches Beduerfnis: Gehoert werden, ohne dass sofort eine Loesung kommen muss.
>
> Moegliche Ich-Saetze:
> "Ich will keine Loesung. Ich will, dass du weisst, dass mir etwas fehlt."
> "Wenn du fragst ob du kuendigen sollst, fuehle ich mich nicht gehoert."
>
> Was wuerdest du dir stattdessen als Reaktion wuenschen?

### Nachricht 3

**Lisa:**

> Vielleicht einfach mal "ja, ich versteh dass dir das fehlt." Ohne Aber. Ohne Verteidigung. Einfach nur das.

**Der Dritte** (PRIVATE_CLARIFY, ~65 Woerter):

> Was ich bei dir hoere: Du brauchst keinen anderen Marc. Du brauchst einen Moment, in dem er zuhoert, ohne sich zu verteidigen.
>
> Ein moegliches Beduerfnis: Anerkennung deiner Gefuehle — nicht mehr, nicht weniger.
>
> Moeglicher Ich-Satz:
> "Ich brauche manchmal nur ein 'ich verstehe dich'. Ohne Loesung."
>
> Halte das fest. Das ist klar.

### Essenz-Extraktion (nach 4+ Nachrichten, automatisch im Hintergrund)

```
LLM-Input: ESSENCE_EXTRACTION_PROMPT + alle User-Nachrichten aus dem Thread
LLM-Temperature: 0.2 | max_tokens: 300
```

**LLM-Output (JSON):**

```json
{
  "needs": "Gehoert werden ohne Verteidigung, Vermissen ausdruecken duerfen ohne als undankbar zu gelten",
  "summary": "Lisa fuehlt sich einsam und wuenscht sich, dass ihr Beduerfnis nach Naehe wahrgenommen wird, ohne dass es als Vorwurf interpretiert wird.",
  "hot_topics": "Kommunikationssackgasse beim Thema Arbeit und gemeinsame Zeit"
}
```

Gespeichert als drei `essences`-Eintraege (kind: `needs`, `summary`, `hot_topics`, user_id: Lisa, version: 1).

---

## Phase A: Marcs privater Raum

**Modus:** `PRIVATE_CLARIFY` (scope=private)
**Eskalations-Check:** "Lisa beschwert sich staendig" — kein Match in ESCALATION_PATTERNS (die pruefen auf direkte Angriffe wie "du bist immer/nie", "ich hasse dich" etc.)

### Nachricht 1

**Marc:**

> Lisa beschwert sich staendig dass ich zu viel arbeite. Aber was soll ich machen? Die Rechnungen zahlen sich nicht von selbst. Und wenn ich dann mal da bin sitzt sie da und schmollt und dann bin ich auch der Boese.

**Der Dritte** (PRIVATE_CLARIFY, ~100 Woerter):

> Was ich bei dir hoere: Egal was du tust, es fuehlt sich an wie eine Lose-Lose-Situation. Arbeiten ist falsch, da sein reicht auch nicht.
>
> Ein moegliches Beduerfnis: Anerkennung dafuer, was du fuer euch beide tust. Und Klarheit darueber, was sie eigentlich von dir braucht.
>
> Moegliche Ich-Saetze:
> "Ich arbeite nicht gegen dich. Ich wuensche mir, dass du das siehst."
> "Wenn du schweigst, weiss ich nicht, was du brauchst, und das macht mich unsicher."
>
> Was genau passiert, wenn sie schweigt? Was machst du dann?

### Nachricht 2

**Marc:**

> Ich frag was los ist. Sie sagt "nichts". Und ich weiss dass das nicht stimmt. Aber ich kann ja nicht hellsehen. Und irgendwann platzt es dann und dann ist der Abend gelaufen.

**Der Dritte** (PRIVATE_CLARIFY, ~80 Woerter):

> Was ich bei dir hoere: Ihr Schweigen ist fuer dich schwerer auszuhalten als ein offener Streit — weil du nicht weisst, worauf du wartest.
>
> Ein moegliches Beduerfnis: Direkte Kommunikation statt Raten.
>
> Moegliche Ich-Saetze:
> "Wenn du sagst es ist nichts, werde ich unsicher, weil ich dir nicht glaube und nicht weiss was ich tun soll."
> "Ich will verstehen was du brauchst. Aber ich brauche dafuer Worte."
>
> Was wuerdest du dir wuenschen, wenn Lisa das Thema anspricht?

### Nachricht 3

**Marc:**

> Dass sie sagt was sie will. Klar. Ohne Vorwurf. Ich bin nicht ihr Feind.

**Der Dritte** (PRIVATE_CLARIFY, ~55 Woerter):

> Was ich bei dir hoere: Du bist bereit zuzuhoeren — aber nicht bereit, dich verteidigen zu muessen fuer etwas, das du fuer euch tust.
>
> Ein moegliches Beduerfnis: Als Partner gesehen werden, nicht als Problem.
>
> Moeglicher Ich-Satz:
> "Ich will fuer dich da sein. Sag mir wie."
>
> Das ist deutlich.

### Essenz-Extraktion

```json
{
  "needs": "Anerkennung fuer seinen Einsatz, klare direkte Kommunikation statt Schweigen und Vorwuerfe",
  "summary": "Marc fuehlt sich in einer Lose-Lose-Situation und wuenscht sich, dass Lisa ihre Beduerfnisse direkt formuliert, ohne ihn dafuer anzugreifen, dass er arbeitet.",
  "hot_topics": "Schweigen als Konfliktvermeidung, fehlende Anerkennung"
}
```

Gespeichert als drei `essences`-Eintraege (user_id: Marc, version: 1).

---

## Phase B: Gemeinsamer Raum

### Kontext-Injection

Bevor der LLM-Call passiert, injiziert die Edge Function die Essenzen als Kontext-Nachrichten in den Gespraechsverlauf:

```
[ESSENZ-KONTEXT]
Essenz Person A: {"needs":"Gehoert werden ohne Verteidigung, Vermissen ausdruecken duerfen ohne als undankbar zu gelten","summary":"Lisa fuehlt sich einsam und wuenscht sich, dass ihr Beduerfnis nach Naehe wahrgenommen wird, ohne dass es als Vorwurf interpretiert wird.","hot_topics":"Kommunikationssackgasse beim Thema Arbeit und gemeinsame Zeit"}

Essenz Person B: {"needs":"Anerkennung fuer seinen Einsatz, klare direkte Kommunikation statt Schweigen und Vorwuerfe","summary":"Marc fuehlt sich in einer Lose-Lose-Situation und wuenscht sich, dass Lisa ihre Beduerfnisse direkt formuliert, ohne ihn dafuer anzugreifen, dass er arbeitet.","hot_topics":"Schweigen als Konfliktvermeidung, fehlende Anerkennung"}
```

Danach antwortet das LLM mit: `"Verstanden. Ich nutze diese Essenzen neutral, ohne sie woertlich zu zitieren."`

### Nachricht 1 — Lisa eroeffnet

**Lisa:**

> Ich wollte hier anfangen weil wir uns immer im Kreis drehen.

**Modus:** `SHARED_BRIDGE` (scope=shared, keine Eskalation)
**System-Prompt:** SHARED_BRIDGE_PROMPT (max 120 Woerter)
**Aufgabe:** 1) Gemeinsames Thema, 2) Was Person A wichtig ist, 3) Was Person B wichtig ist, 4) Ueberschneidungen, 5) 2 Gespraechseinstiege

**Der Dritte** (SHARED_BRIDGE, ~110 Woerter):

> Gut, dass ihr beide hier seid.
>
> Das gemeinsame Thema: Wie Naehe und Arbeit zusammenpassen — und wie ihr darueber redet.
>
> Einer Person ist wichtig: Vermissen ausdruecken zu koennen, ohne dass es als Vorwurf ankommt. Gehoert werden, ohne dass sofort eine Verteidigung kommt.
>
> Der anderen Person ist wichtig: Anerkennung fuer das, was sie fuer euch beide tut. Und klare Worte statt Schweigen.
>
> Was auffaellt: Beide wollen dasselbe — verstanden werden, ohne sich rechtfertigen zu muessen. Ihr steht nicht gegeneinander.
>
> Zwei moegliche Einstiege:
> "Was wuensche ich mir an einem normalen Abend?"
> "Woran wuerde ich merken, dass du mich siehst?"

### Nachricht 2 — Gespraech beginnt

**Marc:**

> Okay. Lisa, was wuenschst du dir an einem normalen Abend?

**Lisa:**

> Nicht viel. Dass du mal fragst wie mein Tag war. Dass wir zusammen essen statt dass du mit dem Laptop am Tisch sitzt. Dass du DA bist wenn du da bist.

**Marc:**

> Ich BIN da. Nur weil ich am Laptop sitze heisst das nicht dass mir egal ist was—

**Modus-Check:** "Ich BIN da. Nur weil ich am Laptop sitze heisst das nicht dass mir egal ist" — kein Match in ESCALATION_PATTERNS (kein "du bist immer/nie", kein Schimpfwort, kein "ich hasse dich"). Modus bleibt `SHARED_BRIDGE`.

**Der Dritte** (SHARED_BRIDGE, ~80 Woerter):

> Ihr redet ueber Anwesenheit, aber meint verschiedene Dinge. Fuer eine Person heisst da sein: mit der Aufmerksamkeit da sein. Fuer die andere heisst da sein: im selben Raum sein.
>
> Das ist kein Gegensatz. Es ist eine Uebersetzungsfrage.
>
> Ueberschneidung: Beiden ist der Abend wichtig.
>
> Zwei moegliche Einstiege:
> "Was waere ein kleines konkretes Zeichen fuer 'da sein'?"
> "Wie saehe ein guter Abend fuer dich aus — in drei Saetzen?"

### Nachricht 3 — Konkreter Vorschlag

**Lisa:**

> Vielleicht einfach die erste halbe Stunde nach dem Heimkommen. Kein Laptop. Einfach reden.

**Marc:**

> Das kann ich. Halbe Stunde ist machbar. Aber dann sag mir das direkt und nicht ueber Schweigen.

**Der Dritte** (SHARED_BRIDGE, ~65 Woerter):

> Da ist etwas Konkretes entstanden: eine halbe Stunde ohne Ablenkung.
>
> Einer Person ist wichtig: Diesen Moment der Naehe zu haben. Der anderen Person ist wichtig: Klar gesagt zu bekommen, was gebraucht wird.
>
> Ueberschneidung: Beide wollen Klarheit statt Raten.
>
> Moeglicher naechster Schritt:
> "Wann fangen wir damit an?"

### Nachricht 4 — Eskalation

**Lisa:**

> Du verstehst gar nichts. Du sagst "halbe Stunde machbar" als waere ich ein Termin in deinem Kalender.

**Eskalations-Check:** `du verstehst (gar |ueberhaupt )?nichts` → **MATCH** in ESCALATION_PATTERNS

**Modus:** `DEESCALATE_REWRITE` (scope=shared + Eskalation erkannt)
**System-Prompt:** DEESCALATE_REWRITE_PROMPT (max 80 Woerter)
**Aufgabe:** Kern bewahren, Vorwuerfe entfernen, max 2 Ich-Varianten, kein Urteil
**Temperature:** 0.3 (statt 0.5), max_tokens: 200 (statt 400)

**Der Dritte** (DEESCALATE_REWRITE, ~60 Woerter):

> Der Kern deiner Aussage, entschaerft:
>
> "Wenn du sagst 'halbe Stunde ist machbar', fuehlt es sich fuer mich an, als waere unsere Zeit zusammen eine Pflicht. Ich wuensche mir, dass es sich nach Wollen anfuehlt, nicht nach Muessen."
>
> "Ich moechte nicht eingeplant werden. Ich moechte, dass du dich auf mich freust."

**Code-Logik:** Die Edge Function extrahiert die Rewrites automatisch via Regex (`/"([^"]+)"/g`) und gibt sie als `suggested_rewrites` zurueck. Die SharedRoomScreen zeigt sie als antippbare Chips an.

```json
{
  "mediator_message": "Der Kern deiner Aussage, entschaerft: ...",
  "suggested_rewrites": [
    "Wenn du sagst 'halbe Stunde ist machbar', fuehlt es sich fuer mich an, als waere unsere Zeit zusammen eine Pflicht. Ich wuensche mir, dass es sich nach Wollen anfuehlt, nicht nach Muessen.",
    "Ich moechte nicht eingeplant werden. Ich moechte, dass du dich auf mich freust."
  ]
}
```

Lisa tippt auf den ersten Vorschlag. Er wird als ihre Nachricht gesendet.

### Post-Conflict Summary (automatisch nach DEESCALATE_REWRITE)

```
LLM-Input: POST_CONFLICT_SUMMARY_PROMPT + letzte 8 Nachrichten + eskalierende Nachricht + Mediator-Antwort
LLM-Temperature: 0.2 | max_tokens: 220
```

**LLM-Output:**

```json
{
  "post_conflict_summary": "Ausloeser war das Gefuehl, als Termin statt als Wunsch behandelt zu werden. Beide wollen sich aufeinander freuen statt sich einzuplanen. Der naechste Schritt: die halbe Stunde nicht als Regel, sondern als Einladung verstehen."
}
```

Gespeichert als `essences` (kind: `post_conflict_summary`, user_id: null, version: 1).

### Shared Essence Update (parallel zur Post-Conflict Summary)

```
LLM-Input: SHARED_ESSENCE_EXTRACTION_PROMPT + letzte 8 Nachrichten
           + Hinweis: "Es gab Eskalationsanzeichen. Formuliere den Brueckentext bewusst deeskalierend."
```

**LLM-Output:**

```json
{
  "agreements": "Beide wollen, dass die gemeinsame Zeit sich freiwillig anfuehlt. Beide bevorzugen direkte Kommunikation statt Schweigen.",
  "bridge": "Ein konkreter Anfang steht. Der naechste Schritt ist, die halbe Stunde nicht als Regel zu formulieren, sondern als gegenseitige Einladung zu verstehen."
}
```

### Nachricht 5 — Nach der Deeskalation

**Marc:**

> Das mit dem Termin... das wollte ich nicht so. Ich meinte: Ich schaffe das. Das ist mir nicht zu viel. Ich hab das bloed formuliert.

**Modus:** `SHARED_BRIDGE` (scope=shared, keine Eskalation — "bloed formuliert" matcht nicht)

**Der Dritte** (SHARED_BRIDGE, ~70 Woerter):

> Das gemeinsame Thema hat sich verschoben: Es geht nicht mehr um ob, sondern um wie.
>
> Einer Person war wichtig: Dass Naehe kein Pflichttermin ist. Der anderen Person war wichtig: Dass Bereitschaft als solche erkannt wird.
>
> Ueberschneidung: Beide meinen es gut. Die Worte passen noch nicht zu dem, was gemeint ist.
>
> Moeglicher Einstieg:
> "Wie sieht deine Einladung fuer heute Abend aus?"

---

## Technisches Ablauf-Protokoll

| #   | Absender | Scope   | Eskalation?                        | Modus              | Wortlimit | Essenz-Extraktion                               |
| --- | -------- | ------- | ---------------------------------- | ------------------ | --------- | ----------------------------------------------- |
| 1   | Lisa     | private | Nein                               | PRIVATE_CLARIFY    | 150       | —                                               |
| 2   | Lisa     | private | Nein                               | PRIVATE_CLARIFY    | 150       | —                                               |
| 3   | Lisa     | private | Nein                               | PRIVATE_CLARIFY    | 150       | Ja (4+ Msgs) → needs, summary, hot_topics       |
| 4   | Marc     | private | Nein                               | PRIVATE_CLARIFY    | 150       | —                                               |
| 5   | Marc     | private | Nein                               | PRIVATE_CLARIFY    | 150       | —                                               |
| 6   | Marc     | private | Nein                               | PRIVATE_CLARIFY    | 150       | Ja (4+ Msgs) → needs, summary, hot_topics       |
| 7   | Lisa     | shared  | Nein                               | SHARED_BRIDGE      | 120       | —                                               |
| 8   | Marc     | shared  | Nein                               | SHARED_BRIDGE      | 120       | Ja (2+ Msgs) → agreements, bridge               |
| 9   | Lisa     | shared  | Nein                               | SHARED_BRIDGE      | 120       | Ja → agreements, bridge                         |
| 10  | Lisa     | shared  | **Ja** (`du verstehst gar nichts`) | DEESCALATE_REWRITE | 80        | Ja → agreements, bridge + post_conflict_summary |
| 11  | Marc     | shared  | Nein                               | SHARED_BRIDGE      | 120       | Ja → agreements, bridge (update)                |

## Unterschiede zur idealtypischen Version (v1)

| Aspekt             | v1 (idealtypisch)                                        | v2 (prompt-basiert)                                             |
| ------------------ | -------------------------------------------------------- | --------------------------------------------------------------- |
| Wortlimits         | Nicht eingehalten (~150-200 Woerter auch im Shared Room) | Strikt: 150/120/80 je Modus                                     |
| Antwortstruktur    | Frei formuliert                                          | Exakt laut Prompt: Spiegeln → Beduerfnisse → Ich-Saetze → Frage |
| Shared Room Aufbau | Fliesstext                                               | 5-Schritt-Struktur: Thema → A → B → Ueberschneidung → Einstiege |
| Deeskalation       | Implizit (Umdeutung)                                     | Expliziter Modus-Wechsel, Rewrite-Chips, post_conflict_summary  |
| Essenzen           | Narrativ dargestellt                                     | Exaktes JSON wie vom LLM zurueckgegeben                         |
| Essenz-Kontext     | Nicht gezeigt                                            | Injection in Gespraechsverlauf sichtbar                         |
| Modus-Auswahl      | Nicht erklaert                                           | Regex-basierte Eskalationserkennung dokumentiert                |
| Neutralitaet       | Leichte Tendenz ("ein wichtiger Moment")                 | Strikt neutral, nie wertend, nie lobend                         |
| "Person A/B"       | Namen verwendet                                          | Code sagt nie Namen — nur "eine Person / die andere Person"     |

# Beispiel-Session v3: Lisa (DE) und James (EN) — Sprachbarriere-Test

> Diese Session simuliert den refactored Prompt-Satz mit einem zweisprachigen Paar.
> Ziel: Aufdecken, wo die aktuelle Architektur bei unterschiedlichen Sprachen bricht.

## Kontext

Lisa (32, deutsch) und James (35, englisch) leben in Berlin. Lisa spricht kaum Englisch, James kaum Deutsch. Sie kommunizieren im Alltag auf einem Mix, streiten aber in ihrer jeweiligen Muttersprache — da fehlen die Worte in der Fremdsprache.

Lisa hat die App auf Deutsch installiert (`language: "de"`).
James hat die App auf Englisch installiert (`language: "en"`).

---

## Phase A: Lisas privater Raum

**Request:** `{ scope: "private", language: "de", message: "..." }`
**Prompt:** `buildPrivateClarifyPrompt("de")` → System-Identity endet mit `WICHTIG: Antworte IMMER auf Deutsch.`
**Ergebnis:** ✅ Funktioniert perfekt. Lisa schreibt Deutsch, bekommt Deutsch.

### Nachricht 1

**Lisa:**

> James versteht nicht wie wichtig mir das Abendessen zusammen ist. Fuer ihn ist das "just dinner". Aber fuer mich ist das der einzige Moment am Tag wo wir wirklich zusammen sind.

**Der Dritte** (PRIVATE_CLARIFY, DE, ~90 Woerter):

> Du beschreibst einen Moment, der fuer dich Bedeutung hat — und das Gefuehl, dass diese Bedeutung nicht ankommt.
>
> Ein moegliches Beduerfnis: Dass das gemeinsame Essen als das gesehen wird, was es fuer dich ist — nicht Routine, sondern Verbindung.
>
> Moegliche Ich-Saetze:
> "Das Abendessen ist fuer mich nicht nur Essen. Es ist der Moment, wo ich dich wirklich sehe."
> "Wenn du sagst 'just dinner', fuehlt es sich an, als waere unsere Zeit zusammen nichts Besonderes."
>
> Was passiert genau, wenn ihr am Tisch sitzt?

### Nachricht 2 + 3 (gekuerzt)

Lisa erzaehlt weiter — James schaut aufs Handy beim Essen, antwortet einsilbig, steht frueh auf. Der Dritte spiegelt, benennt Beduerfnisse, variiert die Eroeffnung (✅ Punkt 2 des Refactors greift — keine "Was ich bei dir hoere..."-Wiederholung).

### Essenz-Extraktion (nach 4+ Nachrichten)

**Prompt:** `buildEssenceExtractionPrompt("de")` → `WICHTIG: Antworte IMMER auf Deutsch.`

```json
{
  "needs": "Echte Praesenz beim gemeinsamen Essen, Anerkennung dass diese Zeit Bedeutung hat",
  "summary": "Lisa erlebt das Abendessen als einzigen Verbindungsmoment und fuehlt sich nicht gesehen, wenn James dabei abwesend wirkt.",
  "hot_topics": "Abendessen als Symbol fuer Naehe vs. Routine"
}
```

✅ Essenz ist auf Deutsch. Gespeichert mit `user_id: Lisa`.

---

## Phase A: James' privater Raum

**Request:** `{ scope: "private", language: "en", message: "..." }`
**Prompt:** `buildPrivateClarifyPrompt("en")` → System-Identity endet mit `IMPORTANT: ALWAYS respond in English.`
**Ergebnis:** ✅ Funktioniert perfekt. James schreibt Englisch, bekommt Englisch.

### Nachricht 1

**James:**

> Lisa gets upset about dinner every night. I come home tired and she expects me to be fully present like I haven't just worked 10 hours. I try but apparently trying isn't enough.

**Der Dritte** (PRIVATE_CLARIFY, EN, ~95 words):

> You're describing a situation where your effort doesn't seem to register. You come home and try, but what you bring isn't matching what she needs.
>
> A possible need: To feel that your effort is seen, even when you're running on empty.
>
> Possible I-statements:
> "I want to be present at dinner. But after 10 hours I need a moment to arrive first."
> "When my effort goes unnoticed, I stop knowing what to do."
>
> What does "trying" look like for you concretely — what do you actually do when you sit down?

### Essenz-Extraktion

**Prompt:** `buildEssenceExtractionPrompt("en")` → `IMPORTANT: ALWAYS respond in English.`

```json
{
  "needs": "Recognition of his effort to be present, space to transition from work to home",
  "summary": "James feels his attempts to be present at dinner go unnoticed and wants his effort acknowledged even when he's exhausted.",
  "hot_topics": "Effort vs. expectation mismatch at dinner"
}
```

✅ Essenz ist auf Englisch. Gespeichert mit `user_id: James`.

---

## Phase B: Gemeinsamer Raum — HIER BRICHT ES

### Das Problem in 4 Schritten

**Schritt 1: Lisa eroeffnet den Shared Room**

**Request von Lisa:** `{ scope: "shared", language: "de", message: "Ich wollte dass wir hier mal in Ruhe reden." }`

**Essenz-Kontext-Injection (Zeile 724-739):**

```
[ESSENZ PERSON A]
Beduerfnisse: Echte Praesenz beim gemeinsamen Essen, Anerkennung dass diese Zeit Bedeutung hat
Zusammenfassung: Lisa erlebt das Abendessen als einzigen Verbindungsmoment...
Brennpunkte: Abendessen als Symbol fuer Naehe vs. Routine

[ESSENZ PERSON B]
Beduerfnisse: Recognition of his effort to be present, space to transition from work to home
Zusammenfassung: James feels his attempts to be present at dinner go unnoticed...
Brennpunkte: Effort vs. expectation mismatch at dinner
```

**Prompt:** `buildSharedBridgePrompt("de", 0, false)` → Fruehe Phase, volle 5-Schritt-Struktur, `Antworte IMMER auf Deutsch.`

**Der Dritte** (SHARED_BRIDGE, DE, ~130 Woerter):

> Gut, dass ihr beide hier seid.
>
> Das gemeinsame Thema: Das Abendessen — und was es fuer jeden von euch bedeutet.
>
> Einer Person ist wichtig: Dass dieses gemeinsame Essen als Moment der Verbindung gesehen wird. Nicht als Pflicht, sondern als Ort, an dem man sich wirklich begegnet.
>
> Der anderen Person ist wichtig: Dass der Versuch, praeesent zu sein, wahrgenommen wird — auch wenn die Energie nach einem langen Tag begrenzt ist.
>
> Was auffaellt: Beide wollen dasselbe — echte Begegnung am Tisch. Der Unterschied liegt darin, was "da sein" jeweils bedeutet.
>
> Zwei moegliche Einstiege:
> "Was bedeutet ein gutes Abendessen fuer dich — in einem Satz?"
> "Woran wuerdest du merken, dass der andere wirklich da ist?"

### ⚠️ PROBLEM 1: James kann diese Antwort nicht lesen

James' App-Sprache ist Englisch. Die Mediator-Antwort steht aber in der `messages`-Tabelle auf Deutsch, weil Lisas Request `language: "de"` hatte. James sieht:

> "Gut, dass ihr beide hier seid. Das gemeinsame Thema: Das Abendessen — und was es fuer jeden von euch bedeutet..."

Er versteht bestenfalls Bruchstuecke.

---

**Schritt 2: James antwortet**

**Request von James:** `{ scope: "shared", language: "en", message: "I'm here. I want to understand what you need, Lisa." }`

**Prompt:** `buildSharedBridgePrompt("en", 2, false)` → Fruehe Phase, volle 5-Schritt-Struktur, `ALWAYS respond in English.`

**Conversation-Messages die das LLM sieht:**

```
[ESSENZ-KONTEXT]    ← deutsch/englisch gemischt
...
assistant: "Verstanden. I will use these essences neutrally..."   ← englisch (weil James' language=en)
user: "Ich wollte dass wir hier mal in Ruhe reden."              ← Lisas Nachricht, deutsch
assistant: "Gut, dass ihr beide hier seid..."                     ← vorherige Mediator-Antwort, deutsch
user: "I'm here. I want to understand what you need, Lisa."      ← James' Nachricht, englisch
```

**Der Dritte** (SHARED_BRIDGE, EN, ~110 words):

> The shared topic: Dinner — and what it means to each of you.
>
> One person needs: For this shared meal to be seen as a moment of real connection, not routine.
>
> The other person needs: For their effort to show up and be present to be recognized, even after an exhausting day.
>
> What stands out: You both want the same thing — to truly meet at the table. The difference is what "being there" means to each of you.
>
> Two possible conversation starters:
> "What does a good dinner together look like for you — in one sentence?"
> "How would you know the other person is really there?"

### ⚠️ PROBLEM 2: Lisa kann DIESE Antwort nicht lesen

Jetzt steht die Mediator-Antwort auf Englisch in der messages-Tabelle. Lisa sieht Englisch.

### ⚠️ PROBLEM 3: Der Gespraechsverlauf ist Sprach-Chaos

Nach 4 Nachrichten sieht der Thread so aus:

| #   | Absender | Sprache | Inhalt                                          |
| --- | -------- | ------- | ----------------------------------------------- |
| 1   | Lisa     | DE      | "Ich wollte dass wir hier mal in Ruhe reden."   |
| 2   | Mediator | DE      | "Gut, dass ihr beide hier seid..."              |
| 3   | James    | EN      | "I'm here. I want to understand what you need." |
| 4   | Mediator | EN      | "The shared topic: Dinner..."                   |

Beide User sehen denselben Thread. Keiner versteht die Haelfte.

### ⚠️ PROBLEM 4: Essenz-Kontext-Labels sind hardcoded Deutsch

In `formatEssenceContext()` (Zeile 633-657):

```typescript
lines.push(`Beduerfnisse: ${needs}`);
lines.push(`Zusammenfassung: ${summary}`);
lines.push(`Brennpunkte: ${hotTopics}`);
```

Egal ob `language: "en"` — die Labels sind immer deutsch. Das LLM bekommt:

```
[ESSENZ PERSON B]
Beduerfnisse: Recognition of his effort to be present...
```

Deutsch-Label, englischer Inhalt. Funktioniert zufaellig (das LLM ist robust genug), ist aber unsauber.

### ⚠️ PROBLEM 5: Eskalationserkennung ist sprachgetrennt

Wenn James schreibt "You never listen" → matcht `/you (are|were) (always|never)/i` → ✅ erkannt.
Wenn James schreibt "Du hoerst nie zu" (versucht Deutsch) → matcht `/du (bist|warst) (immer|nie)/i` → ✅ erkannt.

ABER: Wenn ein User in einer unterstuetzten Sprache schreibt, die nicht seine eingestellte ist, wird die Deeskalation in der falschen Sprache zurueckgegeben. James schreibt auf Deutsch, bekommt Rewrite-Vorschlaege auf Englisch (weil sein Request `language: "en"` hat).

---

## Phase B: Wie es SEIN SOLLTE (Szenario-Skizze)

### Idealer Ablauf mit Sprachbarriere

**Lisa schreibt (DE):**

> Ich wuensche mir einfach dass du beim Essen wirklich DA bist. Nicht mit dem Handy. Nicht mit dem Kopf bei der Arbeit.

**James sieht:**

> Lisa: Ich wuensche mir einfach dass du beim Essen wirklich DA bist...
>
> Der Dritte (an James, EN): Lisa is expressing that she wants you to be truly present during dinner — not on your phone, not thinking about work. She's not criticizing you. She's describing what "connection" looks like for her.

**James antwortet (EN):**

> I hear you. I didn't know it mattered that much. I thought just sitting together was enough.

**Lisa sieht:**

> James: I hear you. I didn't know it mattered that much...
>
> Der Dritte (an Lisa, DE): James sagt, dass er nicht wusste, wie wichtig dir das ist. Er dachte, zusammen am Tisch zu sitzen reiche bereits. Das ist kein Widerstand — er versteht gerade etwas Neues.

### Was hier passiert

Der Dritte wird zum **Uebersetzer und Mediator gleichzeitig**. Jede Nachricht bekommt zwei Mediator-Antworten:

1. Eine fuer den Absender (Bestaetigung in seiner Sprache)
2. Eine fuer den Empfaenger (kontextualisierte Uebersetzung in dessen Sprache)

---

## Identifizierte Probleme nach Refactor

| #   | Problem                                                         | Schwere     | Ursache                                                    |
| --- | --------------------------------------------------------------- | ----------- | ---------------------------------------------------------- |
| 1   | Shared-Room-Antworten nur in Absender-Sprache                   | 🔴 Kritisch | `language` ist per-Request, nicht per-User                 |
| 2   | Gespraechsverlauf ist Sprach-Chaos                              | 🔴 Kritisch | Messages werden in der Sprache des Absenders gespeichert   |
| 3   | Essenz-Kontext-Labels hardcoded DE                              | 🟡 Mittel   | `formatEssenceContext` nicht lokalisiert                   |
| 4   | Essenz-Inhalte in verschiedenen Sprachen                        | 🟡 Mittel   | Essenz wird in User-Sprache extrahiert                     |
| 5   | Deeskalation in falscher Sprache moeglich                       | 🟡 Mittel   | Rewrite basiert auf Request-Sprache, nicht Message-Sprache |
| 6   | Acknowledge-Message in falscher Sprache fuer gemischten Kontext | 🟢 Klein    | Nur eine Acknowledge-Sprache pro Request                   |

### Was der Refactor GELOEST hat (bestaetigt)

| #   | Verbesserung                             | Status                                     |
| --- | ---------------------------------------- | ------------------------------------------ |
| 1   | Private Raeume antworten in User-Sprache | ✅ Funktioniert                            |
| 2   | Variable Spiegelungs-Eroeffnung          | ✅ Keine Wiederholung                      |
| 3   | Phasenabhaengiger Shared Room            | ✅ Fruehe/spaete Phase + Post-Deeskalation |
| 4   | Erweiterte Eskalationserkennung          | ✅ Resignation, Sarkasmus, Abbruch erkannt |
| 5   | Lesbare Essenz-Formatierung              | ✅ Klartext statt JSON                     |
| 6   | Alle Prompts sprachabhaengig             | ✅ Aber nur Single-Language-Szenario       |

---

## Architektur-Empfehlung: Sprache im Shared Room

### Option A: Room-Sprache (einfach)

Jeder Raum hat eine `language`-Spalte. Beim Erstellen wird die Sprache festgelegt. Alle Mediator-Antworten im Shared Room verwenden diese Sprache.

**Pro:** Einfach, konsistent, kein Sprach-Chaos.
**Contra:** Ein User muss in einer Fremdsprache lesen. Loest das Kernproblem nicht.

### Option B: Dual-Response (empfohlen)

Im Shared Room generiert die Edge Function ZWEI Mediator-Antworten — eine pro User-Sprache.

```
Nachricht von Lisa (DE) →
  Mediator-Antwort 1: thread_id=shared, target_user=Lisa, language=DE
  Mediator-Antwort 2: thread_id=shared, target_user=James, language=EN
```

**Implementierung:**

1. Neue Spalte `messages.target_user_id` (nullable):

   - `NULL` = sichtbar fuer beide (User-Nachrichten)
   - `user_id` = nur fuer diesen User sichtbar (Mediator-Antworten)

2. RLS anpassen:

   ```sql
   -- Shared messages: entweder keine Zielgruppe oder an mich gerichtet
   CREATE POLICY "shared_messages_visible"
   ON messages FOR SELECT USING (
     target_user_id IS NULL OR target_user_id = auth.uid()
   );
   ```

3. Edge Function im Shared Room:

   ```typescript
   if (scope === 'shared') {
     const langA = await getUserLanguage(userA.user_id);
     const langB = await getUserLanguage(userB.user_id);

     if (langA !== langB) {
       // Zwei Antworten generieren
       const promptA = buildSharedBridgePrompt(langA, ...);
       const promptB = buildSharedBridgePrompt(langB, ...);

       const [responseA, responseB] = await Promise.all([
         callLLM(promptA, conversationMessages, ...),
         callLLM(promptB, conversationMessages, ...),
       ]);

       await adminClient.from('messages').insert([
         { thread_id, sender_type: 'mediator', content: responseA, target_user_id: userA.user_id },
         { thread_id, sender_type: 'mediator', content: responseB, target_user_id: userB.user_id },
       ]);
     } else {
       // Gleiche Sprache: eine Antwort wie bisher
     }
   }
   ```

4. Shared-Bridge-Prompt Ergaenzung fuer Dual-Response:

   ```
   KONTEXT: Die beiden Personen sprechen unterschiedliche Sprachen.
   Person A schreibt auf ${langA}. Person B schreibt auf ${langB}.

   Du antwortest jetzt an Person ${target === 'A' ? 'A' : 'B'} auf ${targetLang}.
   Wenn die andere Person etwas geschrieben hat, fasse den Kern kurz zusammen —
   nicht woertlich uebersetzen, sondern den emotionalen Gehalt vermitteln.
   Du bist Mediator UND Uebersetzer.
   ```

**Pro:** Jeder liest in seiner Sprache. Der Dritte wird zum kulturellen Uebersetzer. Passt perfekt zur Vision ("digitaler Freund, der hilft, Perspektiven sichtbar zu machen").
**Contra:** Doppelte LLM-Kosten im Shared Room bei unterschiedlichen Sprachen. Erfordert DB-Migration (`target_user_id`).

### Option C: Inline-Translation (Kompromiss)

Mediator antwortet einmal, aber die App uebersetzt clientseitig via DeepL/Google Translate.

**Pro:** Kein doppelter LLM-Call. Einfachste Implementierung.
**Contra:** Maschinelle Uebersetzung verliert den mediatorischen Ton. "Ich spiegle zurueck" wird zu "I mirror back" — technisch korrekt, emotional falsch.

### Empfehlung

**Option B (Dual-Response)** — weil Der Dritte nicht einfach uebersetzen soll, sondern den emotionalen Gehalt in der Zielsprache neu formulieren muss. Das ist Mediation, nicht Translation. Die doppelten LLM-Kosten sind vertretbar, weil:

- Sie nur im Shared Room anfallen
- Sie nur bei unterschiedlichen Sprachen anfallen
- Der Shared Room typischerweise weniger Nachrichten hat als die privaten Raeume
- Die Qualitaet der Mediation bei Sprachbarrieren dramatisch besser wird

---

## Offene Fragen fuer die Implementierung

1. **Wo wird die User-Sprache gespeichert?**
   Aktuell: Nirgends persistent. Nur per Request.
   Vorschlag: `profiles.language` Spalte, gesetzt beim Onboarding oder aus Device-Sprache.

2. **Was sieht jeder User im Chat?**

   - Eigene Nachrichten: Original
   - Nachrichten des Partners: Original (unuebersetzt)
   - Mediator-Antworten: In eigener Sprache (via `target_user_id`)

3. **Soll Der Dritte auch die User-Nachrichten uebersetzen?**
   Optional: Als zusaetzliche `translation`-Nachricht mit `metadata: { is_translation: true }`.
   Die App koennte das als ausklappbaren "Was hat er/sie gesagt?"-Block anzeigen.

4. **Was passiert bei Essenzen?**
   Essenzen sollten sprachneutral gespeichert werden — oder in einer Referenzsprache (Englisch) mit On-the-fly-Uebersetzung im Prompt-Kontext.

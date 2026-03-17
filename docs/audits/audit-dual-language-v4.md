# Audit: Codex Dual-Language Implementation

## Teil A: Punkt-für-Punkt Prüfung gegen CODEX-TICKET

### Teil 1: Migration ✅

**Status:** Nicht Codex-Scope (von mir vorab geschrieben), aber korrekt referenziert.

### Teil 2: Types & Helpers

| Ticket-Punkt                           | Umgesetzt? | Zeile   | Anmerkung                                                                                                                      |
| -------------------------------------- | ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `ParticipantWithLanguage` Interface    | ✅         | 92-96   | Exakt wie spezifiziert                                                                                                         |
| `getParticipantLanguages()`            | ✅         | 144-172 | **Besser als Ticket**: Error-Handling hinzugefügt (Z.153-156), `RoomParticipantLanguageRow` Type für Supabase-JOIN-Polymorphie |
| `isBilingual()`                        | ✅         | 174-179 | Exakt wie spezifiziert                                                                                                         |
| `extractRewrites()`                    | ✅         | 181-187 | Exakt wie spezifiziert                                                                                                         |
| `RoomParticipantLanguageRow` Interface | ✅ (Bonus) | 98-102  | Eigene Ergänzung von Codex — löst das Supabase-Array-vs-Object-Problem                                                         |
| `MessageForTranslationRow` Interface   | ✅ (Bonus) | 104-110 | Eigene Ergänzung von Codex — typsichere Translation                                                                            |
| `getProfileLanguage()` Helper          | ✅ (Bonus) | 137-142 | Eigene Ergänzung — normalisiert polymorphes Profiles-JOIN-Ergebnis                                                             |
| `ThreadMessageRow` erweitert           | ✅         | 73-79   | `target_user_id` und `is_translation` in metadata hinzugefügt                                                                  |
| `MediationRequestBody` erweitert       | ✅         | 63-71   | `action` und `message_id` korrekt                                                                                              |

**Bewertung: 10/10** — Alles umgesetzt, 3 sinnvolle Eigenergänzungen.

### Teil 3: ESSENCE_LABELS & formatEssenceContext

| Ticket-Punkt                                    | Umgesetzt? | Zeile         | Anmerkung               |
| ----------------------------------------------- | ---------- | ------------- | ----------------------- |
| `ESSENCE_LABELS` Objekt (6 Sprachen)            | ✅         | 237-289       | Exakt wie spezifiziert  |
| `formatEssenceContext` 3. Parameter `lang`      | ✅         | 862           | Default `'de'`, korrekt |
| Lokalisierte Labels (needs, summary, hotTopics) | ✅         | 869, 874, 879 | Alle 3 ersetzt          |

**Bewertung: 10/10**

### Teil 4: Bilingual Prompts

| Ticket-Punkt                         | Umgesetzt? | Zeile   | Anmerkung                                             |
| ------------------------------------ | ---------- | ------- | ----------------------------------------------------- |
| `buildBilingualSharedBridgePrompt()` | ✅         | 397-466 | 3 Phasen (post-deesc, early, late) — exakt wie Ticket |
| `buildBilingualDeescalatePrompt()`   | ✅         | 468-479 | Exakt wie spezifiziert                                |
| `buildTranslationPrompt()`           | ✅         | 481-494 | Exakt wie spezifiziert                                |

**Bewertung: 10/10**

### Teil 5: Hauptlogik (Single + Bilingual Path)

| Ticket-Punkt                                  | Umgesetzt? | Zeile     | Anmerkung                                                                                      |
| --------------------------------------------- | ---------- | --------- | ---------------------------------------------------------------------------------------------- | --- | ------------------- | --- | ----------------------------------------- |
| Sprachen laden (nur bei shared)               | ✅         | 1178-1185 | Korrekt: `if (scope === 'shared')` Guard                                                       |
| `bilingual` Flag                              | ✅         | 1187      | Korrekt: `scope === 'shared' && isBilingual(...)`                                              |
| `currentParticipant` / `otherParticipant`     | ✅         | 1189-1196 | Korrekt ermittelt                                                                              |
| Essenz-Kontext mit lokalisiertem Label        | ✅         | 1218-1220 | `ESSENCE_LABELS[language].personA/B`                                                           |
| Single-Language Guard                         | ✅         | 1242      | **Besser als Ticket**: `!bilingual                                                             |     | !currentParticipant |     | !otherParticipant` — defensive Null-Guard |
| Single-Language Path (Mediate)                | ✅         | 1243-1357 | Vollständig: LLM-Call, Output-Validation, Message-Save, Essence, Shared-Essence, Post-Conflict |
| `extractRewrites` in Single-Path Response     | ✅         | 1356      | Korrekt                                                                                        |
| Bilingual Dual-Response: Prompts              | ✅         | 1364-1372 | Korrekt: Deescalate vs. Bridge, jeweils mit vertauschten Sprachen                              |
| Bilingual: `Promise.all` parallel             | ✅         | 1377-1380 | Exakt wie spezifiziert                                                                         |
| Bilingual: Output-Validation beide            | ✅         | 1382-1409 | Korrekt: separate Loops                                                                        |
| Bilingual: Zwei Messages mit `target_user_id` | ✅         | 1411-1426 | Batch-Insert, korrekte Metadata                                                                |
| Bilingual: Shared-Essence in Englisch         | ✅         | 1442-1443 | `buildSharedEssenceExtractionPrompt('en')`                                                     |
| Bilingual: Post-Conflict in Englisch          | ✅         | 1473      | `buildPostConflictSummaryPrompt('en')`                                                         |
| Bilingual Response: `bilingual: true`         | ✅         | 1487      | Korrekt                                                                                        |

**Bewertung: 10/10**

### Teil 6: Translation Handler

| Ticket-Punkt                               | Umgesetzt? | Zeile     | Anmerkung                                                                                         |
| ------------------------------------------ | ---------- | --------- | ------------------------------------------------------------------------------------------------- |
| Body-Parsing einmalig (kein `req.clone()`) | ✅         | 1011-1012 | Saubere Variante gewählt                                                                          |
| `action` Validation                        | ✅         | 1019-1023 | **Besser als Ticket**: Explizite Ungültigkeitsprüfung                                             |
| `action === 'translate'` Zweig             | ✅         | 1064-1120 | Vollständig                                                                                       |
| `scope === 'shared'` Guard                 | ✅         | 1065      | Korrekt                                                                                           |
| `message_id` Pflichtfeld-Check             | ✅         | 1069      | Korrekt                                                                                           |
| Nachricht laden mit `thread_id` Check      | ✅         | 1073-1078 | **Besser als Ticket**: `.eq('thread_id', thread_id)` — verhindert Cross-Thread-Access             |
| `sender_type !== 'user'` Guard             | ✅         | 1089-1091 | **Besser als Ticket**: Mediator-Nachrichten nicht übersetzbar (im Ticket nicht spezifiziert)      |
| `sender_user_id === user.id` Guard         | ✅         | 1093-1095 | Wie spezifiziert                                                                                  |
| LLM-Call mit `buildTranslationPrompt`      | ✅         | 1097-1102 | Korrekt                                                                                           |
| Übersetzung speichern mit `target_user_id` | ✅         | 1104-1114 | **Besser**: `language` in Metadata hinzugefügt                                                    |
| Translation-Message-Filter im Kontext      | ✅         | 1158      | **Bonus**: `.filter(row => row.metadata?.is_translation !== true)` — verhindert Kontext-Pollution |
| Response-Format                            | ✅         | 1116-1119 | Wie spezifiziert                                                                                  |

**Bewertung: 10/10** — 4 Eigenergänzungen, alle sinnvoll.

### Teile 7-9: Client-Changes

**Status:** Nicht im Codex-Scope (Edge Function only). Noch offen:

- `syncProfileLanguage()` in App.tsx
- Realtime `target_user_id` Filter in useChatRoom.ts
- "Was hat er/sie gesagt?" Button in SharedRoomScreen
- i18n Keys (6 Sprachen)

---

## Teil B: Gesamtbewertung

| Bereich              | Note       | Kommentar                                                                                         |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| Types & Interfaces   | 10/10      | 3 sinnvolle Eigenergänzungen (Polymorphie-Handling, Typsicherheit)                                |
| Helpers              | 10/10      | `getProfileLanguage()` löst reales Supabase-Problem                                               |
| Bilingual Prompts    | 10/10      | 1:1 umgesetzt, kein Drift                                                                         |
| Translation Handler  | 10/10      | 4 Security-Verbesserungen (thread_id-Check, sender_type-Guard, language-Metadata, Context-Filter) |
| Hauptlogik           | 10/10      | Defensive Guards, saubere Trennung Single/Bilingual                                               |
| Essenz-Lokalisierung | 10/10      | Alle Labels korrekt                                                                               |
| Code-Qualität        | 9/10       | Sauber, konsistent. Einziger Nit: keine JSDoc-Kommentare an neuen Funktionen                      |
| **Gesamt**           | **9.8/10** | Exzellente Umsetzung mit mehreren eigeninitiativen Verbesserungen                                 |

---

## Teil C: Session-Simulation v4 (Lisa DE + James EN)

### Setup

- **Lisa** (participant_a): `profiles.language = 'de'`
- **James** (participant_b): `profiles.language = 'en'`
- **Room**: status=active, 3 Threads (private_a, private_b, shared)

---

### Runde 1: Lisa → Privater Raum

**Lisa schreibt** (thread: private_a, scope: private):

> "Ich verstehe nicht warum James immer so spät nach Hause kommt. Er redet nicht mit mir darüber."

**Code-Pfad** (Zeile 1164-1168):

- `scope === 'private'` → `mode = 'PRIVATE_CLARIFY'`
- `bilingual` wird gar nicht geprüft (scope !== shared, Z.1183)
- `language = 'de'` (aus Lisas Request/Profile)

**System-Prompt** → `buildPrivateClarifyPrompt('de')` (Z.317-331):

```
Du bist "Der Dritte" – ein gemeinsamer digitaler Freund...
Sprachstil: Deutsch, klar, warm, ruhig
Du sprichst die Person mit "du" an.
WICHTIG: Antworte IMMER auf Deutsch.

Du befindest dich im PRIVATEN RAUM mit einer Person.
Deine Aufgabe:
1. Zuhören und neutral spiegeln... Variiere deine Eröffnung
2. Mögliche Bedürfnisse benennen
3. Maximal 2 Ich-Satz-Vorschläge
4. Eine klärende Frage stellen
Maximal 150 Wörter.
```

**Simulierte LLM-Antwort** (Mediator, DE):

> Du beschreibst, dass James spät kommt und nicht darüber spricht. Das klingt, als würdest du dich ausgeschlossen fühlen — vielleicht ist dir Nähe und Offenheit wichtig.
>
> Mögliche Ich-Sätze:
> "Ich fühle mich allein, wenn du spät kommst und wir nicht darüber reden."
> "Ich wünsche mir, dass wir abends mehr Zeit füreinander haben."
>
> Was genau macht es mit dir, wenn er nicht darüber redet — ist es eher Sorge oder eher Enttäuschung?

**Nachricht gespeichert**: `target_user_id = NULL` (Single-Language, keine Einschränkung nötig) ✅

---

### Runde 2: James → Privater Raum

**James schreibt** (thread: private_b, scope: private):

> "Lisa always complains when I come home. I work hard and she doesn't appreciate it."

**Code-Pfad**: identisch, `mode = 'PRIVATE_CLARIFY'`, `language = 'en'`

**System-Prompt** → `buildPrivateClarifyPrompt('en')`:

```
...Sprachstil: English, clear, warm, calm
Du sprichst die Person mit "you" an.
WICHTIG: Antworte IMMER auf English.
```

**Simulierte LLM-Antwort** (Mediator, EN):

> You feel that Lisa doesn't see the effort you put into your work. It sounds like recognition and respect for your commitment matter a lot to you.
>
> Possible I-statements:
> "I feel unappreciated when I come home and the first thing I hear is criticism."
> "I need you to acknowledge that I'm working hard for us."
>
> When Lisa reacts that way — does it feel more like she doesn't care, or more like she's asking for connection in a way that doesn't land?

**Essenz-Extraktion** nach 4+ Nachrichten (Z.1277): nicht in Runde 1 (noch < 4 Messages).

---

### Runde 3: Shared Room — Lisa schreibt (bilingual!)

**Lisa schreibt** (thread: shared, scope: shared):

> "Mir fehlt abends einfach die gemeinsame Zeit."

**Code-Pfad** (Z.1163-1196):

1. `scope === 'shared'` → Sprachen laden: `getParticipantLanguages()` (Z.1184)
2. `isBilingual(userA{de}, userB{en})` → `true` (Z.1187)
3. `currentParticipant` = Lisa (participant_a, 'de') (Z.1189-1194)
4. `otherParticipant` = James (participant_b, 'en') (Z.1196)
5. Kein Escalation-Pattern → `mode = 'SHARED_BRIDGE'`
6. `sharedMessageCount <= 4` → Early-Phase

**Essenz-Kontext** (Z.1199-1236):

- Essenzen von Lisa (DE) und James (EN) werden geladen
- Labels: `ESSENCE_LABELS['de'].personA` = "ESSENZ PERSON A" ← ⚠️ **BUG GEFUNDEN!**

**⚠️ BUG: Essenz-Labels verwenden `language` (Lisas Request-Sprache) statt pro-User-Sprache**
Zeile 1218-1220 verwendet `ESSENCE_LABELS[language]` für BEIDE Essenzen. Da `language` Lisas DE ist, bekommt auch James' Essenz das deutsche Label "ESSENZ PERSON B". Im Kontext des bilingualen Dual-Response ist das problematisch: James bekommt einen englischen Prompt, aber der Essenz-Kontext hat deutsche Labels.

**Allerdings**: Der Essenz-Kontext wird VOR dem Bilingual-Split erstellt (Z.1199-1236) und ist für BEIDE identisch in `conversationMessages`. Das ist kein fataler Bug — das LLM kann mit gemischten Labels umgehen — aber es ist inkonsistent.

**Zwei parallele LLM-Calls** (Z.1377-1380):

**Prompt für Lisa** → `buildBilingualSharedBridgePrompt('de', 'en', 1, false)`:

```
...Du antwortest jetzt auf Deutsch.
Wenn die andere Person etwas in English geschrieben hat:
- Übersetze NICHT wörtlich.
- Fasse den emotionalen Kern in Deutsch zusammen.
...
1. Das gemeinsame Thema benennen
2. Was einer Person wichtig ist
3. Was der anderen Person wichtig ist
4. Überschneidungen hervorheben
5. 2 Gesprächseinstiege vorschlagen
Maximal 150 Wörter.
```

**Prompt für James** → `buildBilingualSharedBridgePrompt('en', 'de', 1, false)`:

```
...Du antwortest jetzt auf English.
Wenn die andere Person etwas in Deutsch geschrieben hat:
- Don't translate literally.
- Summarize the emotional core in English.
...
```

Warte — **⚠️ PROBLEM 2: Prompt-Meta-Sprache ist immer Deutsch!**
Auch James' Prompt beginnt mit "Du bist Der Dritte" und "Deine Aufgabe:". Die Instruktionen an das LLM sind auf Deutsch, nur die Anweisung "Antworte auf English" ist sprachbewusst. Das funktioniert (GPT-4 versteht deutsche Instruktionen und antwortet englisch), aber es ist unelegant und könnte bei schwächeren Modellen zu Sprachmischungen führen.

**Simulierte Antworten**:

_Für Lisa (DE):_

> Ihr teilt ein Thema: die gemeinsame Zeit am Abend. Lisa, dir fehlt die Nähe — du möchtest nach dem Tag zusammen ankommen. James bringt eine andere Perspektive mit: Er arbeitet hart und wünscht sich Anerkennung dafür.
>
> Was euch verbindet: Beiden ist die Beziehung wichtig. Die Frage ist, wie der Abend sich anfühlen soll.
>
> Mögliche Einstiege:
>
> 1. "Was wäre für dich ein guter Abend zusammen?"
> 2. "Gibt es etwas, das du von James gerade am meisten brauchst?"

_Für James (EN):_

> You both share a topic: how your evenings together feel. Lisa misses closeness — she wants to connect after the day. You bring a different angle: you work hard and want that to be recognized.
>
> What connects you: The relationship matters to both of you. The question is how the evening should feel.
>
> Possible conversation starters:
>
> 1. "What would a good evening together look like for you?"
> 2. "Is there something you need most from Lisa right now?"

**Nachrichten gespeichert** (Z.1411-1426):

- Message 1: `content = DE-Antwort, target_user_id = Lisa.id, metadata = {mode: 'SHARED_BRIDGE', language: 'de', bilingual: true}`
- Message 2: `content = EN-Antwort, target_user_id = James.id, metadata = {mode: 'SHARED_BRIDGE', language: 'en', bilingual: true}`

**Lisa sieht**: Eigene Nachricht + Mediator-Antwort auf Deutsch ✅
**James sieht**: Lisas DE-Nachricht (original) + Mediator-Antwort auf Englisch ✅
→ James sieht Lisas "Mir fehlt abends einfach die gemeinsame Zeit" — versteht es ggf. nicht → "What did she say?" Button

---

### Runde 4: James nutzt "What did she say?" Button

**Request**: `{ action: 'translate', message_id: '<lisas-msg-id>', scope: 'shared', room_id, thread_id }`

**Code-Pfad** (Z.1064-1120):

1. `action === 'translate'` ✅
2. `scope === 'shared'` Guard ✅ (Z.1065)
3. `messageIdToTranslate` vorhanden ✅ (Z.1069)
4. Nachricht laden mit `.eq('thread_id', thread_id)` ← Security ✅
5. `sender_type === 'user'` ✅
6. `sender_user_id !== user.id` ✅ (nicht James' eigene)
7. `buildTranslationPrompt('en')` → LLM-Call

**Translation-Prompt** (Z.481-494):

```
...Übersetze sie nach English.
- Bewahre den emotionalen Ton.
- Übersetze NICHT wörtlich Wort-für-Wort.
- Keine Kommentare, keine Ergänzungen.
```

**Simulierte Übersetzung**:

> "I just miss spending our evenings together."

**Gespeichert**: `target_user_id = James.id, metadata = {is_translation: true, source_message_id: '...', language: 'en'}`

**James sieht**: Übersetzung klappt unter Lisas Nachricht auf ✅
**Lisa sieht**: Nichts (target_user_id ≠ Lisa) ✅
**Kontext-Filter**: Nächster Mediate-Call filtert Translation raus (Z.1158) ✅

---

### Runde 5: James → Shared Room (Eskalation!)

**James schreibt** (thread: shared, scope: shared):

> "You never appreciate anything I do"

**Code-Pfad**:

1. `ESCALATION_PATTERNS`: `/you (are|were) (always|never)/i` → **Match!** (Z.704)
2. `isEscalating = true` → `mode = 'DEESCALATE_REWRITE'`
3. `bilingual = true` → Bilingual Path (Z.1360ff)

**Prompts**:

- Für James → `buildBilingualDeescalatePrompt('en', 'en')` ← ⚠️ **BUG GEFUNDEN!**

**⚠️ BUG: DEESCALATE sourceLang falsch bei currentParticipant**
Zeile 1365-1366: `buildBilingualDeescalatePrompt(langCurrent, langCurrent)` — der zweite Parameter ist `langCurrent`, nicht `langOther`!
Für James (EN) wird also `buildBilingualDeescalatePrompt('en', 'en')` aufgerufen.
Der Prompt sagt dann: "Eine Person hat etwas auf English geschrieben" — was stimmt (James HAT auf Englisch geschrieben).

Für den OTHER-Prompt (Lisa): `buildBilingualDeescalatePrompt('de', 'en')` — "Eine Person hat etwas auf English geschrieben, verwandle in Ich-Botschaften auf Deutsch" ✅

Das ist tatsächlich **korrekt**! Bei DEESCALATE wird die Nachricht des SENDERS umgeschrieben. Der Sender (James) hat auf Englisch geschrieben. Also:

- James bekommt Deescalate auf EN mit Source=EN ✅
- Lisa bekommt Deescalate auf DE mit Source=EN ✅

Mein initialer Bug-Verdacht war falsch. Die Logik stimmt: `sourceLang` ist die Sprache der ESCALIERTEN Nachricht (= currentParticipant, der geschrieben hat).

**Simulierte Deescalate-Antworten**:

_Für James (EN):_

> Possible rewording:
> "I feel like my efforts go unnoticed, and that hurts."
> "I need to hear that what I do matters to you."

_Für Lisa (DE):_

> Er hat etwas Heftiges geschrieben. Hier der Kern:
> "Ich habe das Gefühl, dass meine Anstrengungen nicht gesehen werden, und das tut weh."
> "Ich brauche es zu hören, dass das was ich tue für dich wichtig ist."

**Post-Conflict Summary** in Englisch als Referenzsprache (Z.1473) ✅

---

## Teil D: Identifizierte Issues

### 🔴 Issue 1: Essenz-Kontext Labels nicht bilingual-aware (Schwere: Mittel)

**Zeile 1218-1220**: Der Essenz-Kontext wird mit `ESSENCE_LABELS[language]` formatiert, wobei `language` die Request-Sprache des SENDERS ist. Bei bilingualen Rooms bekommt der Other-User einen Prompt in seiner Sprache, aber der Essenz-Kontext darin hat Labels in der Sender-Sprache.

**Fix**: Im bilingualen Pfad den Essenz-Kontext entweder doppelt aufbauen (pro Sprache) oder in Englisch als neutrale Referenzsprache. Die einfachste Lösung:

```typescript
// Z.1218: Für bilingual, Essenz-Labels in Englisch als neutrale Sprache
const essenceLang = bilingual ? 'en' : language;
const essenceContext = [
  essA.length ? formatEssenceContext(essA[0].content, ESSENCE_LABELS[essenceLang].personA, essenceLang) : '',
  essB.length ? formatEssenceContext(essB[0].content, ESSENCE_LABELS[essenceLang].personB, essenceLang) : '',
];
```

### 🟡 Issue 2: Prompt-Instruktionen immer auf Deutsch (Schwere: Niedrig-Mittel)

`buildSystemIdentity()`, `buildBilingualSharedBridgePrompt()`, `buildBilingualDeescalatePrompt()` und `buildTranslationPrompt()` verwenden alle deutsche Meta-Sprache: "Deine Aufgabe:", "Regeln:", "Du befindest dich im GEMEINSAMEN RAUM", etc. Das LLM bekommt die Anweisung "Antworte auf English", aber alle Instruktionen sind deutsch.

GPT-4o kann damit umgehen. Bei günstigeren/schwächeren Modellen oder bei Sprachen wie Russisch könnte es zu Sprachmischungen kommen. Kein akuter Bug, aber ein Risiko bei Model-Wechsel.

**Fix (mittel-aufwändig)**: `buildSystemIdentity()` und die Prompt-Builder könnten die Meta-Sprache parametrisieren. Alternative: Instruktionen immer in Englisch halten (lingua franca für LLMs).

### 🟡 Issue 3: `message` wird bei Translate nicht validiert (Schwere: Niedrig)

**Zeile 1024-1028**: `messageText` wird als leerer String akzeptiert wenn `action === 'translate'`. Das ist korrekt — Translate braucht kein `message`. Aber der Client muss trotzdem `message: ''` senden (Z.789 im Ticket).

Das ist kein Bug, nur eine UX-Frage: Sollte `message` bei `translate` wirklich required sein? Aktuell ist es nicht — `messageText` wird leer, und das stört nicht. ✅ OK.

### 🟢 Issue 4: Keine Private-Room Bilingual-Unterstützung (Design-Entscheidung)

Private Rooms sind per Design einsprachig (jeder User schreibt in seiner Sprache, Mediator antwortet in dieser Sprache). Das ist korrekt — im privaten Raum gibt es keine Sprachbarriere, weil nur EIN User + Mediator kommunizieren.

### 🟢 Issue 5: Essenz-Extraktion im bilingualen Shared in EN (Design-OK)

Bilingual-Essenzen werden in Englisch als Referenzsprache gespeichert (Z.1443, Z.1473). Das ist konsistent mit dem Ticket und sinnvoll — Essenzen werden dem LLM gezeigt, nicht den Usern direkt.

### 🟡 Issue 6: Doppelter Participants-Query bei Shared Bridge (Performance)

Im Shared Bridge Mode werden Participants ZWEIMAL geladen:

1. Z.1184: `getParticipantLanguages()` (mit Profile-JOIN für Sprachen)
2. Z.1200: Nochmal `.select('user_id, role').eq('room_id', room_id)` für Essenzen

**Fix**: `getParticipantLanguages()` könnte die Rollen-Info zurückgeben, die bei Z.1200 wiederverwendet wird. Oder der zweite Query entfällt, indem `participantLangs.userA/userB` direkt genutzt wird.

### 🟡 Issue 7: Bilingual DEESCALATE — kein Post-Deescalate Acknowledgment (UX)

Wenn James eskaliert und der Mediator umschreibt, bekommt Lisa die deeskalierte Version auf Deutsch. Aber Lisa weiß nicht, dass es eine Umschreibung war. Im Single-Language-Path ist das implizit klar (die Bubble sieht anders aus). Im bilingualen Fall könnte es verwirrend sein.

**Vorschlag**: Metadata `{ mode: 'DEESCALATE_REWRITE' }` wird gespeichert (Z.1417). Der Client könnte bei `bilingual: true && mode === 'DEESCALATE_REWRITE'` einen kleinen Hinweis zeigen: "Diese Nachricht wurde entschärft formuliert."

### 🟢 Issue 8: Translation Context Filter funktioniert korrekt

Z.1158 filtert Translations aus dem Konversationskontext. Eigene sinnvolle Ergänzung von Codex, nicht im Ticket. Verhindert, dass das LLM Übersetzungen als reguläre Mediator-Nachrichten behandelt. ✅

---

## Teil E: Zusammenfassung

### Codex-Umsetzung: 9.8/10

Die Implementierung ist exzellent. Alle 6 Edge-Function-Teile des Tickets (Types, ESSENCE_LABELS, Bilingual Prompts, Hauptlogik, Translation Handler, Body Parsing) sind 1:1 oder besser umgesetzt. Codex hat 7 eigeninititative Verbesserungen eingebracht:

1. `RoomParticipantLanguageRow` für Supabase-Polymorphie
2. `MessageForTranslationRow` für Typsicherheit
3. `getProfileLanguage()` Normalizer
4. Error-Handling in `getParticipantLanguages()`
5. `thread_id`-Check bei Translation (Cross-Thread-Security)
6. `sender_type !== 'user'` Guard bei Translation
7. Translation-Message-Filter im Konversationskontext

### Offene Punkte

| #   | Issue                                         | Schwere    | Aufwand      |
| --- | --------------------------------------------- | ---------- | ------------ |
| 1   | Essenz-Labels bei bilingual nicht sprachaware | 🟡 Mittel  | 5 min        |
| 2   | Prompt-Meta-Sprache immer DE                  | 🟡 Niedrig | 30 min       |
| 6   | Doppelter Participants-Query                  | 🟡 Niedrig | 10 min       |
| 7   | Kein Deescalate-Hinweis bei bilingual         | 🟡 Niedrig | Client-Seite |

### Noch zu implementieren (Client-Seite)

- `syncProfileLanguage()` bei App-Start
- Realtime `target_user_id` Filter (Defense-in-Depth)
- "Was hat er/sie gesagt?" Button + UI
- i18n Keys (6 Sprachen)

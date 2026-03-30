# ADR: Shared Room v2 — Per-Message Gate + Real Sync/Async

**Status:** Proposed
**Date:** 2026-03-29
**Author:** Tim + Claude

## Kontext & Problem

Die aktuelle Shared-Room-Architektur hat drei Modi (LIVE_SHARED, ASYNC_SHARED, SHIELDED), die sich im UX kaum unterscheiden. Der Kerngrund: **alle Modi verstecken die Rohnachrichten** des Gegenübers. Das macht den Mediator in unkritischen Gesprächen zum unnötigen Flaschenhals. Gleichzeitig ist "ASYNC" nicht wirklich asynchron — die Barrier Gate verlangt, dass beide Teilnehmer geschrieben haben, bevor der Mediator antwortet. Echtes zeitversetztes Schreiben existiert nicht.

## Entscheidung

### 1. Per-Message Gate statt Per-Room-Modus

Jede Nachricht im Shared Room wird **einzeln evaluiert** und bekommt ein Visibility-Flag:

| `visibility` | Bedeutung                                                   | Was die andere Person sieht                                    |
| ------------ | ----------------------------------------------------------- | -------------------------------------------------------------- |
| `direct`     | Nachricht ist unkritisch                                    | **Rohnachricht** des Gegenübers (eigene Bubble, anderer Style) |
| `mediated`   | Nachricht enthält Eskalation, Anklage, oder hohe Intensität | Nur die **Mediator-Zusammenfassung/-Umformulierung**           |

Die Entscheidung trifft die Edge Function pro Nachricht, basierend auf den bestehenden Signalen:

- `checkEscalation()` aus `safety.ts`
- `assessIntensity()` aus `situation-gate.ts` (letzte 4 Nachrichten)
- Spezifische Regex-Patterns für Anschuldigungen, Beleidigungen, Vorwürfe

**Damit fällt die LIVE_SHARED / ASYNC_SHARED / SHIELDED-Trennung weg.** Es gibt nur noch ein einziges Shared-Modus-Verhalten, bei dem der Mediator dynamisch pro Nachricht entscheidet.

### 2. Message Insertion wandert in die Edge Function

**Aktuell (v1):**

```
Client → supabase.from('messages').insert() → DB
Client → POST /mediate → Edge Function → Mediator-Antwort → DB
```

**Neu (v2):**

```
Client → POST /mediate (action: 'send_shared') → Edge Function
  → Evaluate Message
  → Insert mit visibility-Flag → DB
  → Falls mediated: LLM-Call → Mediator-Nachricht → DB
  → Falls direct: optionaler Mediator-Kommentar (oder keiner)
```

Der Client schreibt im Shared Room **nicht mehr direkt** in die `messages`-Tabelle. Die Edge Function übernimmt Evaluation + Insertion als atomare Operation.

Im Private Room bleibt alles wie bisher (Client insertet direkt).

### 3. Echtes Sync und Async

**Synchron (beide online):**

- Barrier Gate bleibt aktiv: Mediator wartet auf beide Beiträge pro Runde
- Direkte Nachrichten erscheinen sofort bei der anderen Person (Realtime)
- Mediierte Nachrichten erscheinen als Mediator-Bubble
- Mediator fasst nach beiden Beiträgen zusammen und leitet weiter

**Asynchron (zeitversetzt):**

- Kein Barrier Gate — Mediator antwortet nach JEDER Nachricht
- Person A schreibt, Mediator antwortet, Person A geht offline
- Stunden/Tage später: Person B öffnet den Raum, sieht Mediator-Zusammenfassung
- Person B schreibt, Mediator antwortet
- Der Mediator überbrückt die zeitliche Lücke mit Kontext

**Wann welcher Modus:**

- Default: Synchron (wenn beide in den Raum kommen, Barrier aktiv)
- Switch zu Async: Wenn ein Teilnehmer >X Minuten inaktiv ist, oder explizit per "Pause"-Button
- Switch zurück zu Sync: Wenn beide wieder aktiv sind

### 4. Mediator-Eröffnung mit Kontext

Der Mediator eröffnet den Shared Room immer mit einer LLM-generierten Begrüßung, die:

- Bestätigt, dass er ausführlich mit beiden gesprochen hat
- Den Kernkonflikt (ohne vertrauliche Details!) benennt
- Die Gesprächsstruktur erklärt
- Ggf. explizit Person B einlädt, ihre Perspektive einzubringen, wenn Person A deutlich mehr private Gesprächszeit hatte

**Datenschutz-Guardrail:** Das Prompt enthält eine strikte Anweisung, keine spezifischen Aussagen, Gefühle oder Details aus den privaten Phasen zu verraten. Nur die abstrahierte Essenz (Konflikttyp, Beziehungstyp) fließt ein.

---

## Implementierungsplan

### Phase 1: DB-Schema + Message Gate (Backend)

#### 1.1 Migration: `messages.visibility` Column

```sql
-- Neue Spalte für Message-Visibility im Shared Room
ALTER TABLE public.messages
  ADD COLUMN visibility TEXT DEFAULT NULL
  CHECK (visibility IN ('direct', 'mediated', NULL));

COMMENT ON COLUMN public.messages.visibility IS
  'Shared room message gate: direct = raw message visible to other participant, mediated = only mediator summary visible. NULL = legacy/private scope (no filtering).';
```

#### 1.2 Migration: RLS-Policy Update

Die bestehende Policy `"Nachrichten lesen"` (aus `20260324230000`) muss angepasst werden:

```sql
DROP POLICY IF EXISTS "Nachrichten lesen" ON public.messages;

CREATE POLICY "Nachrichten lesen"
  ON public.messages FOR SELECT
  USING (
    (target_user_id IS NULL OR target_user_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.threads
      WHERE threads.id = messages.thread_id
      AND (
        CASE
          WHEN threads.scope = 'private_a' THEN
            EXISTS (
              SELECT 1 FROM public.room_participants
              WHERE room_participants.room_id = threads.room_id
              AND room_participants.user_id = auth.uid()
              AND room_participants.role = 'participant_a'
            )
          WHEN threads.scope = 'private_b' THEN
            EXISTS (
              SELECT 1 FROM public.room_participants
              WHERE room_participants.room_id = threads.room_id
              AND room_participants.user_id = auth.uid()
              AND room_participants.role = 'participant_b'
            )
          WHEN threads.scope = 'shared' THEN
            EXISTS (
              SELECT 1 FROM public.room_participants
              WHERE room_participants.room_id = threads.room_id
              AND room_participants.user_id = auth.uid()
            )
            AND (
              -- Eigene Nachrichten: immer sichtbar
              messages.sender_user_id = auth.uid()
              -- Mediator-Nachrichten: immer sichtbar
              OR messages.sender_type = 'mediator'
              -- Nachrichten des Gegenübers: nur wenn visibility = 'direct'
              OR (messages.sender_type = 'user'
                  AND messages.sender_user_id != auth.uid()
                  AND messages.visibility = 'direct')
            )
          ELSE false
        END
      )
    )
  );
```

**Rückwärtskompatibilität:** Bestehende Nachrichten haben `visibility = NULL` → werden weiterhin nur als eigene sichtbar (kein Match auf `= 'direct'`). Keine Breaking Change.

#### 1.3 Migration: `rooms.shared_mode` Column

```sql
-- Ersetze transition_mode durch shared_mode
ALTER TABLE public.rooms
  ADD COLUMN shared_mode TEXT DEFAULT 'sync'
  CHECK (shared_mode IN ('sync', 'async'));

COMMENT ON COLUMN public.rooms.shared_mode IS
  'Active shared room mode: sync = barrier gate active, both must write per round. async = mediator responds per message, no barrier.';
```

#### 1.4 Neue Edge Function Action: `send_shared`

Neuer Action-Handler in `actions.ts`:

```typescript
export async function handleSendSharedAction(params: {
  req: Request;
  adminClient: EdgeSupabaseClient;
  userId: string;
  roomId: string;
  threadId: string;
  messageText: string;
  language: SupportedLanguage;
}): Promise<Response> {
  // 1. Evaluate message
  const evaluation = evaluateSharedMessage(params.messageText, recentMessages);

  // 2. Insert user message with visibility flag
  const visibility = evaluation.shouldMediate ? 'mediated' : 'direct';
  await params.adminClient.from('messages').insert({
    thread_id: params.threadId,
    content: params.messageText,
    sender_type: 'user',
    sender_user_id: params.userId,
    visibility,
    metadata: {
      gate_result: evaluation,
    },
  });

  // 3. Check recipient full_mediation override
  const recipientOverride = await getRecipientFullMediation(params.adminClient, params.roomId, params.userId);
  const finalVisibility = recipientOverride ? 'mediated' : visibility;

  // 4. If mediated → generate mediator reframe (LLM call)
  // 5. If direct + shouldInterject → insert message, then generate interjection
  // 6. If direct + sync mode → check barrier, optionally generate mediator comment
  // 7. If async mode → always generate mediator response after each message
}
```

#### 1.5 Message Gate Evaluator

Neues Modul: `supabase/functions/mediate/message-gate.ts`

```typescript
interface GateResult {
  shouldMediate: boolean; // Nachricht umformulieren?
  shouldInterject: boolean; // Mediator-Einwurf nach der Nachricht?
  reason: string; // logging
  signals: string[]; // welche Patterns gematcht haben
  intensity: IntensityLevel;
}

export function evaluateSharedMessage(message: string, recentMessages: ThreadMessageRow[], relationshipType: RelationshipType): GateResult {
  // 1. Safety patterns (unambiguous) → immer mediated
  // 2. Escalation check → mediated
  // 3. Accusation/blame patterns (neues Pattern-Set) → mediated
  // 4. Intensity assessment → high = mediated, medium = kontextabhängig
  // 5. Default → direct
}
```

**Pattern-Kategorien für Mediation:**

- Direkte Anschuldigungen: "du hast gelogen", "du bist schuld"
- Globale Aussagen: "du immer", "du nie"
- Beleidigungen / Abwertungen
- Emotionale Spitzen: "ich hasse dich", "ich kann nicht mehr mit dir"
- Ultimaten: "wenn du nicht X, dann Y"

**Nicht mediiert werden:**

- Faktenaussagen: "Die Küche war gestern nicht aufgeräumt"
- Ich-Botschaften: "Ich fühle mich unwohl wenn..."
- Fragen: "Wie siehst du das?"
- Zustimmung / Bestätigung
- Allgemeine Beschreibungen

### Phase 2: Client-Anpassungen (Frontend)

#### 2.1 `sendMessageFlow.ts` — Scope-abhängiger Insert

```typescript
// SHARED: Nachricht NICHT direkt inserieren, sondern über Edge Function
if (context.scope === 'shared') {
  const result = await dependencies.sendShared({
    roomId: context.roomId,
    threadId: context.threadId,
    message: userMessage,
    language: context.language,
    accessToken,
  });
  // Optimistic message wird durch Realtime-Update ersetzt
  return { status: 'sent', suggestedRewrites: [] };
}

// PRIVATE: Weiterhin direkt inserieren (wie bisher)
const savedUserMessage = await dependencies.persistUserMessage(...);
```

#### 2.2 `SharedRoomScreen.tsx` — Nachrichten des Gegenübers anzeigen

```typescript
const visibleMessages = useMemo(() => {
  return messages.filter((messageItem) => {
    if (isTranslationMediatorMessage(messageItem)) return false;

    // Mediator: wie bisher
    if (messageItem.sender_type === 'mediator') {
      if (!messageItem.target_user_id) return true;
      return messageItem.target_user_id === currentUserId;
    }

    // Eigene Nachrichten: immer anzeigen
    if (messageItem.sender_user_id === currentUserId) return true;

    // Nachrichten des Gegenübers: nur wenn visibility = 'direct'
    // (RLS filtert das bereits, aber defense-in-depth)
    return messageItem.visibility === 'direct';
  });
}, [messages, currentUserId]);
```

#### 2.3 Neues UI-Element: Nachricht des Gegenübers

Neue Bubble-Style für direkte Nachrichten des Gegenübers:

- Position: links (wie Mediator, aber andere Farbe)
- Kein Name (Datenschutz — beide wissen wer der andere ist)
- Dezente visuelle Unterscheidung zu Mediator-Bubbles
- Optional: kleines Label "Person A" / "Person B" oder der Vorname

#### 2.4 Async-Switch im UI

- Automatischer Switch zu Async wenn Gegenseite >10 Min inaktiv
- Banner: "Dein Gegenüber ist gerade nicht online. Der Mediator wird deine Nachricht zusammenfassen."
- Manueller Switch über Pause-Button (existiert bereits)
- Switch zurück wenn beide wieder Nachrichten senden

### Phase 3: Mediator-Verhalten anpassen

#### 3.1 Neuer Prompt: `mediated-reframe.ts`

Wenn eine Nachricht als `mediated` eingestuft wird, generiert der Mediator eine Umformulierung:

```
Du bist Der Dritte, ein Mediator. Die folgende Nachricht von [Person]
enthält Formulierungen, die eskalierend wirken könnten.

Formuliere den KERN der Aussage neu — die dahinterliegende Beobachtung,
das Gefühl und das Bedürfnis — ohne die wörtlichen Formulierungen zu verwenden.

Originalnachricht: "{message}"

Regeln:
- Behalte die INTENTION bei, entferne die WIRKUNG
- Verwandle Anschuldigungen in Beobachtungen
- Verwandle Forderungen in Bedürfnisse
- Maximal 2 Sätze
- Kennzeichne deine Umformulierung NICHT als Umformulierung
```

#### 3.2 Sync-Modus: Mediator nach beiden Beiträgen

Im Sync-Modus bleibt die Barrier aktiv. Nachdem beide geschrieben haben:

- Direktnachrichten sind bereits sichtbar
- Mediierte Nachrichten wurden bereits umformuliert
- Der Mediator fasst die Runde zusammen, identifiziert Gemeinsamkeiten, leitet weiter
- Prompt berücksichtigt, welche Nachrichten direkt waren und welche mediiert

#### 3.3 Async-Modus: Mediator als Brücke

Im Async-Modus antwortet der Mediator nach jeder Nachricht:

- Fasst zusammen, was die Person gesagt hat
- Stellt Rückfragen
- Wenn die andere Person zurückkommt: "Seit deinem letzten Besuch hat [Person] geschrieben. Hier ist die Zusammenfassung..."
- Der Mediator wird explizit zum Vermittler über die zeitliche Lücke

#### 3.4 Bootstrap v2: LLM-generierte Eröffnung

Ersetze die statische Bootstrap-Begrüßung durch eine LLM-generierte:

**Input an das LLM:**

- Konflikttyp (aus `conflict_classification`)
- Beziehungstyp
- Anzahl Private-Nachrichten pro Person
- Raumtitel
- Sprache(n)

**Output:**

- Begrüßung die bestätigt, dass der Mediator mit beiden gesprochen hat
- Nennt das Thema abstrakt ("Es geht um Kommunikation im Zusammenleben" statt "Person A sagt du räumst nie auf")
- Lädt Person B explizit ein, wenn deren Private Phase kürzer war
- Erklärt die Gesprächsregeln

**Guardrail:** Prompt enthält explizite Verbote:

- "Nenne KEINE spezifischen Aussagen aus den privaten Gesprächen"
- "Nenne KEINE Gefühle die eine Person geäußert hat"
- "Nenne KEINE konkreten Vorfälle die erzählt wurden"

### Phase 4: Transition-Mode Cleanup

#### 4.1 `transition_mode` Vereinfachung

| Alt                                        | Neu        | Verhalten                              |
| ------------------------------------------ | ---------- | -------------------------------------- |
| `LIVE_SHARED`                              | (entfällt) | → `shared_mode: 'sync'`                |
| `ASYNC_SHARED`                             | (entfällt) | → `shared_mode: 'async'`               |
| `ASYNC_SHARED + high intensity` (Shielded) | (entfällt) | → Message Gate evaluiert pro Nachricht |
| `SAFE_FRAME_REFERRAL`                      | Bleibt     | Keine Änderung (Room wird geschlossen) |

`transition_mode` auf der Room-Ebene wird auf `'SHARED'` oder `'SAFE_FRAME_REFERRAL'` reduziert.
Die Intensitäts-Bewertung bleibt — sie fließt in den Message Gate Evaluator ein statt in einen Room-weiten Modus.

#### 4.2 Bestehende Mode-Logik entfernen

- `isShieldedAsync()` → entfällt
- `getBridgePromptOptions()` → vereinfacht (kein `asyncMode` Flag mehr)
- `AsyncMessageWrapper` → entfällt als Modus-Indikator, wird zum Async-Indikator
- Shielded-Banner → entfällt (per-message Umformulierung ist das neue Shielding)
- Process Contract Texte → vereinfachen (kein Modus-spezifischer Text mehr)

---

## Migrationsstrategie

**Rückwärtskompatibilität:**

- `visibility = NULL` (alle bestehenden Nachrichten) → verhalten sich wie bisher (nur eigene sichtbar)
- `transition_mode` bleibt als Column, wird aber nicht mehr für LIVE/ASYNC Unterscheidung genutzt
- Frontend-Filter bleibt als Defense-in-Depth, RLS ist die Authority

**Rollout:**

1. Migration deployen (neue Columns, RLS-Update) — **kein Breaking Change**
2. Edge Function mit `send_shared` Action deployen
3. Frontend-Update: Shared Room nutzt `send_shared`, zeigt `direct`-Nachrichten
4. A/B-Test: 50% der neuen Räume bekommen v2, Rest bleibt auf v1
5. Nach Validierung: v1-Code entfernen

---

## Betroffene Dateien

### Edge Function (supabase/functions/mediate/)

| Datei                                 | Änderung                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------- |
| `index.ts`                            | Neues Routing für `send_shared` Action                                      |
| `actions.ts`                          | Neuer `handleSendSharedAction()` Handler                                    |
| `middleware.ts`                       | `send_shared` in Action-Union                                               |
| `types.ts`                            | `send_shared` in `MediationRequestBody`, `GateResult` Type                  |
| **NEU** `message-gate.ts`             | Per-Message Evaluator mit Trail-Check + `shouldInterject`                   |
| **NEU** `prompts/mediated-reframe.ts` | Prompt für Umformulierung mediierter Nachrichten                            |
| **NEU** `prompts/interjection.ts`     | Prompt für proaktiven Mediator-Einwurf bei retrospektiver Eskalation        |
| `prompts/shared-bootstrap.ts`         | Statisch → LLM-generiert                                                    |
| `shared-barrier.ts`                   | Nur im Sync-Modus aktiv, Async-Check                                        |
| `mediation-flow.ts`                   | `getBridgePromptOptions()` vereinfachen, `isShieldedAsync()` entfernen      |
| `stage-routing.ts`                    | Shared-Prompt-Bau ohne Modus-Switches                                       |
| `prompts/shared.ts`                   | Async-Overlay, Shielded-Overlay entfernen; neuer Abschnitt für Gate-Kontext |
| `situation-gate.ts`                   | `buildTransitionDecision()` → nur noch SHARED vs SAFE_FRAME_REFERRAL        |

### Frontend (src/)

| Datei                                | Änderung                                              |
| ------------------------------------ | ----------------------------------------------------- |
| `hooks/chatRoom/sendMessageFlow.ts`  | Scope-abhängiger Insert (shared → Edge Function)      |
| `hooks/useChatRoom.ts`               | Neuer `sendShared()` Dependency                       |
| `screens/SharedRoomScreen.tsx`       | Gegenüber-Nachrichten anzeigen, Async-Banner          |
| `services/mediation.ts`              | `sendSharedMessage()` Service-Funktion                |
| `components/AsyncMessageWrapper.tsx` | Nur noch für echtes Async, nicht als Modus-Dekoration |
| `types.ts`                           | `Message.visibility` Feld                             |

### Migrations (supabase/migrations/)

| Datei                                 | Inhalt                                                |
| ------------------------------------- | ----------------------------------------------------- |
| **NEU** `YYYYMMDD_shared_room_v2.sql` | `visibility` Column, RLS-Update, `shared_mode` Column |

### Tests

| Datei                                           | Änderung                            |
| ----------------------------------------------- | ----------------------------------- |
| **NEU** `tests/unit/message-gate.test.ts`       | Gate-Evaluator Tests                |
| **NEU** `tests/unit/send-shared-action.test.ts` | Integration-Test für den neuen Flow |
| `tests/unit/shared-barrier.test.ts`             | Anpassen für Sync-Only Barrier      |

---

## Risiken

1. **Latenz:** Message Gate Evaluation + Insert + ggf. LLM-Call vor der Nachricht sichtbar wird. Mitigation: Evaluation ist regex-basiert (<10ms), Insert ist eine DB-Operation. Nur bei `mediated` kommt ein LLM-Call dazu.

2. **False Positives:** Gate stuft harmlose Nachricht als eskalierend ein → Person sieht Umformulierung statt Original. Mitigation: Konservativ starten (nur klare Patterns), über PostHog tracken, iterativ erweitern.

3. **False Negatives:** Gate lässt eskalierende Nachricht durch → Person sieht verletzende Rohnachricht. Mitigation: Der Mediator kommentiert auch direkte Nachrichten, Patterns iterativ verbessern. Worst Case ist identisch mit einem normalen Chat ohne Mediator.

4. **Async Timing:** Wann switcht man von Sync zu Async? Zu früh = frustrierend, zu spät = Person wartet. Mitigation: Konservativer Threshold (10 Min), UI-Hinweis, manueller Switch verfügbar.

## Entschiedene Design-Fragen

### 1. Transparenz-Label bei mediierten Nachrichten → Ja

Wenn der Message Gate eine Nachricht als `mediated` einstuft und der Mediator sie umformuliert, sieht die empfangende Person einen dezenten Hinweis unterhalb der Mediator-Bubble:

> _„Der Dritte hat diese Aussage in eigenen Worten zusammengefasst."_

**Begründung:** Transparenz ist ein Kernprinzip der GFK. Wenn der Mediator Inhalte verändert, ohne das kenntlich zu machen, untergräbt das das Vertrauen in den Prozess. Die Person soll wissen, dass sie eine Interpretation liest, nicht die Originalworte — genau wie in einer realen Mediation, wo der Mediator sagt: „Wenn ich das richtig verstehe, meinst du…"

**Implementierung:**

- Mediator-Bubble bekommt ein `metadata.gate_mediated: true` Flag
- `SharedRoomScreen.tsx` rendert bei diesem Flag einen `<Text style={styles.mediatedHint}>` unterhalb des Bubble-Texts
- Hint-Text kommt aus i18n (`chat.mediatedHint`)
- Style: 11px, `colors.textTertiary`, kursiv — sichtbar aber nicht dominant

### 2. Opt-in für Vollmediation → Ja

Jeder Teilnehmer kann jederzeit in den „Alles mediiert"-Modus wechseln. Das bedeutet: **alle** Nachrichten des Gegenübers laufen durch den Mediator, unabhängig vom Gate-Ergebnis. Der andere Teilnehmer wird darüber nicht informiert — der Schutz gilt unilateral.

**Begründung:** Manche Menschen fühlen sich in einer Konfliktsituation grundsätzlich unsicher und wollen nicht riskieren, dass eine Formulierung durchkommt, die sie triggert. Das ist ein legitimes Schutzbedürfnis. Da der Modus pro Person gilt und die andere Seite nichts davon erfährt, entsteht kein Machtgefälle.

**Implementierung:**

- Neues Feld `room_participants.full_mediation` (boolean, default `false`)
- Toggle im SharedRoom-Header (Zahnrad-Icon oder Shield-Icon)
- Bestätigungsdialog: „Möchtest du, dass alle Nachrichten deines Gegenübers vom Mediator zusammengefasst werden? Du kannst das jederzeit wieder ändern."
- Edge Function prüft beim Message Gate: wenn der Empfänger `full_mediation = true` hat, wird `visibility` immer auf `mediated` gesetzt, unabhängig vom Gate-Ergebnis
- RLS-Policy bleibt unverändert (filtert bereits nach `visibility`)

**Migration:**

```sql
ALTER TABLE public.room_participants
  ADD COLUMN full_mediation BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.room_participants.full_mediation IS
  'Per-participant override: when true, ALL messages from the other participant are mediated regardless of gate result.';
```

### 3. Retrospektive Eskalationserkennung → Ja

Wenn eine Serie von `direct`-Nachrichten in Summe ein Eskalationsmuster bildet (z.B. zunehmend schärferer Ton über 3–4 Nachrichten), soll der Mediator proaktiv eingreifen — auch ohne dass eine einzelne Nachricht den Gate-Threshold überschritten hat.

**Begründung:** Eskalation ist oft ein Prozess, kein einzelnes Ereignis. Drei sachliche aber zunehmend spitze Nachrichten können gefährlicher sein als ein einzelner emotionaler Ausbruch. Der `intensity_trail` Mechanismus erfasst genau dieses Muster — er wird nur bisher nicht pro Nachricht im Shared Room ausgewertet.

**Implementierung:**

Der Message Gate Evaluator bekommt einen **Trail-Check** als zusätzliches Signal:

```typescript
// In message-gate.ts
function evaluateSharedMessage(
  message: string,
  recentMessages: ThreadMessageRow[],
  relationshipType: RelationshipType,
  currentTrail: IntensityTrail | null,
): GateResult {
  // ... bestehende Einzelnachricht-Checks ...

  // Retrospektive Eskalation: Trail zeigt Aufwärtstrend
  // obwohl aktuelle Nachricht einzeln betrachtet unkritisch ist
  if (currentTrail?.trend === 'escalating' && currentTrail.sustained_high_turns >= 2 && !shouldMediate) {
    return {
      shouldMediate: false, // Nachricht bleibt direct
      shouldInterject: true, // Mediator schaltet sich ein
      reason: 'retrospective_escalation_trend',
      signals: [`trail_trend:${currentTrail.trend}`, `sustained_high:${currentTrail.sustained_high_turns}`],
      intensity: assessment.level,
    };
  }
}
```

**Neuer GateResult-Typ:**

```typescript
interface GateResult {
  shouldMediate: boolean; // Nachricht umformulieren?
  shouldInterject: boolean; // Mediator-Einwurf nach der Nachricht?
  reason: string;
  signals: string[];
  intensity: IntensityLevel;
}
```

**Drei Reaktionsstufen:**

1. **`shouldMediate: false, shouldInterject: false`** → Nachricht geht `direct` durch, kein Mediator-Kommentar
2. **`shouldMediate: false, shouldInterject: true`** → Nachricht geht `direct` durch, aber der Mediator postet danach einen moderierenden Einwurf: „Ich merke, dass die Spannung steigt. Lasst uns kurz innehalten — was braucht ihr gerade beide?"
3. **`shouldMediate: true`** → Nachricht wird umformuliert, Gegenüber sieht nur die Mediator-Version

Die Interjection ist der elegante Mittelweg: Die Nachricht wird nicht zensiert (respektiert die Autonomie), aber der Mediator macht das Muster sichtbar und bietet Struktur an.

**Neuer Prompt: `prompts/interjection.ts`**

```
Du bist Der Dritte. Du beobachtest, dass die Gesprächsdynamik sich
verschärft — nicht durch eine einzelne Aussage, sondern durch den
Gesamtverlauf der letzten Nachrichten.

Dein Einwurf soll:
- Das Muster benennen ohne Schuld zuzuweisen
- Beide Seiten einladen innezuhalten
- Ein konkretes GFK-Werkzeug anbieten (z.B. "Was fühlst du gerade?")
- Maximal 2 Sätze

Du zitierst KEINE spezifischen Aussagen. Du beschreibst nur die Dynamik.
```

---

## Aktualisierte Dateiliste

Zusätzlich zu den in Phase 1–4 genannten Dateien:

### Für Transparenz-Label (Entscheidung 1)

| Datei                              | Änderung                                                          |
| ---------------------------------- | ----------------------------------------------------------------- |
| `src/screens/SharedRoomScreen.tsx` | `mediatedHint` unter Mediator-Bubble bei `gate_mediated` Metadata |
| `src/i18n/locales/*.json`          | Neuer Key `chat.mediatedHint` in allen 21 Sprachen                |

### Für Vollmediation-Opt-in (Entscheidung 2)

| Datei                                        | Änderung                                            |
| -------------------------------------------- | --------------------------------------------------- |
| **NEU** Migration `_full_mediation.sql`      | `room_participants.full_mediation` Column           |
| `src/screens/SharedRoomScreen.tsx`           | Toggle-Button im Header                             |
| `src/lib/db/rooms.ts`                        | `setFullMediation()` / `getFullMediation()` Queries |
| `supabase/functions/mediate/message-gate.ts` | Empfänger-Check auf `full_mediation`                |
| `src/i18n/locales/*.json`                    | Keys für Toggle-Dialog                              |

### Für Retrospektive Eskalation (Entscheidung 3)

| Datei                                                        | Änderung                                           |
| ------------------------------------------------------------ | -------------------------------------------------- |
| `supabase/functions/mediate/message-gate.ts`                 | Trail-Check, `shouldInterject` in GateResult       |
| **NEU** `supabase/functions/mediate/prompts/interjection.ts` | Prompt für Mediator-Einwurf                        |
| `supabase/functions/mediate/actions.ts`                      | `handleSendSharedAction` handled Interjection-Fall |
| **NEU** `tests/unit/message-gate-retrospective.test.ts`      | Tests für Trail-basierte Eskalation                |

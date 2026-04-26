# Shared Bridge Barrier Gate — Holy Shit Plan

## Das Problem

Im shared Thread antwortet der Mediator **sofort auf jede einzelne Nachricht** — er ruft das LLM auf, ohne zu wissen, ob die andere Seite schon geantwortet hat. Das LLM sieht nur die Nachrichten, die bis zu diesem Moment existieren, und **halluziniert** die fehlende Antwort der anderen Seite.

**Simulation 1 Beweis:**

- A sagt "Aufgaben" → Mediator: "Die andere Seite hat ebenfalls Aufgaben gewählt" (B hat noch gar nicht geantwortet)
- B sagt "Ton" → Mediator: "Die andere Seite hat ebenfalls Ton gewählt" (A hatte Aufgaben gesagt)
- Beide widersprüchliche Aussagen stehen im selben shared Thread

**Root Cause:** `index.ts` L172–189 ruft `runSingleLanguageFlow()` direkt auf — kein Check, ob beide Seiten seit der letzten Mediator-Nachricht geantwortet haben.

## Die Lösung: Barrier Gate

**Kernprinzip:** Im shared Thread antwortet der Mediator **nie substantiell**, bis **beide** Teilnehmer seit seiner letzten Antwort gesprochen haben. Das wird im Backend erzwungen — nicht im LLM-Prompt.

```
User A message arrives
  ↓
checkSharedBarrier()
  → "Has B also sent a message since last mediator response?"
  → NO → persist short ACK, return immediately (kein LLM-Call)
  → YES → proceed to runSingleLanguageFlow() (LLM sieht BEIDE Nachrichten)
```

### Warum das genial ist

1. **Kein LLM-Change nötig** für den Core Fix — rein Backend-Logik
2. **Keine Race Conditions möglich** — simpler DB-Count
3. **Erzwingt natürliches Turn-Taking** in der Mediation (Feature, kein Bug)
4. **ACK ist instant** — kein LLM-Latenz für den wartenden User
5. **Funktioniert für ALLE shared-bridge Schritte**, nicht nur Votes
6. **Einfach testbar** — mock Messages, check Barrier

### Warum besser als der ChatGPT-Vorschlag

ChatGPT schlägt States `WAITING_FOR_A`, `WAITING_FOR_B`, `READY_TO_PROCESS` und `both_ready` im Request-Body vor. Das ist **architektur-inkompatibel**: Die Edge Function wird per HTTP-Call pro Nachricht getriggert — es gibt kein `both_ready` im Request. Mein Ansatz braucht **null neue States** — er leitet den Barrier-Status direkt aus den existierenden Messages ab.

---

## Architektur

### Neues Modul: `shared-barrier.ts`

```typescript
// supabase/functions/mediate/shared-barrier.ts

import type { EdgeSupabaseClient } from './types.ts';

export interface BarrierCheckResult {
  shouldWait: boolean; // true = send ACK, don't call LLM
  distinctSenderCount: number; // how many unique users responded
  waitingForUserId?: string; // who hasn't responded yet (for logging)
}

/**
 * Checks whether both participants have responded since the last
 * substantive mediator message in a shared thread.
 *
 * Rule: In shared bridge, the mediator NEVER responds to just one side.
 */
export async function checkSharedBarrier(adminClient: EdgeSupabaseClient, threadId: string, roomId: string): Promise<BarrierCheckResult> {
  // 1. Find the last "real" mediator message (not a barrier_ack)
  const { data: lastMediatorRows } = await adminClient
    .from('messages')
    .select('created_at')
    .eq('thread_id', threadId)
    .eq('sender_type', 'mediator')
    .neq('metadata->>phase', 'barrier_ack') // skip ACKs
    .order('created_at', { ascending: false })
    .limit(1);

  const cutoff = lastMediatorRows?.[0]?.created_at ?? '1970-01-01T00:00:00Z';

  // 2. Get distinct user_ids who sent messages since cutoff
  const { data: userMessages } = await adminClient
    .from('messages')
    .select('sender_user_id')
    .eq('thread_id', threadId)
    .eq('sender_type', 'user')
    .gt('created_at', cutoff);

  const distinctSenders = new Set((userMessages ?? []).map((m) => m.sender_user_id).filter(Boolean));

  // 3. Get both participant user_ids for the room
  const { data: participants } = await adminClient.from('room_participants').select('user_id').eq('room_id', roomId);

  const participantIds = (participants ?? []).map((p) => p.user_id);
  const missingParticipant = participantIds.find((id) => !distinctSenders.has(id));

  return {
    shouldWait: distinctSenders.size < 2,
    distinctSenderCount: distinctSenders.size,
    waitingForUserId: missingParticipant,
  };
}
```

### Neues Modul: `barrier-ack.ts`

```typescript
// supabase/functions/mediate/barrier-ack.ts

import type { EdgeSupabaseClient, SupportedLanguage } from './types.ts';

const BARRIER_ACK_MESSAGES: Record<string, string> = {
  de: 'Danke, ich hab's. Sobald die andere Seite auch geantwortet hat, fasse ich zusammen.',
  en: 'Thanks, got it. Once the other side has responded too, I'll bring it together.',
  nl: 'Bedankt, ik heb het. Zodra de andere kant ook heeft gereageerd, breng ik het samen.',
  da: 'Tak, jeg har det. Så snart den anden side også har svaret, samler jeg det.',
  fr: 'Merci, j'ai pris note. Dès que l'autre côté aura aussi répondu, je ferai la synthèse.',
  es: 'Gracias, lo tengo. En cuanto el otro lado también haya respondido, haré una síntesis.',
  it: 'Grazie, ho capito. Non appena anche l'altra parte avrà risposto, farò una sintesi.',
  pt: 'Obrigado, entendi. Assim que o outro lado também tiver respondido, farei uma síntese.',
  tr: 'Teşekkürler, aldım. Diğer taraf da cevap verdiğinde bir sentez yapacağım.',
  pl: 'Dziękuję, mam to. Gdy druga strona również odpowie, zrobię podsumowanie.',
  ru: 'Спасибо, принял. Как только другая сторона тоже ответит, я подведу итог.',
  uk: 'Дякую, прийнято. Як тільки інша сторона також відповість, я підведу підсумок.',
  ar: 'شكراً، وصلني. بمجرد أن يرد الطرف الآخر أيضاً، سأقوم بالتلخيص.',
  ja: 'ありがとう、受け取りました。相手側も返答したら、まとめます。',
  ko: '감사합니다, 받았습니다. 상대방도 답변하면 정리하겠습니다.',
  zh: '谢谢，收到了。等另一方也回复后，我会做个总结。',
};

export async function persistBarrierAck(
  adminClient: EdgeSupabaseClient,
  threadId: string,
  language: SupportedLanguage,
): Promise<string> {
  const content = BARRIER_ACK_MESSAGES[language] ?? BARRIER_ACK_MESSAGES.en;

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
    content,
    metadata: {
      mode: 'SHARED_BRIDGE',
      phase: 'barrier_ack',   // ← key differentiator
    },
  });

  return content;
}
```

### Änderung: `index.ts` — Barrier Gate einbauen

Zwischen Routing (L152) und Context Building (L154):

```typescript
// --- AFTER routing, BEFORE context building ---

const mode: MediationMode = routing.mode;

// ==================== BARRIER GATE ====================
// In shared bridge, NEVER respond until both sides have spoken.
if (mode === 'SHARED_BRIDGE') {
  const barrier = await checkSharedBarrier(adminClient, thread_id, room_id);

  if (barrier.shouldWait) {
    const ackContent = await persistBarrierAck(adminClient, thread_id, language);

    console.info('[barrier-gate] Waiting for second participant', {
      roomId: room_id,
      threadId: thread_id,
      distinctSenders: barrier.distinctSenderCount,
      waitingFor: barrier.waitingForUserId,
    });

    return jsonResponse(req, {
      mediator_message: ackContent,
      barrier_active: true,
    });
  }
}
// ==================== /BARRIER GATE ====================

const context = await buildConversationContext({ ... });
```

**Effekt:** Wenn nur eine Seite geantwortet hat → sofort ACK zurück, kein Context-Building, kein LLM-Call, keine Essenz-Extraktion. Erst wenn die zweite Seite antwortet, läuft der volle Flow — und das LLM sieht dann **beide** Nachrichten im Kontext.

### Änderung: `context-builder.ts` — ACKs aus Konversation filtern

```typescript
// In buildConversationContext, when mapping messages to conversation:
const filteredMessages = (recentMessages ?? []).filter((msg) => {
  // Skip barrier ACK messages — they're not part of the conversation
  if (msg.sender_type === 'mediator' && msg.metadata?.phase === 'barrier_ack') {
    return false;
  }
  return true;
});
```

Das LLM sieht die "Danke, ich warte..."-ACKs nie — nur die echten Mediator-Antworten und User-Nachrichten.

### Änderung: `prompts/shared.ts` — Safety Net im System Prompt

```typescript
// Add to SHARED_BRIDGE system prompt (early conversation section):
`IMPORTANT: You always see messages from BOTH participants since your last response.
Never claim what one side said unless you see their actual message.
Never assume or fabricate a participant's position.`;
```

Rein defensiv — die Barrier verhindert das Problem, aber der Prompt reinforced es.

---

## Edge Cases & Handling

| Case                                          | Behavior                                                              |
| --------------------------------------------- | --------------------------------------------------------------------- |
| **Erste Nachricht im shared Thread**          | Barrier greift: ACK an ersten User, warte auf zweiten                 |
| **User schickt 2 Nachrichten hintereinander** | Zweite Nachricht bekommt auch ACK (immer noch nur 1 distinct sender)  |
| **Nur ein User antwortet (Timeout)**          | V1: Barrier bleibt aktiv. V2: Nach 10min Timeout-Handler              |
| **DEESCALATE_REWRITE Mode**                   | Barrier greift NICHT — Deeskalation muss sofort reagieren             |
| **Bilingual Flow**                            | Barrier greift genauso — `checkSharedBarrier` ist language-agnostic   |
| **Bootstrap Message vom Mediator**            | Ist `phase: 'final_answer'` → wird als Cutoff erkannt → Barrier aktiv |

---

## Sequenz-Diagramm: Vorher vs. Nachher

### VORHER (broken)

```
A: "Aufgaben"  →  LLM(sieht nur A)  →  "Beide wählen Aufgaben" ❌
B: "Ton"       →  LLM(sieht A+B)    →  "Beide wählen Ton" ❌
```

### NACHHER (fixed)

```
A: "Aufgaben"  →  Barrier: nur 1 Sender  →  ACK: "Danke, ich warte..."
B: "Ton"       →  Barrier: 2 Sender ✓    →  LLM(sieht A+B)  →  "Ihr habt verschiedene Themen: Aufgaben vs. Ton. Laut Regel nehmen wir Ton zuerst." ✅
```

---

## Implementierungs-Reihenfolge

### Phase 1: Core Fix (heute)

1. `shared-barrier.ts` erstellen
2. `barrier-ack.ts` erstellen
3. `index.ts` modifizieren — Barrier Gate einbauen
4. `context-builder.ts` modifizieren — ACKs filtern
5. `prompts/shared.ts` — Safety-Net-Zeile hinzufügen
6. `message-persistence.ts` — ggf. neue `persistBarrierAck` nutzen (oder direkt in barrier-ack.ts)

### Phase 2: Tests

7. Unit Test: `shared-barrier.test.ts` — Barrier-Logik (mock DB)
8. Integration Test: Simuliere A→ACK→B→Full-Response Sequenz

### Phase 3: Polish (optional)

9. Timeout-Handler: Scheduled Function prüft nach 10min ob Barrier stale ist
10. UI: Lade-Indikator wenn `barrier_active: true` zurückkommt
11. Monitoring: Sentry-Tag für Barrier-Events

---

## Dateien-Übersicht

| Datei                                           | Aktion  | LOC          |
| ----------------------------------------------- | ------- | ------------ |
| `supabase/functions/mediate/shared-barrier.ts`  | **NEU** | ~45          |
| `supabase/functions/mediate/barrier-ack.ts`     | **NEU** | ~50          |
| `supabase/functions/mediate/index.ts`           | MODIFY  | +20          |
| `supabase/functions/mediate/context-builder.ts` | MODIFY  | +5           |
| `supabase/functions/mediate/prompts/shared.ts`  | MODIFY  | +3           |
| **Gesamt**                                      |         | **~123 LOC** |

~123 Zeilen Code. Kein LLM-Prompt-Rewrite. Keine neuen DB-Tabellen. Keine neuen States. Keine Breaking Changes. Ein chirurgischer Fix, der das fundamentale Synchronisations-Problem in der Shared Bridge löst.

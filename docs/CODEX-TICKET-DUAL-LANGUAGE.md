# Codex-Ticket: Dual-Language Mediation (Option B)

## Ziel

Wenn zwei User unterschiedliche Sprachen sprechen, generiert Der Dritte im Shared Room
**zwei Mediator-Antworten** — eine pro User-Sprache, jeweils nur fuer den Ziel-User sichtbar.
Zusaetzlich koennen User eine On-Demand-Uebersetzung der Nachrichten des Partners anfordern.

Bei gleicher Sprache aendert sich NICHTS am bestehenden Verhalten.

## Betroffene Dateien

| Datei                                       | Aenderung                                                                                 |
| ------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `supabase/migrations/006_dual_language.sql` | ✅ Bereits geschrieben                                                                    |
| `supabase/functions/mediate/index.ts`       | Dual-Response-Logik, bilingual Prompts, lokalisierte Essenz-Labels, On-Demand-Translation |
| `src/hooks/useChatRoom.ts`                  | Optional: `target_user_id`-Filter im Realtime-Callback                                    |
| `src/lib/supabase.ts` oder Onboarding       | `syncProfileLanguage()` beim App-Start                                                    |

---

## Teil 1: Migration

**Datei:** `supabase/migrations/006_dual_language.sql` — ✅ bereits erstellt.

Neue Spalten:

- `profiles.language` (text, default 'de')
- `messages.target_user_id` (uuid, nullable, FK auf profiles)

RLS-Erweiterung: `(target_user_id IS NULL OR target_user_id = auth.uid())` als erster Filter.

---

## Teil 2: Edge Function — Neue Types und Helpers

### 2a. Neues Interface (nach Zeile 86, nach `EssenceRow`)

```typescript
interface ParticipantWithLanguage {
  user_id: string;
  role: 'participant_a' | 'participant_b';
  language: SupportedLanguage;
}
```

### 2b. Neue Funktionen (nach Zeile 111, nach `resolveLanguage`)

```typescript
async function getParticipantLanguages(
  adminClient: ReturnType<typeof createClient>,
  roomId: string,
): Promise<{ userA: ParticipantWithLanguage | null; userB: ParticipantWithLanguage | null }> {
  const { data } = await adminClient.from('room_participants').select('user_id, role, profiles!inner(language)').eq('room_id', roomId);

  if (!data?.length) return { userA: null, userB: null };

  const rows: ParticipantWithLanguage[] = (data as any[]).map((row) => ({
    user_id: row.user_id as string,
    role: row.role as 'participant_a' | 'participant_b',
    language: normalizeLanguage((row.profiles as any)?.language),
  }));

  return {
    userA: rows.find((r) => r.role === 'participant_a') ?? null,
    userB: rows.find((r) => r.role === 'participant_b') ?? null,
  };
}

function isBilingual(userA: ParticipantWithLanguage | null, userB: ParticipantWithLanguage | null): boolean {
  if (!userA || !userB) return false;
  return userA.language !== userB.language;
}

function extractRewrites(mediatorMessage: string): string[] | undefined {
  const matches = mediatorMessage.match(/"([^"]+)"/g);
  if (!matches) return undefined;
  return matches.slice(0, 2).map((m: string) => m.replace(/"/g, ''));
}
```

---

## Teil 3: Edge Function — Lokalisierte Essenz-Labels

### 3a. Neues Objekt (nach `LANGUAGE_LABELS`, nach Zeile 159)

```typescript
const ESSENCE_LABELS: Record<
  SupportedLanguage,
  {
    needs: string;
    summary: string;
    hotTopics: string;
    personA: string;
    personB: string;
  }
> = {
  de: {
    needs: 'Beduerfnisse',
    summary: 'Zusammenfassung',
    hotTopics: 'Brennpunkte',
    personA: 'ESSENZ PERSON A',
    personB: 'ESSENZ PERSON B',
  },
  en: { needs: 'Needs', summary: 'Summary', hotTopics: 'Key tensions', personA: 'ESSENCE PERSON A', personB: 'ESSENCE PERSON B' },
  es: { needs: 'Necesidades', summary: 'Resumen', hotTopics: 'Puntos clave', personA: 'ESENCIA PERSONA A', personB: 'ESENCIA PERSONA B' },
  fr: { needs: 'Besoins', summary: 'Resume', hotTopics: 'Points sensibles', personA: 'ESSENCE PERSONNE A', personB: 'ESSENCE PERSONNE B' },
  it: { needs: 'Bisogni', summary: 'Sintesi', hotTopics: 'Punti critici', personA: 'ESSENZA PERSONA A', personB: 'ESSENZA PERSONA B' },
  ru: {
    needs: 'Potrebnosti',
    summary: 'Obzor',
    hotTopics: 'Klyuchevye tochki',
    personA: 'ESSENCIYA PERSONA A',
    personB: 'ESSENCIYA PERSONA B',
  },
};
```

### 3b. `formatEssenceContext` erweitern — Zeile 633 ersetzen

**Vorher:**

```typescript
function formatEssenceContext(essenceJson: string, label: string): string {
```

**Nachher:**

```typescript
function formatEssenceContext(essenceJson: string, label: string, lang: SupportedLanguage = 'de'): string {
```

**Zeile 640 ersetzen:**

```typescript
// Vorher:
lines.push(`Beduerfnisse: ${needs}`);
// Nachher:
lines.push(`${ESSENCE_LABELS[lang].needs}: ${needs}`);
```

**Zeile 645 ersetzen:**

```typescript
// Vorher:
lines.push(`Zusammenfassung: ${summary}`);
// Nachher:
lines.push(`${ESSENCE_LABELS[lang].summary}: ${summary}`);
```

**Zeile 650 ersetzen:**

```typescript
// Vorher:
lines.push(`Brennpunkte: ${hotTopics}`);
// Nachher:
lines.push(`${ESSENCE_LABELS[lang].hotTopics}: ${hotTopics}`);
```

---

## Teil 4: Edge Function — Bilingual Prompts

### 4a. Neuer Prompt: Bilingual Shared Bridge (nach `buildDeescalateRewritePrompt`, nach Zeile 265)

```typescript
function buildBilingualSharedBridgePrompt(
  targetLang: SupportedLanguage,
  otherLang: SupportedLanguage,
  messageCount: number,
  lastModeWasDeescalate: boolean,
): string {
  const identity = buildSystemIdentity(targetLang);
  const targetName = LANGUAGE_LABELS[targetLang].name;
  const otherName = LANGUAGE_LABELS[otherLang].name;

  const bilingualContext = `
SPRACHKONTEXT: Die beiden Personen sprechen unterschiedliche Sprachen.
Eine Person schreibt auf ${otherName}, die andere auf ${targetName}.
Du antwortest jetzt auf ${targetName}.

Wenn die andere Person etwas in ${otherName} geschrieben hat:
- Uebersetze NICHT woertlich.
- Fasse den emotionalen Kern in ${targetName} zusammen.
- Bewahre den Ton: wenn die Person vorsichtig formuliert hat, bleibe vorsichtig. Wenn sie direkt war, bleibe direkt.
- Du bist Mediator UND kultureller Uebersetzer.`;

  if (lastModeWasDeescalate) {
    return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
${bilingualContext}

KONTEXT: Gerade gab es eine Eskalation, die entschaerft wurde.

Deine Aufgabe jetzt:
1. Kurz anerkennen, dass etwas Schwieriges passiert ist - ohne Schuldzuweisung
2. Den emotionalen Kern der letzten Nachricht(en) der anderen Person zusammenfassen
3. Einen konkreten naechsten Gespraechsschritt vorschlagen

Kurz und warm. Maximal 120 Woerter.
Absolute Neutralitaet.`;
  }

  if (messageCount <= 4) {
    return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Du hast Zugang zu den Essenzen (nicht Rohtexten!) beider privater Raeume.
Du zitierst NIEMALS woertlich aus den privaten Raeumen.
${bilingualContext}

Deine Aufgabe:
1. Das gemeinsame Thema benennen
2. Was einer Person wichtig ist (neutral, aus der Essenz)
3. Was der anderen Person wichtig ist (neutral, aus der Essenz)
4. Ueberschneidungen hervorheben
5. 2 Gespraechseinstiege vorschlagen

Wenn die andere Person in ${otherName} geschrieben hat, fasse zusammen was sie gesagt hat.
Absolute Neutralitaet. Maximal 150 Woerter.`;
  }

  return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Das Gespraech ist bereits im Gang.
${bilingualContext}

Deine Aufgabe:
- Begleite das Gespraech. Greife nur ein, wenn es hilfreich ist.
- Wenn die andere Person etwas gesagt hat, fasse den Kern kurz zusammen.
- Wenn beide sich annaehern: Benenne das kurz und klar.
- Wenn sich ein konkreter naechster Schritt abzeichnet: Hilf, ihn festzuhalten.

Absolute Neutralitaet. Maximal 120 Woerter.`;
}
```

### 4b. Neuer Prompt: Bilingual Deescalate (direkt danach)

```typescript
function buildBilingualDeescalatePrompt(targetLang: SupportedLanguage, sourceLang: SupportedLanguage): string {
  const targetName = LANGUAGE_LABELS[targetLang].name;
  const sourceName = LANGUAGE_LABELS[sourceLang].name;

  return `${buildSystemIdentity(targetLang)}

Eine Person hat etwas auf ${sourceName} geschrieben, das eskalierend wirken koennte.
Bewahre den KERN der Aussage. Entferne Vorwuerfe und Verallgemeinerungen.
Verwandle in Ich-Botschaften auf ${targetName}.
Maximal 2 Varianten anbieten.
Kein Urteil ueber die urspruengliche Nachricht. Maximal 80 Woerter.`;
}
```

### 4c. Neuer Prompt: On-Demand Uebersetzung (direkt danach)

```typescript
function buildTranslationPrompt(targetLang: SupportedLanguage): string {
  const targetName = LANGUAGE_LABELS[targetLang].name;

  return `${buildSystemIdentity(targetLang)}

Dir wird eine Nachricht gezeigt, die eine Person in einem Konfliktgespraech geschrieben hat.
Uebersetze sie nach ${targetName}.

Regeln:
- Bewahre den emotionalen Ton. Wenn die Person vorsichtig formuliert hat, bleibe vorsichtig.
- Uebersetze NICHT woertlich Wort-fuer-Wort, sondern vermittle, was die Person ausdruecken wollte.
- Keine Kommentare, keine Ergaenzungen. Nur die Uebersetzung.
- Maximal so lang wie das Original.`;
}
```

---

## Teil 5: Edge Function — Hauptlogik ersetzen (Zeile 864-1053)

Der gesamte Block ab "Modus bestimmen" (Zeile 864) bis zum `return jsonResponse` (Zeile 1053) wird ersetzt. Das ist der Kern der Aenderung.

### Ersetze Zeile 864-1053 komplett mit:

```typescript
// Modus bestimmen
let mode: MediationMode = 'PRIVATE_CLARIFY';
if (scope === 'shared' && isEscalating) {
  mode = 'DEESCALATE_REWRITE';
} else if (scope === 'shared') {
  mode = 'SHARED_BRIDGE';
}

const sharedMessageCount = recentMessageRows.length;

const conversationMessages = [...recentMessageRows].reverse().map((m) => ({
  role: m.sender_type === 'user' ? 'user' : 'assistant',
  content: m.content,
}));

// ---- Sprachen beider Teilnehmer laden ----
let participantLangs: { userA: ParticipantWithLanguage | null; userB: ParticipantWithLanguage | null } = { userA: null, userB: null };

if (scope === 'shared') {
  participantLangs = await getParticipantLanguages(adminClient, room_id);
}

const bilingual = scope === 'shared' && isBilingual(participantLangs.userA, participantLangs.userB);

const currentParticipant =
  participantLangs.userA?.user_id === user.id
    ? participantLangs.userA
    : participantLangs.userB?.user_id === user.id
      ? participantLangs.userB
      : null;

const otherParticipant = currentParticipant === participantLangs.userA ? participantLangs.userB : participantLangs.userA;

// ---- Essenz-Kontext fuer Shared Bridge ----
if (mode === 'SHARED_BRIDGE') {
  const { data: participants } = await adminClient.from('room_participants').select('user_id, role').eq('room_id', room_id);

  const { data: essences } = await adminClient.from('essences').select('*').eq('room_id', room_id).order('version', { ascending: false });

  if (essences?.length && participants?.length) {
    const participantRows = participants as RoomParticipantRow[];
    const essenceRows = essences as EssenceRow[];

    const userA = participantRows.find((p) => p.role === 'participant_a');
    const userB = participantRows.find((p) => p.role === 'participant_b');

    const essA = essenceRows.filter((e) => e.user_id === userA?.user_id);
    const essB = essenceRows.filter((e) => e.user_id === userB?.user_id);

    const essLabelA = ESSENCE_LABELS[language].personA;
    const essLabelB = ESSENCE_LABELS[language].personB;

    const essenceContext = [
      essA.length ? formatEssenceContext(essA[0].content, essLabelA, language) : '',
      essB.length ? formatEssenceContext(essB[0].content, essLabelB, language) : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    if (essenceContext) {
      conversationMessages.unshift({
        role: 'user',
        content: `[ESSENZ-KONTEXT]\n${essenceContext}`,
      });
      conversationMessages.splice(1, 0, {
        role: 'assistant',
        content: LANGUAGE_LABELS[language].acknowledge,
      });
    }
  }
}

// Aktuelle Nachricht anfuegen
conversationMessages.push({ role: 'user', content: message });

// ================================================================
// SINGLE-LANGUAGE PATH (Private Room oder Shared Room gleiche Sprache)
// ================================================================
if (!bilingual) {
  const systemPrompt =
    mode === 'PRIVATE_CLARIFY'
      ? buildPrivateClarifyPrompt(language)
      : mode === 'SHARED_BRIDGE'
        ? buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate)
        : buildDeescalateRewritePrompt(language);

  let mediatorMessage = await callLLM(
    systemPrompt,
    conversationMessages,
    mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5,
    mode === 'DEESCALATE_REWRITE' ? 200 : 400,
  );

  // Output Validation
  for (const pattern of FORBIDDEN_OUTPUT) {
    if (pattern.test(mediatorMessage)) {
      console.warn(`Output-Regelbruch: ${pattern.source}`);
      mediatorMessage = await callLLM(
        systemPrompt + '\n\nWICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.',
        conversationMessages,
        0.2,
        400,
      );
      break;
    }
  }

  // Nachricht speichern (ohne target_user_id → fuer beide sichtbar)
  await adminClient.from('messages').insert({
    thread_id,
    sender_type: 'mediator',
    content: mediatorMessage,
    metadata: { mode },
  });

  // Essenz-Extraktion (privater Raum, 4+ Nachrichten)
  if (mode === 'PRIVATE_CLARIFY' && recentMessageRows.length >= 4) {
    try {
      const userMsgs = recentMessageRows
        .filter((row) => row.sender_type === 'user')
        .map((m) => m.content)
        .join('\n---\n');

      const essenceJson = await callLLM(buildEssenceExtractionPrompt(language), [{ role: 'user', content: userMsgs }], 0.2, 300);
      const parsed = JSON.parse(essenceJson);

      for (const kind of ['needs', 'summary', 'hot_topics'] as const) {
        const value = asNonEmptyString(parsed[kind]);
        if (value) {
          await insertEssenceVersioned(adminClient, room_id, kind, value, user.id);
        }
      }
    } catch (e) {
      console.error('Essence extraction failed:', e);
    }
  }

  // Shared-Essenzen aktualisieren
  if (scope === 'shared' && recentMessageRows.length >= 2) {
    try {
      const sharedInput = [
        ...[...recentMessageRows]
          .reverse()
          .slice(-8)
          .map((row) => `${row.sender_type === 'user' ? 'Person' : 'Der Dritte'}: ${row.content}`),
        `Person: ${message}`,
        `Der Dritte: ${mediatorMessage}`,
        mode === 'DEESCALATE_REWRITE'
          ? 'Hinweis: Es gab Eskalationsanzeichen. Formuliere den Brueckentext bewusst deeskalierend.'
          : 'Hinweis: Formuliere den Brueckentext neutral und strukturiert.',
      ].join('\n---\n');

      const sharedEssenceJson = await callLLM(
        buildSharedEssenceExtractionPrompt(language),
        [{ role: 'user', content: sharedInput }],
        0.2,
        250,
      );
      const sharedPayload = parseSharedEssencePayload(sharedEssenceJson);

      if (sharedPayload?.agreements) {
        await insertEssenceVersioned(adminClient, room_id, 'agreements', sharedPayload.agreements, null);
      }
      if (sharedPayload?.bridge) {
        await insertEssenceVersioned(adminClient, room_id, 'bridge', sharedPayload.bridge, null);
      }
    } catch (error) {
      console.error('Shared essence extraction failed:', error);
    }
  }

  // Post-Conflict Summary
  if (scope === 'shared' && mode === 'DEESCALATE_REWRITE') {
    try {
      const summaryInput = [
        ...[...recentMessageRows]
          .reverse()
          .slice(-8)
          .map((row) => `${row.sender_type === 'user' ? 'Person' : 'Der Dritte'}: ${row.content}`),
        `Person: ${message}`,
        `Der Dritte: ${mediatorMessage}`,
      ].join('\n---\n');

      const summaryJson = await callLLM(buildPostConflictSummaryPrompt(language), [{ role: 'user', content: summaryInput }], 0.2, 220);
      const postConflictSummary = parsePostConflictSummaryPayload(summaryJson);

      if (postConflictSummary) {
        await insertEssenceVersioned(adminClient, room_id, 'post_conflict_summary', postConflictSummary, null);
      }
    } catch (error) {
      console.error('Post-conflict summary extraction failed:', error);
    }
  }

  return jsonResponse(req, {
    mediator_message: mediatorMessage,
    suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(mediatorMessage) : undefined,
  });
}

// ================================================================
// BILINGUAL DUAL-RESPONSE PATH (Shared Room, verschiedene Sprachen)
// ================================================================
const langCurrent = currentParticipant?.language ?? language;
const langOther = otherParticipant?.language ?? language;

// System-Prompts fuer beide User
const promptCurrent =
  mode === 'DEESCALATE_REWRITE'
    ? buildBilingualDeescalatePrompt(langCurrent, langCurrent)
    : buildBilingualSharedBridgePrompt(langCurrent, langOther, sharedMessageCount, lastModeWasDeescalate);

const promptOther =
  mode === 'DEESCALATE_REWRITE'
    ? buildBilingualDeescalatePrompt(langOther, langCurrent)
    : buildBilingualSharedBridgePrompt(langOther, langCurrent, sharedMessageCount, lastModeWasDeescalate);

const temperature = mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
const maxTokens = mode === 'DEESCALATE_REWRITE' ? 200 : 400;

// Parallel: Beide Antworten generieren
const [responseCurrent, responseOther] = await Promise.all([
  callLLM(promptCurrent, conversationMessages, temperature, maxTokens),
  callLLM(promptOther, conversationMessages, temperature, maxTokens),
]);

// Output Validation fuer beide
let validatedCurrent = responseCurrent;
let validatedOther = responseOther;

for (const pattern of FORBIDDEN_OUTPUT) {
  if (pattern.test(validatedCurrent)) {
    console.warn(`Output-Regelbruch (current): ${pattern.source}`);
    validatedCurrent = await callLLM(
      promptCurrent + '\n\nWICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.',
      conversationMessages,
      0.2,
      400,
    );
    break;
  }
}

for (const pattern of FORBIDDEN_OUTPUT) {
  if (pattern.test(validatedOther)) {
    console.warn(`Output-Regelbruch (other): ${pattern.source}`);
    validatedOther = await callLLM(
      promptOther + '\n\nWICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.',
      conversationMessages,
      0.2,
      400,
    );
    break;
  }
}

// Zwei Nachrichten speichern — jeweils nur fuer einen User sichtbar
await adminClient.from('messages').insert([
  {
    thread_id,
    sender_type: 'mediator',
    content: validatedCurrent,
    target_user_id: currentParticipant?.user_id ?? null,
    metadata: { mode, language: langCurrent, bilingual: true },
  },
  {
    thread_id,
    sender_type: 'mediator',
    content: validatedOther,
    target_user_id: otherParticipant?.user_id ?? null,
    metadata: { mode, language: langOther, bilingual: true },
  },
]);

// Shared-Essenzen (in Englisch als Referenzsprache bei bilingual)
if (recentMessageRows.length >= 2) {
  try {
    const sharedInput = [
      ...[...recentMessageRows]
        .reverse()
        .slice(-8)
        .map((row) => `${row.sender_type === 'user' ? 'Person' : 'Der Dritte'}: ${row.content}`),
      `Person: ${message}`,
      `Der Dritte: ${validatedCurrent}`,
      mode === 'DEESCALATE_REWRITE'
        ? 'Hinweis: Es gab Eskalationsanzeichen. Formuliere den Brueckentext bewusst deeskalierend.'
        : 'Hinweis: Formuliere den Brueckentext neutral und strukturiert.',
    ].join('\n---\n');

    const sharedEssenceJson = await callLLM(buildSharedEssenceExtractionPrompt('en'), [{ role: 'user', content: sharedInput }], 0.2, 250);
    const sharedPayload = parseSharedEssencePayload(sharedEssenceJson);

    if (sharedPayload?.agreements) {
      await insertEssenceVersioned(adminClient, room_id, 'agreements', sharedPayload.agreements, null);
    }
    if (sharedPayload?.bridge) {
      await insertEssenceVersioned(adminClient, room_id, 'bridge', sharedPayload.bridge, null);
    }
  } catch (error) {
    console.error('Shared essence extraction (bilingual) failed:', error);
  }
}

// Post-Conflict Summary (bilingual → Englisch als Referenz)
if (mode === 'DEESCALATE_REWRITE') {
  try {
    const summaryInput = [
      ...[...recentMessageRows]
        .reverse()
        .slice(-8)
        .map((row) => `${row.sender_type === 'user' ? 'Person' : 'Der Dritte'}: ${row.content}`),
      `Person: ${message}`,
      `Der Dritte: ${validatedCurrent}`,
    ].join('\n---\n');

    const summaryJson = await callLLM(buildPostConflictSummaryPrompt('en'), [{ role: 'user', content: summaryInput }], 0.2, 220);
    const postConflictSummary = parsePostConflictSummaryPayload(summaryJson);

    if (postConflictSummary) {
      await insertEssenceVersioned(adminClient, room_id, 'post_conflict_summary', postConflictSummary, null);
    }
  } catch (error) {
    console.error('Post-conflict summary (bilingual) failed:', error);
  }
}

// Dem Absender seine Antwort zurueckgeben
return jsonResponse(req, {
  mediator_message: validatedCurrent,
  suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(validatedCurrent) : undefined,
  bilingual: true,
});
```

---

## Teil 6: On-Demand Uebersetzung — Neuer Endpoint-Zweig

Die Edge Function bekommt einen neuen optionalen Request-Typ. Am Anfang des Handlers
(nach der Berechtingungspruefung, Zeile 819) einen neuen Zweig einfuegen:

### 6a. Request-Type erweitern (Zeile 63-69)

**Vorher:**

```typescript
interface MediationRequestBody {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
  language?: string;
}
```

**Nachher:**

```typescript
interface MediationRequestBody {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
  language?: string;
  action?: 'mediate' | 'translate';
  message_id?: string;
}
```

### 6b. Translation-Handler (nach Zeile 821, nach `if (!participant)` Block)

```typescript
// ---- On-Demand Uebersetzung ----
const action = ((await req.clone().json()) as any).action || 'mediate';
const messageIdToTranslate = ((await req.clone().json()) as any).message_id;

if (action === 'translate' && messageIdToTranslate) {
  // Nachricht laden
  const { data: msgToTranslate } = await adminClient
    .from('messages')
    .select('content, sender_user_id')
    .eq('id', messageIdToTranslate)
    .single();

  if (!msgToTranslate) {
    return jsonResponse(req, { error: 'Nachricht nicht gefunden' }, 404);
  }

  // Eigene Nachrichten brauchen keine Uebersetzung
  if (msgToTranslate.sender_user_id === user.id) {
    return jsonResponse(req, { error: 'Eigene Nachricht' }, 400);
  }

  const translationPrompt = buildTranslationPrompt(language);
  const translated = await callLLM(translationPrompt, [{ role: 'user', content: msgToTranslate.content }], 0.2, 400);

  // Uebersetzung als gezielte Mediator-Nachricht speichern
  await adminClient.from('messages').insert({
    thread_id,
    sender_type: 'mediator',
    content: translated,
    target_user_id: user.id,
    metadata: { is_translation: true, source_message_id: messageIdToTranslate },
  });

  return jsonResponse(req, {
    translation: translated,
    source_message_id: messageIdToTranslate,
  });
}
```

**Hinweis:** Der `req.clone().json()` Call ist noetig, weil `req.json()` weiter oben (Zeile 782) den Body schon konsumiert hat. Alternative: Das ganze Body-Parsing einmal machen und `action` + `message_id` dort mit rausholen. Die sauberere Variante:

**Zeile 782 aendern:**

```typescript
// Vorher:
const { room_id, thread_id, message, scope, language: preferredLanguage } = (await req.json()) as Partial<MediationRequestBody>;

// Nachher:
const body = (await req.json()) as Partial<MediationRequestBody>;
const { room_id, thread_id, message, scope, language: preferredLanguage, action = 'mediate', message_id: messageIdToTranslate } = body;
```

Dann faellt der `req.clone()` Workaround weg und der Translation-Block nutzt einfach `action` und `messageIdToTranslate`.

---

## Teil 7: Client — `syncProfileLanguage`

### In `src/lib/supabase.ts` oder beim Onboarding:

```typescript
import * as Localization from 'expo-localization';

const SUPPORTED_LANGUAGES = ['de', 'en', 'es', 'fr', 'it', 'ru'] as const;

export async function syncProfileLanguage(): Promise<void> {
  const deviceLang = Localization.locale.split('-')[0];
  const lang = SUPPORTED_LANGUAGES.includes(deviceLang as any) ? deviceLang : 'de';

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  // Nur updaten wenn noetig
  const { data: profile } = await supabase.from('profiles').select('language').eq('id', user.id).single();

  if (profile && profile.language !== lang) {
    await supabase.from('profiles').update({ language: lang }).eq('id', user.id);
  }
}
```

Aufruf: In `App.tsx` nach erfolgreichem Auth-Check, einmal pro App-Start.

---

## Teil 8: Client — Realtime `target_user_id` Filter

In `src/hooks/useChatRoom.ts`, im Realtime-Callback:

```typescript
// Bestehender Callback ergaenzen:
.on('postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'messages', filter: `thread_id=eq.${threadId}` },
  (payload) => {
    const msg = payload.new as any;
    // Bilingual-Filter: Nachrichten mit target_user_id nur anzeigen wenn an mich
    if (msg.target_user_id && msg.target_user_id !== currentUserId) {
      return;
    }
    // ... bestehende Logik ...
  }
)
```

**Hinweis:** Wenn Supabase Realtime mit RLS laeuft (Standard), filtert die DB das schon.
Dieser Client-Filter ist eine Defense-in-Depth-Massnahme fuer den Fall, dass Realtime
ohne RLS konfiguriert ist.

---

## Teil 9: Client — "Was hat er/sie gesagt?" Button

### In `SharedRoomScreen.tsx`, in der Message-Bubble:

```typescript
// Pruefen ob Nachricht fremdsprachig ist (sender_user_id != currentUserId und sender_type == 'user')
const isForeignMessage = msg.sender_type === 'user' && msg.sender_user_id !== currentUserId;

// Translation-State pro Nachricht
const [translationLoading, setTranslationLoading] = useState<Record<string, boolean>>({});
const [translations, setTranslations] = useState<Record<string, string>>({});

async function requestTranslation(messageId: string) {
  setTranslationLoading((prev) => ({ ...prev, [messageId]: true }));
  try {
    const { data } = await supabase.functions.invoke('mediate', {
      body: {
        room_id: roomId,
        thread_id: threadId,
        message: '', // nicht relevant fuer translate
        scope: 'shared',
        action: 'translate',
        message_id: messageId,
      },
    });
    if (data?.translation) {
      setTranslations((prev) => ({ ...prev, [messageId]: data.translation }));
    }
  } finally {
    setTranslationLoading((prev) => ({ ...prev, [messageId]: false }));
  }
}
```

**UI-Element (unter der fremdsprachigen Message-Bubble):**

```tsx
{
  isForeignMessage && !translations[msg.id] && (
    <TouchableOpacity onPress={() => requestTranslation(msg.id)} disabled={translationLoading[msg.id]} style={styles.translateButton}>
      <Text style={styles.translateButtonText}>{translationLoading[msg.id] ? t('chat.translating') : t('chat.whatDidTheySay')}</Text>
    </TouchableOpacity>
  );
}

{
  translations[msg.id] && (
    <View style={styles.translationBubble}>
      <Text style={styles.translationLabel}>{t('chat.translation')}</Text>
      <Text style={styles.translationText}>{translations[msg.id]}</Text>
    </View>
  );
}
```

### i18n Keys (in allen 6 Sprachen, Beispiel DE + EN):

```json
// de.json
"chat": {
  "whatDidTheySay": "Was hat er/sie gesagt?",
  "translating": "Wird uebersetzt...",
  "translation": "Uebersetzung"
}

// en.json
"chat": {
  "whatDidTheySay": "What did they say?",
  "translating": "Translating...",
  "translation": "Translation"
}
```

---

## Zusammenfassung: Was jeder User sieht

| Was passiert                     | Lisa (DE) sieht                                | James (EN) sieht                               |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| Lisa schreibt DE                 | Eigene Nachricht                               | Original (DE) + "What did she say?" Button     |
| Mediator antwortet               | Mediator auf DE (target: Lisa)                 | Mediator auf EN (target: James)                |
| James schreibt EN                | Original (EN) + "Was hat er gesagt?" Button    | Eigene Nachricht                               |
| Mediator antwortet               | Mediator auf DE (target: Lisa)                 | Mediator auf EN (target: James)                |
| Lisa klickt "Was hat er gesagt?" | Uebersetzung klappt unter der EN-Nachricht auf | —                                              |
| James klickt "What did she say?" | —                                              | Uebersetzung klappt unter der DE-Nachricht auf |

---

## Implementierungs-Reihenfolge

1. **Migration 006** anwenden (`profiles.language`, `messages.target_user_id`, RLS)
2. **Types + Helpers** einfuegen (`ParticipantWithLanguage`, `getParticipantLanguages`, `isBilingual`, `extractRewrites`)
3. **ESSENCE_LABELS** + lokalisiertes `formatEssenceContext` aendern
4. **Bilingual Prompts** einfuegen (3 neue Funktionen)
5. **Body-Parsing** erweitern (`action`, `message_id`)
6. **Translation-Handler** einfuegen
7. **Hauptlogik** ersetzen (Single-Language + Bilingual Dual-Response)
8. **Client: `syncProfileLanguage`** bei App-Start
9. **Client: Realtime-Filter** fuer `target_user_id`
10. **Client: Translate-Button** in SharedRoomScreen
11. **i18n Keys** fuer 6 Sprachen

## Breaking Changes: Keine

- Single-Language-Raeume: `bilingual === false` → exakt gleicher Pfad wie bisher
- Bestehende Messages ohne `target_user_id`: `NULL` → sichtbar fuer alle (wie bisher)
- API-Response: Neues optionales Feld `bilingual: true` — aeltere Clients ignorieren es
- Neues optionales Request-Feld `action` — Default ist `'mediate'`, bisheriges Verhalten

## LLM-Kosten

- Single-Language: **Keine Aenderung**
- Bilingual Shared Room: **~2x** pro Nachricht (zwei Mediator-Antworten parallel)
- On-Demand Translation: **1x** pro Uebersetzungs-Request (nur auf Button-Klick)
- Bilingual Essenz-Extraktion: Gleich (1x, in Englisch als Referenzsprache)

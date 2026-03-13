# Codex-Ticket: i18n Final — Letzte deutsche Strings lokalisieren

## Ziel

Alle verbleibenden hardcoded deutschen Strings in der Edge Function lokalisieren:

- **API-Fehlermeldungen** (user-facing) → alle 6 Sprachen
- **LLM-Kontext-Strings** (nur LLM sieht sie) → DE/EN Split via `isGermanLanguage()`
- **Forbidden-Output-Retry** → DE/EN Split

Nach diesem Ticket gibt es KEINE hardcoded deutschen Strings mehr ausserhalb des `isGermanLanguage()`-Guards.

## Betroffene Datei

`supabase/functions/mediate/index.ts`

---

## Teil 1: ERROR_MESSAGES Objekt (6 Sprachen)

### Neues Objekt (nach `ESSENCE_LABELS`, nach Zeile 293)

```typescript
const ERROR_MESSAGES: Record<
  SupportedLanguage,
  {
    originNotAllowed: string;
    notAuthenticated: string;
    invalidSession: string;
    missingParams: string;
    invalidAction: string;
    noAccess: string;
    translationSharedOnly: string;
    messageIdMissing: string;
    messageNotFound: string;
    userMessagesOnly: string;
    ownMessage: string;
    tooManyRequests: string;
    internalError: string;
    internalErrorMessage: string;
  }
> = {
  de: {
    originNotAllowed: 'Origin nicht erlaubt',
    notAuthenticated: 'Nicht authentifiziert',
    invalidSession: 'Ungueltige Sitzung',
    missingParams: 'Fehlende Parameter',
    invalidAction: 'Ungueltige Aktion',
    noAccess: 'Kein Zugriff',
    translationSharedOnly: 'Uebersetzung nur im gemeinsamen Raum',
    messageIdMissing: 'message_id fehlt',
    messageNotFound: 'Nachricht nicht gefunden',
    userMessagesOnly: 'Nur User-Nachrichten sind uebersetzbar',
    ownMessage: 'Eigene Nachricht',
    tooManyRequests: 'Zu viele Anfragen',
    internalError: 'Interner Fehler',
    internalErrorMessage: 'Entschuldige, ich konnte gerade nicht antworten. Versuch es bitte gleich noch einmal.',
  },
  en: {
    originNotAllowed: 'Origin not allowed',
    notAuthenticated: 'Not authenticated',
    invalidSession: 'Invalid session',
    missingParams: 'Missing parameters',
    invalidAction: 'Invalid action',
    noAccess: 'Access denied',
    translationSharedOnly: 'Translation is only available in the shared room',
    messageIdMissing: 'message_id is required',
    messageNotFound: 'Message not found',
    userMessagesOnly: 'Only user messages can be translated',
    ownMessage: 'Cannot translate own message',
    tooManyRequests: 'Too many requests',
    internalError: 'Internal error',
    internalErrorMessage: 'Sorry, I could not respond just now. Please try again in a moment.',
  },
  es: {
    originNotAllowed: 'Origen no permitido',
    notAuthenticated: 'No autenticado',
    invalidSession: 'Sesion no valida',
    missingParams: 'Faltan parametros',
    invalidAction: 'Accion no valida',
    noAccess: 'Sin acceso',
    translationSharedOnly: 'La traduccion solo esta disponible en la sala compartida',
    messageIdMissing: 'Falta message_id',
    messageNotFound: 'Mensaje no encontrado',
    userMessagesOnly: 'Solo se pueden traducir mensajes de usuarios',
    ownMessage: 'No se puede traducir el propio mensaje',
    tooManyRequests: 'Demasiadas solicitudes',
    internalError: 'Error interno',
    internalErrorMessage: 'Disculpa, no pude responder ahora. Intentalo de nuevo en un momento.',
  },
  fr: {
    originNotAllowed: 'Origine non autorisee',
    notAuthenticated: 'Non authentifie',
    invalidSession: 'Session non valide',
    missingParams: 'Parametres manquants',
    invalidAction: 'Action non valide',
    noAccess: 'Acces refuse',
    translationSharedOnly: 'La traduction est disponible uniquement dans la salle partagee',
    messageIdMissing: 'message_id est requis',
    messageNotFound: 'Message non trouve',
    userMessagesOnly: 'Seuls les messages des utilisateurs peuvent etre traduits',
    ownMessage: 'Impossible de traduire son propre message',
    tooManyRequests: 'Trop de requetes',
    internalError: 'Erreur interne',
    internalErrorMessage: "Desole, je n'ai pas pu repondre. Reessaie dans un instant.",
  },
  it: {
    originNotAllowed: 'Origine non consentita',
    notAuthenticated: 'Non autenticato',
    invalidSession: 'Sessione non valida',
    missingParams: 'Parametri mancanti',
    invalidAction: 'Azione non valida',
    noAccess: 'Accesso negato',
    translationSharedOnly: 'La traduzione e disponibile solo nella stanza condivisa',
    messageIdMissing: 'message_id mancante',
    messageNotFound: 'Messaggio non trovato',
    userMessagesOnly: 'Solo i messaggi degli utenti possono essere tradotti',
    ownMessage: 'Non puoi tradurre il tuo messaggio',
    tooManyRequests: 'Troppe richieste',
    internalError: 'Errore interno',
    internalErrorMessage: 'Scusa, non sono riuscito a rispondere. Riprova tra poco.',
  },
  ru: {
    originNotAllowed: 'Istochnik ne razreshen',
    notAuthenticated: 'Ne autentifitsirovan',
    invalidSession: 'Nedeystvitelnaya sessiya',
    missingParams: 'Otsutstvuyut parametry',
    invalidAction: 'Nedopustimoe deystvie',
    noAccess: 'Net dostupa',
    translationSharedOnly: 'Perevod dostupen tolko v obshchey komnate',
    messageIdMissing: 'Trebuetsya message_id',
    messageNotFound: 'Soobshchenie ne naydeno',
    userMessagesOnly: 'Mozhno perevodit tolko soobshcheniya polzovateley',
    ownMessage: 'Nelzya perevesti svoe soobshchenie',
    tooManyRequests: 'Slishkom mnogo zaprosov',
    internalError: 'Vnutrennyaya oshibka',
    internalErrorMessage: 'Izvini, ya ne smog otvetit. Poprobuy snova cherez minutu.',
  },
};
```

**Hinweis:** `language` ist bei einigen Error-Stellen noch nicht resolved (z.B. Z.1135 CORS-Error, Z.1148 Auth-Error). Dort `'de'` als Fallback verwenden, da die Sprache noch unbekannt ist.

---

## Teil 2: Error-Messages ersetzen

### 2a. CORS-Fehler (Zeile 1135 + 1142) — Sprache unbekannt, Default 'de'

Hier koennen wir nichts aendern — `language` ist noch nicht geparst. Bleibt deutsch. **Keine Aenderung noetig** (sieht kein User, nur API-Caller).

### 2b. Auth-Fehler (Zeile 1148) — Sprache unbekannt

Gleich: `language` noch nicht verfuegbar. **Keine Aenderung noetig.**

### 2c. Session-Fehler (Zeile 1169)

Sprache noch nicht verfuegbar (Body noch nicht geparst). **Keine Aenderung noetig.**

### 2d. Fehlende Parameter (Zeile 1178)

`language` ist ab hier verfuegbar!

```typescript
// Vorher:
return jsonResponse(req, { error: 'Fehlende Parameter' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].missingParams }, 400);
```

### 2e. Ungueltige Aktion (Zeile 1182)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Ungueltige Aktion' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].invalidAction }, 400);
```

### 2f. Fehlende Parameter bei mediate (Zeile 1189)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Fehlende Parameter' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].missingParams }, 400);
```

### 2g. Rate Limit (Zeile 1196)

`mediator_message` ist bereits lokalisiert (6 Sprachen). Nur den `error`-Key ersetzen:

```typescript
// Vorher:
error: 'Zu viele Anfragen',
// Nachher:
error: ERROR_MESSAGES[language].tooManyRequests,
```

### 2h. Kein Zugriff (Zeile 1223)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Kein Zugriff' }, 403);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
```

### 2i. Translation: nur shared (Zeile 1228)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Uebersetzung nur im gemeinsamen Raum' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].translationSharedOnly }, 400);
```

### 2j. Translation: message_id fehlt (Zeile 1232)

```typescript
// Vorher:
return jsonResponse(req, { error: 'message_id fehlt' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].messageIdMissing }, 400);
```

### 2k. Translation: Nachricht nicht gefunden (Zeile 1248)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Nachricht nicht gefunden' }, 404);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].messageNotFound }, 404);
```

### 2l. Translation: Nur User-Nachrichten (Zeile 1252)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Nur User-Nachrichten sind uebersetzbar' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].userMessagesOnly }, 400);
```

### 2m. Translation: Eigene Nachricht (Zeile 1256)

```typescript
// Vorher:
return jsonResponse(req, { error: 'Eigene Nachricht' }, 400);
// Nachher:
return jsonResponse(req, { error: ERROR_MESSAGES[language].ownMessage }, 400);
```

### 2n. 500 Error (Zeile 1662-1667)

Hier ist `language` im Scope (im try-Block definiert). Aber im catch ist es moeglicherweise nicht verfuegbar (wenn der Fehler VOR dem Body-Parsing passiert).

**Sichere Loesung:** Variable vor dem try-Block initialisieren:

```typescript
// Zeile 1140, VOR dem try-Block:
let language: SupportedLanguage = 'de';

// Zeile 1175 aendern (im try-Block):
// Vorher:
const language = resolveLanguage(preferredLanguage, req);
// Nachher:
language = resolveLanguage(preferredLanguage, req);

// Zeile 1665-1666 ersetzen:
// Vorher:
error: 'Interner Fehler',
mediator_message: 'Entschuldige, ich konnte gerade nicht antworten. Versuch es bitte gleich noch einmal.',
// Nachher:
error: ERROR_MESSAGES[language].internalError,
mediator_message: ERROR_MESSAGES[language].internalErrorMessage,
```

---

## Teil 3: LLM-Kontext-Strings (DE/EN Split)

### 3a. Forbidden-Output-Retry (Zeile 1432, 1560, 1569)

Neuer Helper (nach `isGermanLanguage`, Zeile 349):

```typescript
function forbiddenOutputRetryNotice(language: SupportedLanguage): string {
  return isGermanLanguage(language)
    ? 'WICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.'
    : 'IMPORTANT: No diagnoses, no blame assignment, no judgment.';
}
```

**Zeile 1432 ersetzen:**

```typescript
// Vorher:
`${systemPrompt}\n\nWICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.`,
// Nachher:
`${systemPrompt}\n\n${forbiddenOutputRetryNotice(language)}`,
```

**Zeile 1560 ersetzen:**

```typescript
// Vorher:
`${promptCurrent}\n\nWICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.`,
// Nachher:
`${promptCurrent}\n\n${forbiddenOutputRetryNotice(langCurrent)}`,
```

**Zeile 1573 ersetzen:**

```typescript
// Vorher:
`${promptOther}\n\nWICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.`,
// Nachher:
`${promptOther}\n\n${forbiddenOutputRetryNotice(langOther)}`,
```

### 3b. Shared-Essence-Input Labels (Zeile 1471-1480, 1505-1511, 1601-1610, 1635-1641)

Neuer Helper (nach `forbiddenOutputRetryNotice`):

```typescript
function essenceInputLabel(senderType: 'user' | 'mediator', language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return senderType === 'user' ? 'Person' : 'Der Dritte';
  }
  return senderType === 'user' ? 'Person' : 'The Third';
}

function essenceHint(mode: MediationMode, language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return mode === 'DEESCALATE_REWRITE'
      ? 'Hinweis: Es gab Eskalationsanzeichen. Formuliere den Brueckentext bewusst deeskalierend.'
      : 'Hinweis: Formuliere den Brueckentext neutral und strukturiert.';
  }
  return mode === 'DEESCALATE_REWRITE'
    ? 'Note: There were signs of escalation. Phrase the bridge text with conscious de-escalation.'
    : 'Note: Phrase the bridge text neutrally and in a structured manner.';
}
```

**Zeile 1471-1480 ersetzen (Single-Language Shared Essence):**

```typescript
const sharedInput = [
  ...[...recentMessageRows]
    .reverse()
    .slice(-8)
    .map((row) => `${essenceInputLabel(row.sender_type, language)}: ${row.content}`),
  `${essenceInputLabel('user', language)}: ${messageText}`,
  `${essenceInputLabel('mediator', language)}: ${mediatorMessage}`,
  essenceHint(mode, language),
].join('\n---\n');
```

**Zeile 1505-1511 ersetzen (Single-Language Post-Conflict Summary):**

```typescript
const summaryInput = [
  ...[...recentMessageRows]
    .reverse()
    .slice(-8)
    .map((row) => `${essenceInputLabel(row.sender_type, language)}: ${row.content}`),
  `${essenceInputLabel('user', language)}: ${messageText}`,
  `${essenceInputLabel('mediator', language)}: ${mediatorMessage}`,
].join('\n---\n');
```

**Zeile 1601-1610 ersetzen (Bilingual Shared Essence → immer EN):**

```typescript
const sharedInput = [
  ...[...recentMessageRows]
    .reverse()
    .slice(-8)
    .map((row) => `${essenceInputLabel(row.sender_type, 'en')}: ${row.content}`),
  `${essenceInputLabel('user', 'en')}: ${messageText}`,
  `${essenceInputLabel('mediator', 'en')}: ${validatedCurrent}`,
  essenceHint(mode, 'en'),
].join('\n---\n');
```

**Zeile 1635-1641 ersetzen (Bilingual Post-Conflict → immer EN):**

```typescript
const summaryInput = [
  ...[...recentMessageRows]
    .reverse()
    .slice(-8)
    .map((row) => `${essenceInputLabel(row.sender_type, 'en')}: ${row.content}`),
  `${essenceInputLabel('user', 'en')}: ${messageText}`,
  `${essenceInputLabel('mediator', 'en')}: ${validatedCurrent}`,
].join('\n---\n');
```

---

## Zusammenfassung

| Aenderung                      | Anzahl Stellen            | Sprachen              |
| ------------------------------ | ------------------------- | --------------------- |
| `ERROR_MESSAGES` Objekt        | 1 (neu)                   | 6 Sprachen            |
| Error-Responses ersetzen       | 10 Stellen                | 6 Sprachen via Lookup |
| `language` Variable Scope      | 1 (const → let)           | —                     |
| `forbiddenOutputRetryNotice()` | 1 (neu) + 3 Ersetzungen   | DE/EN                 |
| `essenceInputLabel()`          | 1 (neu) + 4×3 Ersetzungen | DE/EN                 |
| `essenceHint()`                | 1 (neu) + 2 Ersetzungen   | DE/EN                 |

### Nicht geaendert (bewusst)

- CORS-Errors (Z.1135, 1142): `language` nicht verfuegbar, sieht kein User
- Auth-Error (Z.1148): `language` nicht verfuegbar
- Session-Error (Z.1169): `language` nicht verfuegbar

### Nach diesem Ticket

Kein einziger hardcoded deutscher String mehr im User-facing Code.
LLM-Kontext-Strings sauber DE/EN aufgeteilt.
i18n der Edge Function: **formvollendet**.

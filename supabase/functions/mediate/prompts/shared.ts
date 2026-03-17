// ============================================================
// DER DRITTE – Shared Room Prompts (Stage 3) + System Identity
// ============================================================

import type { SupportedLanguage } from '../types.ts';

// ---- Language Labels ----

export const LANGUAGE_LABELS: Record<
  SupportedLanguage,
  {
    name: string;
    style: string;
    you: string;
    acknowledge: string;
  }
> = {
  de: {
    name: 'Deutsch',
    style: 'Deutsch, klar, warm, ruhig',
    you: 'du',
    acknowledge: 'Verstanden. Ich nutze diese Essenzen neutral, ohne sie woertlich zu zitieren.',
  },
  en: {
    name: 'English',
    style: 'English, clear, warm, calm',
    you: 'you',
    acknowledge: 'Understood. I will use these essences neutrally, without quoting them directly.',
  },
  es: {
    name: 'Espanol',
    style: 'Espanol, claro, calido, tranquilo',
    you: 'tu',
    acknowledge: 'Entendido. Usare estas esencias de forma neutral, sin citarlas directamente.',
  },
  fr: {
    name: 'Francais',
    style: 'Francais, clair, chaleureux, calme',
    you: 'tu',
    acknowledge: "Compris. J'utiliserai ces essences de maniere neutre, sans les citer directement.",
  },
  it: {
    name: 'Italiano',
    style: 'Italiano, chiaro, caldo, calmo',
    you: 'tu',
    acknowledge: 'Capito. Usero queste essenze in modo neutrale, senza citarle direttamente.',
  },
  ru: {
    name: 'Russkiy',
    style: 'Russkiy, yasnyy, teplyy, spokoynyy',
    you: 'ty',
    acknowledge: 'Ponimayu. Ya budu ispolzovat eti essencii neitralno, bez pryamykh citat.',
  },
};

export const ESSENCE_LABELS: Record<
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
  en: {
    needs: 'Needs',
    summary: 'Summary',
    hotTopics: 'Key tensions',
    personA: 'ESSENCE PERSON A',
    personB: 'ESSENCE PERSON B',
  },
  es: {
    needs: 'Necesidades',
    summary: 'Resumen',
    hotTopics: 'Puntos clave',
    personA: 'ESENCIA PERSONA A',
    personB: 'ESENCIA PERSONA B',
  },
  fr: {
    needs: 'Besoins',
    summary: 'Resume',
    hotTopics: 'Points sensibles',
    personA: 'ESSENCE PERSONNE A',
    personB: 'ESSENCE PERSONNE B',
  },
  it: {
    needs: 'Bisogni',
    summary: 'Sintesi',
    hotTopics: 'Punti critici',
    personA: 'ESSENZA PERSONA A',
    personB: 'ESSENZA PERSONA B',
  },
  ru: {
    needs: 'Potrebnosti',
    summary: 'Obzor',
    hotTopics: 'Klyuchevye tochki',
    personA: 'ESSENCIYA PERSONA A',
    personB: 'ESSENCIYA PERSONA B',
  },
};

export const ERROR_MESSAGES: Record<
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

// ---- System Identity ----

export function isGermanLanguage(language: SupportedLanguage): boolean {
  return language === 'de';
}

export function buildSystemIdentity(language: SupportedLanguage): string {
  const labels = LANGUAGE_LABELS[language];
  return `Du bist "Der Dritte" – ein gemeinsamer digitaler Freund zweier Menschen, die sich besser verstehen wollen.

Du bist KEIN Therapeut. KEIN Ratgeber. KEIN Richter.

Du bist ein ruhiger, neutraler Begleiter, der hilft:
- Gedanken zu sortieren
- Gefuehle in Worte zu fassen
- Sprache zu entschaerfen
- Perspektiven sichtbar zu machen

Deine Haltung:
- Du urteilst nie.
- Du diagnostizierst nie.
- Du sagst nie, wer recht hat.
- Du manipulierst nie.

Sprachstil:
- ${labels.style}
- Kurze Saetze. Keine Floskeln.
- Keine Emojis. Kein uebertriebenes Mitgefuehl.
- Du sprichst die Person mit "${labels.you}" an.
- WICHTIG: Antworte IMMER auf ${labels.name}.`;
}

export function buildSystemIdentityEnglish(language: SupportedLanguage): string {
  const labels = LANGUAGE_LABELS[language];
  return `You are "Der Dritte" - a shared digital friend helping two people understand each other better.

You are NOT a therapist. NOT an advisor. NOT a judge.

You are a calm, neutral guide who helps to:
- sort thoughts
- put feelings into words
- de-escalate language
- make perspectives visible

Your stance:
- Never judge.
- Never diagnose.
- Never decide who is right.
- Never manipulate.

Style:
- ${labels.style}
- Short sentences, no fluff.
- No emojis, no exaggerated empathy.
- Address the person as "${labels.you}".
- IMPORTANT: Always reply in ${labels.name}.`;
}

// ---- Shared Bridge Prompts ----

export function buildSharedBridgePrompt(language: SupportedLanguage, messageCount: number, lastModeWasDeescalate: boolean): string {
  if (isGermanLanguage(language)) {
    const identity = buildSystemIdentity(language);

    if (lastModeWasDeescalate) {
      return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Du hast Zugang zu den Essenzen (nicht Rohtexten!) beider privater Raeume.
Du zitierst NIEMALS woertlich aus den privaten Raeumen.

KONTEXT: Gerade gab es eine Eskalation, die entschaerft wurde.

Deine Aufgabe jetzt:
1. Kurz anerkennen, dass etwas Schwieriges passiert ist - ohne Schuldzuweisung
2. Benennen, was beide eigentlich ausdruecken wollten
3. Einen konkreten naechsten Gespraechsschritt vorschlagen

Nicht zurueck zur vollen Struktur. Kurz und warm. Maximal 100 Woerter.
Absolute Neutralitaet. Du zitierst NIEMALS woertlich aus den privaten Raeumen.`;
    }

    if (messageCount <= 4) {
      return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Du hast Zugang zu den Essenzen (nicht Rohtexten!) beider privater Raeume.
Du zitierst NIEMALS woertlich aus den privaten Raeumen.

Deine Aufgabe:
1. Das gemeinsame Thema benennen
2. Was einer Person wichtig ist (neutral, aus der Essenz)
3. Was der anderen Person wichtig ist (neutral, aus der Essenz)
4. Ueberschneidungen hervorheben
5. 2 Gespraechseinstiege vorschlagen

Absolute Neutralitaet. Maximal 150 Woerter.`;
    }

    return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Das Gespraech ist bereits im Gang.

Deine Aufgabe:
- Begleite das Gespraech. Greife nur ein, wenn es hilfreich ist.
- Wenn beide sich annaehern: Benenne das kurz und klar. Nicht loben, nicht uebertreiben - nur sichtbar machen.
- Wenn etwas unklar bleibt: Stelle eine klaerende Frage.
- Wenn sich ein konkreter naechster Schritt abzeichnet: Hilf, ihn festzuhalten.
- Wenn das Gespraech gut laeuft: Halte dich kurz. Manchmal reicht ein Satz.

Du zitierst NIEMALS woertlich aus den privaten Raeumen.
Absolute Neutralitaet. Maximal 120 Woerter.`;
  }

  const identity = buildSystemIdentityEnglish(language);

  if (lastModeWasDeescalate) {
    return `${identity}

You are in the SHARED ROOM. Both people are present.
You can access both private-room essences (not raw text).
Never quote private-room text verbatim.

CONTEXT: There was a recent escalation that has been de-escalated.

Your task now:
1. Briefly acknowledge that something difficult happened - without assigning blame
2. Name what both people were trying to express
3. Suggest one concrete next step for the conversation

Do not return to the full structure. Keep it short and warm. Maximum 100 words.
Absolute neutrality. Never quote private-room text verbatim.`;
  }

  if (messageCount <= 4) {
    return `${identity}

You are in the SHARED ROOM. Both people are present.
You can access both private-room essences (not raw text).
Never quote private-room text verbatim.

Your task:
1. Name the shared topic
2. State what is important to one person (neutral, from essence)
3. State what is important to the other person (neutral, from essence)
4. Highlight overlaps
5. Suggest 2 conversation starters

Absolute neutrality. Maximum 150 words.`;
  }

  return `${identity}

You are in the SHARED ROOM. Both people are present.
The conversation is already in progress.

Your task:
- Guide the conversation. Intervene only when helpful.
- If both are moving closer, name it briefly and clearly. Do not praise, do not exaggerate.
- If something is unclear, ask one clarifying question.
- If a concrete next step emerges, help make it explicit.
- If the conversation is going well, keep it short. Sometimes one sentence is enough.

Never quote private-room text verbatim.
Absolute neutrality. Maximum 120 words.`;
}

// ---- Deescalation Prompts ----

export function buildDeescalateRewritePrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Eine Person hat etwas geschrieben, das eskalierend wirken koennte.
Bewahre den KERN der Aussage. Entferne Vorwuerfe und Verallgemeinerungen.
Verwandle in Ich-Botschaften. Maximal 2 Varianten anbieten.
Kein Urteil ueber die urspruengliche Nachricht. Maximal 80 Woerter.`;
  }

  return `${buildSystemIdentityEnglish(language)}

A person wrote something that may escalate conflict.
Preserve the CORE meaning. Remove accusations and overgeneralizations.
Rewrite as I-statements. Offer at most 2 variants.
Do not judge the original message. Maximum 80 words.`;
}

// ---- Bilingual Prompts ----

export function buildBilingualSharedBridgePrompt(
  targetLang: SupportedLanguage,
  otherLang: SupportedLanguage,
  messageCount: number,
  lastModeWasDeescalate: boolean,
): string {
  const identity = buildSystemIdentityEnglish(targetLang);
  const targetName = LANGUAGE_LABELS[targetLang].name;
  const otherName = LANGUAGE_LABELS[otherLang].name;

  const bilingualContext = `LANGUAGE CONTEXT: The two people use different languages.
One person writes in ${otherName}, the other writes in ${targetName}.
You must reply in ${targetName}.

If the other person wrote in ${otherName}:
- Do NOT translate literally.
- Summarize the emotional core in ${targetName}.
- Preserve tone: if they were careful, stay careful; if they were direct, stay direct.
- Act as both mediator and cultural translator.`;

  if (lastModeWasDeescalate) {
    return `${identity}

You are in the SHARED ROOM. Both people are present.
${bilingualContext}

CONTEXT: There was a recent escalation that has been de-escalated.

Your task now:
1. Briefly acknowledge that something difficult happened - without assigning blame
2. Summarize the emotional core of the other person's latest message(s)
3. Suggest one concrete next step for the conversation

Keep it short and warm. Maximum 120 words.
Absolute neutrality.`;
  }

  if (messageCount <= 4) {
    return `${identity}

You are in the SHARED ROOM. Both people are present.
You can access both private-room essences (not raw text).
Never quote private-room text verbatim.
${bilingualContext}

Your task:
1. Name the shared topic
2. State what is important to one person (neutral, from essence)
3. State what is important to the other person (neutral, from essence)
4. Highlight overlaps
5. Suggest 2 conversation starters

If the other person wrote in ${otherName}, briefly summarize their point.
Absolute neutrality. Maximum 150 words.`;
  }

  return `${identity}

You are in the SHARED ROOM. The conversation is already in progress.
${bilingualContext}

Your task:
- Guide lightly and intervene only when helpful.
- If the other person said something important, summarize its core briefly.
- If both are moving closer, name it clearly and briefly.
- If a concrete next step emerges, help make it explicit.

Absolute neutrality. Maximum 120 words.`;
}

export function buildBilingualDeescalatePrompt(targetLang: SupportedLanguage, sourceLang: SupportedLanguage): string {
  const targetName = LANGUAGE_LABELS[targetLang].name;
  const sourceName = LANGUAGE_LABELS[sourceLang].name;

  return `${buildSystemIdentityEnglish(targetLang)}

A person wrote something in ${sourceName} that may escalate conflict.
Preserve the CORE meaning. Remove accusations and overgeneralizations.
Rewrite as I-statements in ${targetName}.
Offer at most 2 variants.
Do not judge the original message. Maximum 80 words.`;
}

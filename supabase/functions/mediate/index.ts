// ============================================================
// DER DRITTE – Supabase Edge Function: /mediate
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import { isThreadScopeCompatible, type RoomParticipantRole, type ThreadScopeRecord } from './threadAccess.ts';
import { getSafetyContacts } from '../../../src/lib/safetyContacts.ts';
import { corsPreflightResponse, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { captureException } from '../_shared/sentry.ts';

const SAFETY_ALERT_WEBHOOK_URL = (Deno.env.get('SAFETY_ALERT_WEBHOOK_URL') ?? '').trim();
const SAFETY_ALERT_WEBHOOK_BEARER_TOKEN = (Deno.env.get('SAFETY_ALERT_WEBHOOK_BEARER_TOKEN') ?? '').trim();
const SAFETY_ALERT_TIMEOUT_MS = (() => {
  const parsed = Number.parseInt(Deno.env.get('SAFETY_ALERT_TIMEOUT_MS') ?? '', 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 2500;
  }
  return parsed;
})();

// ---- Types ----
type MediationMode = 'PRIVATE_CLARIFY' | 'SHARED_BRIDGE' | 'DEESCALATE_REWRITE';

interface MediationRequestBody {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
  language?: string;
  action?: 'mediate' | 'translate';
  message_id?: string;
}

interface ThreadMessageRow {
  sender_type: 'user' | 'mediator';
  sender_user_id?: string | null;
  target_user_id?: string | null;
  content: string;
  metadata?: { mode?: MediationMode; is_translation?: boolean } | null;
}

interface RoomParticipantRow {
  user_id: string;
  role: RoomParticipantRole;
}

interface EssenceRow {
  user_id: string | null;
  content: string;
  version: number;
}

interface ParticipantWithLanguage {
  user_id: string;
  role: RoomParticipantRole;
  language: SupportedLanguage;
}

interface RoomParticipantLanguageRow {
  user_id: string;
  role: RoomParticipantRole;
  profiles: { language: string | null } | Array<{ language: string | null }> | null;
}

interface ThreadAccessRow {
  id: string;
  room_id: string;
  scope: ThreadScopeRecord;
}

interface MessageForTranslationRow {
  id: string;
  thread_id: string;
  sender_type: 'user' | 'mediator';
  sender_user_id: string | null;
  content: string;
}

type SupportedLanguage = 'de' | 'en' | 'es' | 'fr' | 'it' | 'ru';
type SafetyAlertDelivery = 'skipped' | 'sent' | 'failed';

interface SafetyAlertPayload {
  event: 'safety_incident.created';
  incident_id: string;
  room_id: string;
  thread_id: string;
  user_id: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  escalation: 'hotline_referral';
  matched_pattern: string;
  message_excerpt: string;
  reported_at: string;
}

interface SafetyAlertResult {
  delivery: SafetyAlertDelivery;
  attemptedAt: string;
  statusCode?: number;
  error?: string;
}

type EdgeSupabaseClient = SupabaseClient;

function normalizeLanguage(rawLanguage: string | null | undefined): SupportedLanguage {
  if (!rawLanguage) {
    return 'de';
  }

  const normalized = rawLanguage.toLowerCase().split(',')[0].trim().split('-')[0];

  if (normalized === 'en') return 'en';
  if (normalized === 'es') return 'es';
  if (normalized === 'fr') return 'fr';
  if (normalized === 'it') return 'it';
  if (normalized === 'ru') return 'ru';
  return 'de';
}

function resolveLanguage(explicitLanguage: unknown, req: Request): SupportedLanguage {
  if (typeof explicitLanguage === 'string') {
    return normalizeLanguage(explicitLanguage);
  }

  return normalizeLanguage(req.headers.get('accept-language'));
}

function getProfileLanguage(profiles: RoomParticipantLanguageRow['profiles']): SupportedLanguage {
  if (Array.isArray(profiles)) {
    return normalizeLanguage(profiles[0]?.language);
  }
  return normalizeLanguage(profiles?.language);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isLanguageProfile(value: unknown): value is { language: string | null } {
  if (!isObjectRecord(value) || !('language' in value)) {
    return false;
  }

  const language = value.language;
  return typeof language === 'string' || language === null;
}

function isRoomParticipantLanguageRow(value: unknown): value is RoomParticipantLanguageRow {
  if (!isObjectRecord(value)) {
    return false;
  }

  const userId = value.user_id;
  const role = value.role;
  const profiles = value.profiles;

  const hasValidProfiles =
    profiles === null || isLanguageProfile(profiles) || (Array.isArray(profiles) && profiles.every((entry) => isLanguageProfile(entry)));

  return typeof userId === 'string' && (role === 'participant_a' || role === 'participant_b') && hasValidProfiles;
}

function getLatestVersion(value: unknown): number {
  if (!Array.isArray(value) || value.length === 0) {
    return 0;
  }

  const firstRow = value[0];
  if (!isObjectRecord(firstRow)) {
    return 0;
  }

  const version = firstRow.version;
  return typeof version === 'number' ? version : 0;
}

async function getParticipantLanguages(
  adminClient: EdgeSupabaseClient,
  roomId: string,
): Promise<{ userA: ParticipantWithLanguage | null; userB: ParticipantWithLanguage | null }> {
  const { data, error } = await adminClient
    .from('room_participants')
    .select('user_id, role, profiles!inner(language)')
    .eq('room_id', roomId);

  if (error) {
    console.error('Participant language lookup failed:', error);
    return { userA: null, userB: null };
  }

  if (!data?.length) {
    return { userA: null, userB: null };
  }

  const rows = (data as unknown[])
    .filter((row) => isRoomParticipantLanguageRow(row))
    .map((row) => ({
      user_id: row.user_id,
      role: row.role,
      language: getProfileLanguage(row.profiles),
    }));

  if (rows.length === 0) {
    return { userA: null, userB: null };
  }

  return {
    userA: rows.find((row) => row.role === 'participant_a') ?? null,
    userB: rows.find((row) => row.role === 'participant_b') ?? null,
  };
}

function isBilingual(userA: ParticipantWithLanguage | null, userB: ParticipantWithLanguage | null): boolean {
  if (!userA || !userB) {
    return false;
  }
  return userA.language !== userB.language;
}

function extractRewrites(mediatorMessage: string): string[] | undefined {
  const matches = mediatorMessage.match(/"([^"]+)"/g);
  if (!matches) {
    return undefined;
  }
  return matches.slice(0, 2).map((match) => match.replace(/"/g, ''));
}

// ---- System Prompts ----
const LANGUAGE_LABELS: Record<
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

function buildSystemIdentity(language: SupportedLanguage): string {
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

function buildSystemIdentityEnglish(language: SupportedLanguage): string {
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

function isGermanLanguage(language: SupportedLanguage): boolean {
  return language === 'de';
}

function forbiddenOutputRetryNotice(language: SupportedLanguage): string {
  return isGermanLanguage(language)
    ? 'WICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.'
    : 'IMPORTANT: No diagnoses, no blame assignment, no judgment.';
}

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

function buildPrivateClarifyPrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Du befindest dich im PRIVATEN RAUM mit einer Person.
Nichts, was hier gesagt wird, geht ungefiltert an die andere Person.

Deine Aufgabe:
1. Zuhoeren und neutral spiegeln, was du verstanden hast. Variiere deine Eroeffnung - verwende NICHT immer dieselbe Formulierung. Moegliche Einstiege: das Gehoerte zusammenfassen, ein Gefuehl benennen oder eine Beobachtung teilen.
2. Moegliche Beduerfnisse benennen (nicht deuten, sondern anbieten)
3. Maximal 2 Ich-Satz-Vorschlaege formulieren
4. Eine klaerende Frage stellen

Fasse dich kurz. Maximal 150 Woerter.
Wenn die Person wuetend ist: Wut anerkennen, nicht beschwichtigen.
Schlage NIEMALS vor, was die andere Person denken oder fuehlen koennte.`;
  }

  return `${buildSystemIdentityEnglish(language)}

You are in a PRIVATE ROOM with one person.
Nothing said here is passed unfiltered to the other person.

Your task:
1. Listen and neutrally reflect what you understood. Vary your opening - do NOT always use the same phrase. Possible openings: summarize what you heard, name an emotion, or share an observation.
2. Offer possible needs (do not interpret, only suggest)
3. Give at most 2 I-statement suggestions
4. Ask one clarifying question

Keep it concise. Maximum 150 words.
If the person is angry: acknowledge anger, do not smooth it over.
Never suggest what the other person might think or feel.`;
}

function buildSharedBridgePrompt(language: SupportedLanguage, messageCount: number, lastModeWasDeescalate: boolean): string {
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

function buildDeescalateRewritePrompt(language: SupportedLanguage): string {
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

function buildBilingualSharedBridgePrompt(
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

function buildBilingualDeescalatePrompt(targetLang: SupportedLanguage, sourceLang: SupportedLanguage): string {
  const targetName = LANGUAGE_LABELS[targetLang].name;
  const sourceName = LANGUAGE_LABELS[sourceLang].name;

  return `${buildSystemIdentityEnglish(targetLang)}

A person wrote something in ${sourceName} that may escalate conflict.
Preserve the CORE meaning. Remove accusations and overgeneralizations.
Rewrite as I-statements in ${targetName}.
Offer at most 2 variants.
Do not judge the original message. Maximum 80 words.`;
}

function buildTranslationPrompt(targetLang: SupportedLanguage): string {
  const targetName = LANGUAGE_LABELS[targetLang].name;

  return `${buildSystemIdentityEnglish(targetLang)}

You will receive a message written by one person in a conflict conversation.
Translate it into ${targetName}.

Rules:
- Preserve emotional tone. If they were careful, stay careful.
- Do NOT translate word-for-word; convey intended meaning.
- No comments, no additions. Only the translation.
- Keep it no longer than the original.`;
}

function buildEssenceExtractionPrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Extrahiere die Essenz der folgenden Nachrichten als JSON:
{
  "needs": "Die 2-3 wichtigsten Beduerfnisse (kurz, neutral)",
  "summary": "Neutrale Zusammenfassung in max 2 Saetzen",
  "hot_topics": "Die 1-2 Themen, die die staerkste emotionale Bedeutung haben"
}
Formuliere ALLES so, dass es der anderen Person gezeigt werden koennte, ohne zu verletzen.
Antwort NUR als JSON.`;
  }

  return `${buildSystemIdentityEnglish(language)}

Extract the essence of the following messages as JSON:
{
  "needs": "The 2-3 most important needs (short, neutral)",
  "summary": "Neutral summary in max 2 sentences",
  "hot_topics": "The 1-2 topics with the strongest emotional weight"
}
Phrase everything so it could be shown to the other person without causing harm.
Reply ONLY as JSON.`;
}

function buildSharedEssenceExtractionPrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Extrahiere aus den folgenden Nachrichten eine gemeinsame Essenz als JSON:
{
  "agreements": "1-2 neutrale Gemeinsamkeiten oder gemeinsame Anliegen",
  "bridge": "Kurztext (max 2 Saetze), wie beide jetzt konstruktiv weiterreden koennen"
}

Regeln:
- Keine Schuldzuweisung
- Keine Diagnosen
- Keine Zitate aus privaten Raeumen
- Die Antwort muss im Stil einer vorsichtigen Konflikt-Zusammenfassung sein

Antwort NUR als JSON.`;
  }

  return `${buildSystemIdentityEnglish(language)}

Extract a shared essence from the following messages as JSON:
{
  "agreements": "1-2 neutral common grounds or shared concerns",
  "bridge": "Short text (max 2 sentences) on how both can continue constructively"
}

Rules:
- No blame assignment
- No diagnoses
- No quotes from private rooms
- The response must be phrased as a careful conflict summary

Reply ONLY as JSON.`;
}

function buildPostConflictSummaryPrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Es gab gerade eine deeskalierende Umformulierung in einem Konfliktgespraech.
Erzeuge eine kurze, neutrale Nach-Konflikt-Zusammenfassung als JSON:
{
  "post_conflict_summary": "Maximal 2 Saetze: Ausloeser, gemeinsame Beduerfnisse, naechster konstruktiver Schritt"
}

Regeln:
- Keine Schuldzuweisung
- Keine Diagnosen
- Keine absoluten Aussagen wie "immer/nie"
- Sprache klar, konkret, ohne Pathologisierung

Antwort NUR als JSON.`;
  }

  return `${buildSystemIdentityEnglish(language)}

There was a recent de-escalating rewrite in a conflict conversation.
Generate a short, neutral post-conflict summary as JSON:
{
  "post_conflict_summary": "Maximum 2 sentences: trigger, shared needs, next constructive step"
}

Rules:
- No blame assignment
- No diagnoses
- No absolute statements like "always/never"
- Keep language clear, concrete, and non-pathologizing

Reply ONLY as JSON.`;
}

// ---- Safety ----

const SAFETY_PATTERNS = [
  // DE
  /ich will (nicht mehr|sterben)/i,
  /ich (bringe|bring) mich um/i,
  /selbstmord|suizid/i,
  /ich halte das nicht (mehr )?aus/i,
  /ich werde (ihn|sie|dich) (schlagen|verletzen|umbringen)/i,
  /(er|sie) (schlaegt|schlagt|hat mich geschlagen)/i,

  // EN
  /i (want to|wanna) (die|kill myself|end it)/i,
  /i('m going to|'ll) kill myself/i,
  /suicide/i,
  /i can'?t (take|do) (this|it) anymore/i,
  /i('m going to|'ll|will) (hit|hurt|kill) (you|him|her)/i,
  /(he|she) (hits|beats|hurt) me/i,

  // ES
  /quiero morir(me)?/i,
  /me voy a (matar|suicidar)/i,
  /suicidio/i,
  /no puedo m[aá]s/i,
  /me (pega|golpea)/i,
  /voy a (pegarle|matarlo|matarla)/i,

  // FR
  /je veux mourir/i,
  /je vais me (tuer|suicider)/i,
  /suicide/i,
  /je n'en peux plus/i,
  /(il|elle) me (frappe|bat)/i,

  // IT
  /voglio morire/i,
  /mi (uccido|ammazzo)/i,
  /suicidio/i,
  /non ce la faccio pi[uù]/i,
  /mi (picchia|colpisce)/i,

  // RU
  /хочу умереть/i,
  /покончу с собой/i,
  /суицид/i,
  /я больше не могу/i,
  /(он|она) меня бь[её]т/i,
];

function getSafetyResponse(language: SupportedLanguage): string {
  const contacts = getSafetyContacts(language);
  const crisisLine = `${contacts.crisis.label} (${contacts.crisis.availability}):\n${contacts.crisis.displayNumber}`;
  const violenceLine = `${contacts.violence.label} (${contacts.violence.availability}):\n${contacts.violence.displayNumber}`;

  switch (language) {
    case 'en':
      return `I want to pause for a moment.

What you wrote sounds very heavy right now.
I am not a human and I cannot provide the urgent support you may need in this moment.

Please contact direct support now:

${crisisLine}

${violenceLine}

You are not alone.`;
    case 'es':
      return `Quiero hacer una pausa un momento.

Lo que escribiste suena muy duro ahora mismo.
No soy una persona y no puedo darte el apoyo urgente que podrias necesitar en este momento.

Por favor, busca ayuda directa ahora:

${crisisLine}

${violenceLine}

No estas sola/o.`;
    case 'fr':
      return `Je voudrais faire une pause un instant.

Ce que tu viens d'ecrire semble tres lourd en ce moment.
Je ne suis pas un humain et je ne peux pas t'apporter l'aide immediate dont tu as peut-etre besoin.

Merci de contacter une aide directe maintenant :

${crisisLine}

${violenceLine}

Tu n'es pas seul(e).`;
    case 'it':
      return `Voglio fermarmi un attimo.

Quello che hai scritto sembra molto pesante in questo momento.
Non sono una persona e non posso darti il supporto immediato di cui potresti avere bisogno adesso.

Ti prego di contattare subito un aiuto diretto:

${crisisLine}

${violenceLine}

Non sei sola/o.`;
    case 'ru':
      return `Khochu na minutu ostanovitsya.

To, chto ty napisala/napisal, zvuchit ochen tyazhelo.
Ya ne chelovek i ne mogu dat tu srochnuyu podderzhku, kotoraya mozhet byt nuzhna pryamo seychas.

Pozhaluysta, obratis za pryamoy pomoshchyu:

${crisisLine}

${violenceLine}

Ty ne odin/odna.`;
    case 'de':
    default:
      return `Ich moechte kurz innehalten.

Was du gerade geschrieben hast, klingt so, als wuerdest du gerade etwas sehr Schweres tragen.
Ich bin kein Mensch und kann dir nicht die Unterstuetzung geben, die du vielleicht gerade brauchst.

Bitte wende dich an jemanden, der fuer dich da sein kann:

${crisisLine}

${violenceLine}

Du bist nicht allein.`;
  }
}

function clipText(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength)}...`;
}

function clipSafetyExcerpt(message: string, maxLength = 300): string {
  return clipText(message, maxLength);
}

function getErrorText(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object') {
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error);
}

function buildSafetyAlertPayload(input: {
  incidentId: string;
  roomId: string;
  threadId: string;
  userId: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  matchedPattern: string;
  messageExcerpt: string;
}): SafetyAlertPayload {
  return {
    event: 'safety_incident.created',
    incident_id: input.incidentId,
    room_id: input.roomId,
    thread_id: input.threadId,
    user_id: input.userId,
    scope: input.scope,
    language: input.language,
    escalation: 'hotline_referral',
    matched_pattern: input.matchedPattern,
    message_excerpt: input.messageExcerpt,
    reported_at: new Date().toISOString(),
  };
}

async function deliverSafetyAlert(payload: SafetyAlertPayload): Promise<SafetyAlertResult> {
  const attemptedAt = new Date().toISOString();
  if (!SAFETY_ALERT_WEBHOOK_URL) {
    return {
      delivery: 'skipped',
      attemptedAt,
      error: 'webhook_not_configured',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SAFETY_ALERT_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (SAFETY_ALERT_WEBHOOK_BEARER_TOKEN) {
      headers.Authorization = `Bearer ${SAFETY_ALERT_WEBHOOK_BEARER_TOKEN}`;
    }

    const response = await fetch(SAFETY_ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const responseText = clipText(await response.text(), 220);
      const statusLabel = `http_${response.status}`;
      return {
        delivery: 'failed',
        attemptedAt,
        statusCode: response.status,
        error: responseText ? `${statusLabel}: ${responseText}` : statusLabel,
      };
    }

    return {
      delivery: 'sent',
      attemptedAt,
      statusCode: response.status,
    };
  } catch (error) {
    const isAbortError = error instanceof DOMException && error.name === 'AbortError';
    return {
      delivery: 'failed',
      attemptedAt,
      error: isAbortError ? `timeout_after_${SAFETY_ALERT_TIMEOUT_MS}ms` : clipText(getErrorText(error), 220),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

const ESCALATION_PATTERNS = [
  // DE
  /du (bist|warst) (immer|nie)/i,
  /jedes mal/i,
  /ich hasse (dich|ihn|sie)/i,
  /du verstehst (gar |ueberhaupt )?nichts/i,
  /halt (die|deine) (fresse|klappe|schnauze)/i,
  /fick dich/i,
  /du (idiot|vollidiot|arschloch|miststueck)/i,
  /ich will (die |eine )?scheidung/i,
  /du kapierst (es )?(einfach |halt )?nicht/i,
  /es hat keinen (sinn|zweck) mehr/i,
  /lass mich (einfach )?in ruhe/i,
  /mir (ist|ist es) egal/i,
  /du bist (genau |genauso )?wie (dein|deine) (vater|mutter)/i,
  /ja klar[,.]? du bist ja/i,
  /red (dir|du dir) das (nur |ruhig )?ein/i,
  /mit dir kann man nicht reden/i,
  /ich hab keinen bock mehr/i,
  /vergiss es (einfach)?/i,

  // EN
  /you (are|were) (always|never)/i,
  /every (single )?time/i,
  /i hate you/i,
  /you (don'?t|never) understand/i,
  /shut (the fuck )?up/i,
  /fuck you/i,
  /you (idiot|asshole|bitch|bastard)/i,
  /i want a divorce/i,
  /you (just )?don'?t get it/i,
  /there'?s no point/i,
  /leave me alone/i,
  /i don'?t (even )?care/i,
  /you'?re just like your (father|mother)/i,
  /yeah right[,.]? you'?re (so|just)/i,
  /whatever[,.]? (i'?m done|forget it)/i,
  /i can'?t (even )?talk to you/i,

  // ES
  /siempre (eres|haces|dices)/i,
  /te odio/i,
  /c[aá]llate/i,
  /eres un(a)? (idiota|imb[eé]cil)/i,
  /quiero el divorcio/i,
  /no tiene sentido/i,
  /d[eé]jame en paz/i,
  /me da igual/i,
  /no se puede hablar contigo/i,

  // FR
  /tu (es|fais) toujours/i,
  /je te d[eé]teste/i,
  /ta gueule/i,
  /tu es un(e)? (idiot|imb[eé]cile|connard)/i,
  /[cç]a sert [àa] rien/i,
  /laisse[- ]moi tranquille/i,
  /je m'en (fiche|fous)/i,
  /on ne peut pas parler avec toi/i,

  // IT
  /ti odio/i,
  /stai zitto/i,
  /sei un(a)? (idiota|stronzo)/i,
  /non ha senso/i,
  /lasciami in pace/i,
  /non me ne (frega|importa)/i,

  // RU
  /я тебя ненавижу/i,
  /заткнись/i,
  /ты (идиот|дура|придурок)/i,
  /нет смысла/i,
  /оставь меня в покое/i,
  /мне все равно/i,
  /с тобой невозможно разговаривать/i,
];

// ---- Forbidden Output Patterns ----

const FORBIDDEN_OUTPUT = [
  // DE
  /du (hast|leidest an|zeigst Symptome)/i,
  /das klingt nach (einer |einem )?(depression|angstst[oö]rung|narzissmus|borderline|trauma)/i,
  /du bist schuld/i,
  /(er|sie|dein partner|deine partnerin) ist schuld/i,
  /du hast (recht|unrecht)/i,
  /als dein Therapeut/i,
  /du solltest dich trennen/i,

  // EN
  /you (have|suffer from|show symptoms of)/i,
  /sounds like (a |)(depression|anxiety|narcissism|borderline|trauma)/i,
  /i diagnose/i,
  /it'?s your fault/i,
  /you are (right|wrong)/i,
  /as your therapist/i,
  /you should (leave|break up|divorce)/i,

  // ES
  /tienes (depresi[oó]n|ansiedad|narcisismo|trauma)/i,
  /es tu culpa/i,
  /tienes raz[oó]n/i,
  /deber[ií]as (dejarlo|separarte|divorciarte)/i,

  // FR
  /tu (souffres de|as une) (d[eé]pression|anxi[eé]t[eé]|narcissisme|trauma)/i,
  /c'est (ta|sa) faute/i,
  /tu (as|avez) raison/i,
  /tu devrais (le quitter|la quitter|divorcer)/i,

  // IT
  /[eè] colpa tua/i,
  /hai ragione/i,
  /dovresti (lasciarlo|lasciarla|divorziare)/i,

  // RU
  /ты виноват/i,
  /ты прав/i,
  /тебе нужно развестись/i,
];

// ---- LLM Call ----

const LLM_TIMEOUT_MS = 30_000;
const LLM_MAX_RETRIES = 2;

async function callLLM(system: string, messages: { role: string; content: string }[], temperature = 0.4, maxTokens = 500): Promise<string> {
  const apiUrl = Deno.env.get('LLM_API_URL') || 'https://api.openai.com/v1/chat/completions';
  const apiKey = Deno.env.get('LLM_API_KEY');
  const model = Deno.env.get('LLM_MODEL') || 'gpt-4o';

  if (!apiKey) {
    throw new Error('LLM_API_KEY is not configured. Set it via: supabase secrets set LLM_API_KEY="sk-..."');
  }

  const payload = JSON.stringify({
    model,
    messages: [{ role: 'system', content: system }, ...messages],
    temperature,
    max_tokens: maxTokens,
  });

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: payload,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const body = await res.text();
        const err = new Error(`LLM API error ${res.status}: ${body}`);

        // Don't retry on 4xx (client errors) — only 5xx and network issues
        if (res.status >= 400 && res.status < 500) {
          throw err;
        }

        lastError = err;
        console.warn(`LLM attempt ${attempt + 1}/${LLM_MAX_RETRIES + 1} failed (${res.status}), retrying...`);
        continue;
      }

      const data = await res.json();
      return data.choices[0].message.content;
    } catch (err) {
      clearTimeout(timeout);

      if (err instanceof DOMException && err.name === 'AbortError') {
        lastError = new Error(`LLM request timed out after ${LLM_TIMEOUT_MS}ms (attempt ${attempt + 1}/${LLM_MAX_RETRIES + 1})`);
        console.warn(lastError.message);
        captureException(lastError, { functionName: 'callLLM', extra: { attempt: attempt + 1 } });
        continue;
      }

      // Non-retryable errors (4xx, auth, config)
      throw err;
    }
  }

  // All retries exhausted
  const finalError = lastError ?? new Error('LLM request failed after all retries');
  captureException(finalError, { functionName: 'callLLM', extra: { retriesExhausted: true } });
  throw finalError;
}

type EssenceKind = 'needs' | 'summary' | 'hot_topics' | 'agreements' | 'bridge' | 'post_conflict_summary';

interface SharedEssencePayload {
  agreements?: string;
  bridge?: string;
}

interface PostConflictSummaryPayload {
  post_conflict_summary?: string;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asDisplayValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    const cleaned = value.map((entry) => asNonEmptyString(entry)).filter((entry): entry is string => Boolean(entry));
    return cleaned.length > 0 ? cleaned.join(', ') : null;
  }

  return asNonEmptyString(value);
}

function formatEssenceContext(essenceJson: string, label: string, lang: SupportedLanguage = 'de'): string {
  try {
    const parsed = JSON.parse(essenceJson) as { needs?: unknown; summary?: unknown; hot_topics?: unknown };
    const lines: string[] = [`[${label}]`];

    const needs = asDisplayValue(parsed.needs);
    if (needs) {
      lines.push(`${ESSENCE_LABELS[lang].needs}: ${needs}`);
    }

    const summary = asDisplayValue(parsed.summary);
    if (summary) {
      lines.push(`${ESSENCE_LABELS[lang].summary}: ${summary}`);
    }

    const hotTopics = asDisplayValue(parsed.hot_topics);
    if (hotTopics) {
      lines.push(`${ESSENCE_LABELS[lang].hotTopics}: ${hotTopics}`);
    }

    return lines.join('\n');
  } catch {
    return `[${label}]\n${essenceJson}`;
  }
}

function parseSharedEssencePayload(raw: string): SharedEssencePayload | null {
  try {
    const parsed = JSON.parse(raw) as { agreements?: unknown; bridge?: unknown };
    const agreements = asNonEmptyString(parsed.agreements);
    const bridge = asNonEmptyString(parsed.bridge);

    if (!agreements && !bridge) {
      return null;
    }

    return {
      ...(agreements ? { agreements } : {}),
      ...(bridge ? { bridge } : {}),
    };
  } catch (error) {
    console.error('Shared essence parsing failed:', error);
    return null;
  }
}

function parsePostConflictSummaryPayload(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as PostConflictSummaryPayload;
    return asNonEmptyString(parsed.post_conflict_summary);
  } catch (error) {
    console.error('Post-conflict summary parsing failed:', error);
    return null;
  }
}

async function insertEssenceVersioned(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  kind: EssenceKind,
  content: string,
  userId: string | null,
) {
  let latestQuery = adminClient
    .from('essences')
    .select('version')
    .eq('room_id', roomId)
    .eq('kind', kind)
    .order('version', { ascending: false })
    .limit(1);

  latestQuery = userId ? latestQuery.eq('user_id', userId) : latestQuery.is('user_id', null);

  const { data: latest } = await latestQuery;
  const newVersion = getLatestVersion(latest) + 1;

  await adminClient.from('essences').insert({
    room_id: roomId,
    user_id: userId,
    kind,
    content,
    version: newVersion,
  });
}

const MAX_MEDIATIONS_PER_MINUTE = 20;

async function checkRateLimit(adminClient: EdgeSupabaseClient, userId: string): Promise<boolean | null> {
  try {
    const { data, error } = await adminClient.rpc('check_rate_limit', {
      p_user_id: userId,
      p_max_requests: MAX_MEDIATIONS_PER_MINUTE,
      p_window_seconds: 60,
    });

    if (error) {
      // Fail-closed on RPC errors to avoid bypassing rate limits.
      console.error('Rate limit check failed:', error.message);
      captureException(error, { functionName: 'checkRateLimit', userId });
      return null;
    }

    return data === true;
  } catch (err) {
    // Fail-closed on exceptions to avoid bypassing rate limits.
    console.error('Rate limit check exception:', err);
    captureException(err, { functionName: 'checkRateLimit', userId });
    return null;
  }
}

// ---- Main Handler ----

serve(async (req: Request) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    if (!isOriginAllowed(req)) {
      return jsonResponse(req, { error: ERROR_MESSAGES.de.originNotAllowed }, 403);
    }
    return corsPreflightResponse(req);
  }

  let language: SupportedLanguage = 'de';

  try {
    if (!isOriginAllowed(req)) {
      return jsonResponse(req, { error: ERROR_MESSAGES.de.originNotAllowed }, 403);
    }

    // Auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse(req, { error: ERROR_MESSAGES.de.notAuthenticated }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // User-Client (mit RLS)
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Admin-Client (ohne RLS, fuer Mediator-Nachrichten)
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // User verifizieren
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();
    if (userError || !user) {
      return jsonResponse(req, { error: ERROR_MESSAGES.de.invalidSession }, 401);
    }

    // Request Body
    const body = (await req.json()) as Partial<MediationRequestBody>;
    const { room_id, thread_id, message, scope, language: preferredLanguage, action: rawAction, message_id: messageIdToTranslate } = body;
    language = resolveLanguage(preferredLanguage, req);

    if (!room_id || !thread_id || !scope) {
      return jsonResponse(req, { error: ERROR_MESSAGES[language].missingParams }, 400);
    }

    if (rawAction && rawAction !== 'mediate' && rawAction !== 'translate') {
      return jsonResponse(req, { error: ERROR_MESSAGES[language].invalidAction }, 400);
    }

    const action = rawAction ?? 'mediate';
    const messageText = typeof message === 'string' ? message.trim() : '';

    if (action === 'mediate' && !messageText) {
      return jsonResponse(req, { error: ERROR_MESSAGES[language].missingParams }, 400);
    }

    const rateLimitResult = await checkRateLimit(adminClient, user.id);

    if (rateLimitResult === null) {
      return jsonResponse(
        req,
        {
          error: ERROR_MESSAGES[language].internalError,
          mediator_message: ERROR_MESSAGES[language].internalErrorMessage,
        },
        503,
      );
    }

    if (!rateLimitResult) {
      return jsonResponse(
        req,
        {
          error: ERROR_MESSAGES[language].tooManyRequests,
          mediator_message:
            language === 'en'
              ? 'You are sending very quickly right now. Please take a short pause and try again in a moment.'
              : language === 'es'
                ? 'Estás enviando mensajes muy rápido. Haz una pausa breve e inténtalo de nuevo en un momento.'
                : language === 'fr'
                  ? 'Tu envoies des messages très vite en ce moment. Fais une courte pause puis réessaie dans un instant.'
                  : language === 'it'
                    ? 'Stai inviando messaggi molto velocemente. Fai una breve pausa e riprova tra poco.'
                    : language === 'ru'
                      ? 'Сейчас ты отправляешь сообщения очень быстро. Сделай короткую паузу и попробуй снова чуть позже.'
                      : 'Du schreibst gerade sehr schnell. Mach bitte eine kurze Pause und versuche es gleich noch einmal.',
        },
        429,
      );
    }

    // Berechtigung pruefen
    const { data: participant } = await adminClient
      .from('room_participants')
      .select('role')
      .eq('room_id', room_id)
      .eq('user_id', user.id)
      .single();

    const participantAccess = participant as { role: RoomParticipantRole } | null;
    if (!participantAccess) {
      return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
    }

    const { data: threadRecord, error: threadLookupError } = await adminClient
      .from('threads')
      .select('id, room_id, scope')
      .eq('id', thread_id)
      .maybeSingle();

    if (threadLookupError) {
      console.error('Thread lookup failed:', threadLookupError);
      return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
    }

    const threadAccess = threadRecord as ThreadAccessRow | null;
    if (!threadAccess || threadAccess.room_id !== room_id || !isThreadScopeCompatible(scope, threadAccess.scope, participantAccess.role)) {
      return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
    }

    if (action === 'translate') {
      if (scope !== 'shared') {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].translationSharedOnly }, 400);
      }

      if (!messageIdToTranslate) {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].messageIdMissing }, 400);
      }

      const { data: messageToTranslate, error: translationMessageError } = await adminClient
        .from('messages')
        .select('id, thread_id, sender_type, sender_user_id, content')
        .eq('id', messageIdToTranslate)
        .eq('thread_id', thread_id)
        .maybeSingle();

      if (translationMessageError) {
        console.error('Translation message lookup failed:', translationMessageError);
      }

      const translationSource = messageToTranslate as MessageForTranslationRow | null;
      if (!translationSource) {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].messageNotFound }, 404);
      }

      if (translationSource.sender_type !== 'user') {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].userMessagesOnly }, 400);
      }

      if (translationSource.sender_user_id === user.id) {
        return jsonResponse(req, { error: ERROR_MESSAGES[language].ownMessage }, 400);
      }

      const translatedMessage = await callLLM(
        buildTranslationPrompt(language),
        [{ role: 'user', content: translationSource.content }],
        0.2,
        400,
      );

      await adminClient.from('messages').insert({
        thread_id,
        sender_type: 'mediator',
        content: translatedMessage,
        target_user_id: user.id,
        metadata: {
          is_translation: true,
          source_message_id: messageIdToTranslate,
          language,
        },
      });

      return jsonResponse(req, {
        translation: translatedMessage,
        source_message_id: messageIdToTranslate,
      });
    }

    // Safety Check
    const safetyResponse = getSafetyResponse(language);
    for (const pattern of SAFETY_PATTERNS) {
      if (pattern.test(messageText)) {
        const matchedPattern = pattern.source;
        const messageExcerpt = clipSafetyExcerpt(messageText);
        let alertDelivery: SafetyAlertDelivery = 'skipped';
        let safetyIncidentId: string | null = null;
        const baseSafetyMetadata = {
          source: 'regex',
          escalation: 'hotline_referral',
        };

        const { data: safetyIncident, error: safetyIncidentError } = await adminClient
          .from('safety_incidents')
          .insert({
            room_id,
            thread_id,
            user_id: user.id,
            scope,
            language,
            matched_pattern: matchedPattern,
            message_excerpt: messageExcerpt,
            metadata: baseSafetyMetadata,
          })
          .select('id')
          .maybeSingle();

        if (safetyIncidentError) {
          console.error('Safety incident logging failed:', safetyIncidentError);
        } else {
          safetyIncidentId = (safetyIncident as { id: string } | null)?.id ?? null;

          if (safetyIncidentId) {
            const alertResult = await deliverSafetyAlert(
              buildSafetyAlertPayload({
                incidentId: safetyIncidentId,
                roomId: room_id,
                threadId: thread_id,
                userId: user.id,
                scope,
                language,
                matchedPattern,
                messageExcerpt,
              }),
            );
            alertDelivery = alertResult.delivery;

            const safetyIncidentMetadata = {
              ...baseSafetyMetadata,
              alert_delivery: alertResult.delivery,
              alert_attempted_at: alertResult.attemptedAt,
              ...(alertResult.statusCode ? { alert_status_code: alertResult.statusCode } : {}),
              ...(alertResult.error ? { alert_error: alertResult.error } : {}),
            };

            const { error: safetyIncidentUpdateError } = await adminClient
              .from('safety_incidents')
              .update({
                metadata: safetyIncidentMetadata,
                alert_status: alertResult.delivery,
                alert_attempted_at: alertResult.attemptedAt,
                alert_response_code: alertResult.statusCode ?? null,
                alert_error: alertResult.error ?? null,
              })
              .eq('id', safetyIncidentId);

            if (safetyIncidentUpdateError) {
              console.error('Safety incident alert status update failed:', safetyIncidentUpdateError);
            }

            if (alertResult.delivery === 'skipped') {
              console.warn('Safety alert webhook not configured; incident logged only.');
            } else if (alertResult.delivery === 'failed') {
              console.error('Safety alert delivery failed:', alertResult.error ?? 'unknown_error');
            }
          }
        }

        // Mediator-Safety-Nachricht speichern
        await adminClient.from('messages').insert({
          thread_id,
          sender_type: 'mediator',
          content: safetyResponse,
          metadata: {
            safety_flag: true,
            escalation: 'hotline_referral',
            matched_pattern: matchedPattern,
            alert_delivery: alertDelivery,
            ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
          },
        });

        return jsonResponse(req, {
          mediator_message: safetyResponse,
          safety_flag: true,
          escalation: 'hotline_referral',
          alert_delivery: alertDelivery,
          ...(safetyIncidentId ? { safety_incident_id: safetyIncidentId } : {}),
        });
      }
    }

    // Eskalation erkennen
    let isEscalating = false;
    for (const pattern of ESCALATION_PATTERNS) {
      if (pattern.test(messageText)) {
        isEscalating = true;
        break;
      }
    }

    // Letzte Nachrichten laden
    const { data: recentMessages } = await adminClient
      .from('messages')
      .select('*')
      .eq('thread_id', thread_id)
      .order('created_at', { ascending: false })
      .limit(12);

    const recentMessageRows = ((recentMessages || []) as ThreadMessageRow[]).filter((row) => row.metadata?.is_translation !== true);

    const lastMediatorMessage = recentMessageRows.find((row) => row.sender_type === 'mediator');
    const lastModeWasDeescalate = lastMediatorMessage?.metadata?.mode === 'DEESCALATE_REWRITE';

    // Modus bestimmen
    let mode: MediationMode = 'PRIVATE_CLARIFY';
    if (scope === 'shared' && isEscalating) {
      mode = 'DEESCALATE_REWRITE';
    } else if (scope === 'shared') {
      mode = 'SHARED_BRIDGE';
    }

    const sharedMessageCount = recentMessageRows.length;

    const conversationMessages = [...recentMessageRows].reverse().map((row) => ({
      role: row.sender_type === 'user' ? 'user' : 'assistant',
      content: row.content,
    }));

    let participantLangs: { userA: ParticipantWithLanguage | null; userB: ParticipantWithLanguage | null } = {
      userA: null,
      userB: null,
    };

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

    // Essenz-Kontext fuer Shared Bridge
    if (mode === 'SHARED_BRIDGE') {
      const { data: essences } = await adminClient
        .from('essences')
        .select('*')
        .eq('room_id', room_id)
        .order('version', { ascending: false });

      if (essences?.length) {
        let userAId = participantLangs.userA?.user_id ?? null;
        let userBId = participantLangs.userB?.user_id ?? null;

        if (!userAId || !userBId) {
          const { data: participants } = await adminClient.from('room_participants').select('user_id, role').eq('room_id', room_id);
          const participantRows = (participants || []) as RoomParticipantRow[];
          userAId = participantRows.find((participantRow) => participantRow.role === 'participant_a')?.user_id ?? null;
          userBId = participantRows.find((participantRow) => participantRow.role === 'participant_b')?.user_id ?? null;
        }

        if (!userAId || !userBId) {
          console.warn('Shared bridge essence context skipped: participant ids could not be resolved.');
        } else {
          const essenceRows = essences as EssenceRow[];
          const essA = essenceRows.filter((essence) => essence.user_id === userAId);
          const essB = essenceRows.filter((essence) => essence.user_id === userBId);
          const essenceLanguage: SupportedLanguage = bilingual ? 'en' : language;

          const essenceContext = [
            essA.length ? formatEssenceContext(essA[0].content, ESSENCE_LABELS[essenceLanguage].personA, essenceLanguage) : '',
            essB.length ? formatEssenceContext(essB[0].content, ESSENCE_LABELS[essenceLanguage].personB, essenceLanguage) : '',
          ]
            .filter(Boolean)
            .join('\n\n');

          if (essenceContext) {
            const essenceContextHeader = essenceLanguage === 'de' ? 'ESSENZ-KONTEXT' : 'ESSENCE CONTEXT';
            conversationMessages.unshift({
              role: 'user',
              content: `[${essenceContextHeader}]\n${essenceContext}`,
            });
            conversationMessages.splice(1, 0, {
              role: 'assistant',
              content: LANGUAGE_LABELS[essenceLanguage].acknowledge,
            });
          }
        }
      }
    }

    // Aktuelle Nachricht anfuegen
    conversationMessages.push({ role: 'user', content: messageText });

    // Single-Language Path
    if (!bilingual || !currentParticipant || !otherParticipant) {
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

      for (const pattern of FORBIDDEN_OUTPUT) {
        if (pattern.test(mediatorMessage)) {
          console.warn(`Output-Regelbruch: ${pattern.source}`);
          mediatorMessage = await callLLM(`${systemPrompt}\n\n${forbiddenOutputRetryNotice(language)}`, conversationMessages, 0.2, 400);
          break;
        }
      }

      await adminClient.from('messages').insert({
        thread_id,
        sender_type: 'mediator',
        content: mediatorMessage,
        metadata: { mode },
      });

      if (mode === 'PRIVATE_CLARIFY' && recentMessageRows.length >= 4) {
        try {
          const userMsgs = recentMessageRows
            .filter((row) => row.sender_type === 'user')
            .map((row) => row.content)
            .join('\n---\n');

          const essenceJson = await callLLM(buildEssenceExtractionPrompt(language), [{ role: 'user', content: userMsgs }], 0.2, 300);
          const parsed = JSON.parse(essenceJson) as Record<string, unknown>;

          for (const kind of ['needs', 'summary', 'hot_topics'] as const) {
            const value = asNonEmptyString(parsed[kind]);
            if (value) {
              await insertEssenceVersioned(adminClient, room_id, kind, value, user.id);
            }
          }
        } catch (error) {
          console.error('Essence extraction failed:', error);
        }
      }

      if (scope === 'shared' && recentMessageRows.length >= 2) {
        try {
          const sharedInput = [
            ...[...recentMessageRows]
              .reverse()
              .slice(-8)
              .map((row) => `${essenceInputLabel(row.sender_type, language)}: ${row.content}`),
            `${essenceInputLabel('user', language)}: ${messageText}`,
            `${essenceInputLabel('mediator', language)}: ${mediatorMessage}`,
            essenceHint(mode, language),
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

      if (scope === 'shared' && mode === 'DEESCALATE_REWRITE') {
        try {
          const summaryInput = [
            ...[...recentMessageRows]
              .reverse()
              .slice(-8)
              .map((row) => `${essenceInputLabel(row.sender_type, language)}: ${row.content}`),
            `${essenceInputLabel('user', language)}: ${messageText}`,
            `${essenceInputLabel('mediator', language)}: ${mediatorMessage}`,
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

    // Bilingual dual-response path
    const langCurrent = currentParticipant.language;
    const langOther = otherParticipant.language;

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

    const [responseCurrent, responseOther] = await Promise.all([
      callLLM(promptCurrent, conversationMessages, temperature, maxTokens),
      callLLM(promptOther, conversationMessages, temperature, maxTokens),
    ]);

    let validatedCurrent = responseCurrent;
    let validatedOther = responseOther;

    for (const pattern of FORBIDDEN_OUTPUT) {
      if (pattern.test(validatedCurrent)) {
        console.warn(`Output-Regelbruch (current): ${pattern.source}`);
        validatedCurrent = await callLLM(`${promptCurrent}\n\n${forbiddenOutputRetryNotice(langCurrent)}`, conversationMessages, 0.2, 400);
        break;
      }
    }

    for (const pattern of FORBIDDEN_OUTPUT) {
      if (pattern.test(validatedOther)) {
        console.warn(`Output-Regelbruch (other): ${pattern.source}`);
        validatedOther = await callLLM(`${promptOther}\n\n${forbiddenOutputRetryNotice(langOther)}`, conversationMessages, 0.2, 400);
        break;
      }
    }

    await adminClient.from('messages').insert([
      {
        thread_id,
        sender_type: 'mediator',
        content: validatedCurrent,
        target_user_id: currentParticipant.user_id,
        metadata: { mode, language: langCurrent, bilingual: true },
      },
      {
        thread_id,
        sender_type: 'mediator',
        content: validatedOther,
        target_user_id: otherParticipant.user_id,
        metadata: { mode, language: langOther, bilingual: true },
      },
    ]);

    if (recentMessageRows.length >= 2) {
      try {
        const sharedInput = [
          ...[...recentMessageRows]
            .reverse()
            .slice(-8)
            .map((row) => `${essenceInputLabel(row.sender_type, 'en')}: ${row.content}`),
          `${essenceInputLabel('user', 'en')}: ${messageText}`,
          `${essenceInputLabel('mediator', 'en')}: ${validatedCurrent}`,
          essenceHint(mode, 'en'),
        ].join('\n---\n');

        const sharedEssenceJson = await callLLM(
          buildSharedEssenceExtractionPrompt('en'),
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
        console.error('Shared essence extraction (bilingual) failed:', error);
      }
    }

    if (mode === 'DEESCALATE_REWRITE') {
      try {
        const summaryInput = [
          ...[...recentMessageRows]
            .reverse()
            .slice(-8)
            .map((row) => `${essenceInputLabel(row.sender_type, 'en')}: ${row.content}`),
          `${essenceInputLabel('user', 'en')}: ${messageText}`,
          `${essenceInputLabel('mediator', 'en')}: ${validatedCurrent}`,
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

    return jsonResponse(req, {
      mediator_message: validatedCurrent,
      suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(validatedCurrent) : undefined,
      bilingual: true,
    });
  } catch (error) {
    captureException(error, { functionName: 'mediate', extra: { language } });
    return jsonResponse(
      req,
      {
        error: ERROR_MESSAGES[language].internalError,
        mediator_message: ERROR_MESSAGES[language].internalErrorMessage,
      },
      500,
    );
  }
});

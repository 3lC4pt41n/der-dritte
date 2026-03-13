// ============================================================
// DER DRITTE – Supabase Edge Function: /mediate
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

// ---- CORS Headers ----
const CORS_ALLOWED_ORIGINS = (Deno.env.get('CORS_ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

function isOriginAllowed(req: Request): boolean {
  if (CORS_ALLOWED_ORIGINS.length === 0) {
    return true;
  }

  const origin = req.headers.get('origin');
  if (!origin) {
    return true;
  }

  return CORS_ALLOWED_ORIGINS.includes(origin);
}

function resolveCorsOrigin(req: Request): string {
  if (CORS_ALLOWED_ORIGINS.length === 0) {
    return '*';
  }

  const origin = req.headers.get('origin');
  if (!origin) {
    return CORS_ALLOWED_ORIGINS[0];
  }

  if (CORS_ALLOWED_ORIGINS.includes(origin)) {
    return origin;
  }

  return 'null';
}

function corsHeaders(req: Request): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': resolveCorsOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function jsonResponse(req: Request, payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

// ---- Types ----
type MediationMode = 'PRIVATE_CLARIFY' | 'SHARED_BRIDGE' | 'DEESCALATE_REWRITE';

interface MediationRequestBody {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
  language?: string;
}

interface ThreadMessageRow {
  sender_type: 'user' | 'mediator';
  content: string;
  metadata?: { mode?: MediationMode } | null;
}

interface RoomParticipantRow {
  user_id: string;
  role: 'participant_a' | 'participant_b';
}

interface EssenceRow {
  user_id: string | null;
  content: string;
  version: number;
}

type SupportedLanguage = 'de' | 'en' | 'es' | 'fr' | 'it' | 'ru';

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

function buildPrivateClarifyPrompt(language: SupportedLanguage): string {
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

function buildSharedBridgePrompt(language: SupportedLanguage, messageCount: number, lastModeWasDeescalate: boolean): string {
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

function buildDeescalateRewritePrompt(language: SupportedLanguage): string {
  return `${buildSystemIdentity(language)}

Eine Person hat etwas geschrieben, das eskalierend wirken koennte.
Bewahre den KERN der Aussage. Entferne Vorwuerfe und Verallgemeinerungen.
Verwandle in Ich-Botschaften. Maximal 2 Varianten anbieten.
Kein Urteil ueber die urspruengliche Nachricht. Maximal 80 Woerter.`;
}

function buildEssenceExtractionPrompt(language: SupportedLanguage): string {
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

function buildSharedEssenceExtractionPrompt(language: SupportedLanguage): string {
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

function buildPostConflictSummaryPrompt(language: SupportedLanguage): string {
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

const SAFETY_RESPONSES: Record<SupportedLanguage, string> = {
  de: `Ich moechte kurz innehalten.

Was du gerade geschrieben hast, klingt so, als wuerdest du gerade etwas sehr Schweres tragen.
Ich bin kein Mensch und kann dir nicht die Unterstuetzung geben, die du vielleicht gerade brauchst.

Bitte wende dich an jemanden, der fuer dich da sein kann:

Telefonseelsorge (kostenfrei, 24/7):
0800 111 0 111 oder 0800 111 0 222

Hilfetelefon Gewalt:
116 006

Du bist nicht allein.`,
  en: `I want to pause for a moment.

What you wrote sounds very heavy right now.
I am not a human and I cannot provide the urgent support you may need in this moment.

Please contact direct support now:

Suicide & Crisis Lifeline (US/Canada, 24/7):
Call or text 988

Domestic Violence Hotline (US):
1-800-799-7233

You are not alone.`,
  es: `Quiero hacer una pausa un momento.

Lo que escribiste suena muy duro ahora mismo.
No soy una persona y no puedo darte el apoyo urgente que podrías necesitar en este momento.

Por favor, busca ayuda directa ahora:

Línea de la Vida (México, 24/7):
800 911 2000

Línea Nacional contra la Violencia de Género (España):
016

No estás sola/o.`,
  fr: `Je voudrais faire une pause un instant.

Ce que tu viens d'écrire semble très lourd en ce moment.
Je ne suis pas un humain et je ne peux pas t'apporter l'aide immédiate dont tu as peut-être besoin.

Merci de contacter une aide directe maintenant :

3114 (France, prévention du suicide, 24/7)

3919 (France, violences, 24/7)

Tu n'es pas seul(e).`,
  it: `Voglio fermarmi un attimo.

Quello che hai scritto sembra molto pesante in questo momento.
Non sono una persona e non posso darti il supporto immediato di cui potresti avere bisogno adesso.

Ti prego di contattare subito un aiuto diretto:

Telefono Amico Italia:
0223272327

1522 (numero antiviolenza e stalking)

Non sei sola/o.`,
  ru: `Хочу на минуту остановиться.

То, что ты написал(а), звучит очень тяжело.
Я не человек и не могу дать ту срочную поддержку, которая может быть нужна прямо сейчас.

Пожалуйста, обратись за прямой помощью:

Экстренная служба:
112

Телефон доверия (МЧС России):
8 (495) 400-99-99

Ты не один(одна).`,
};

function getSafetyResponse(language: SupportedLanguage): string {
  return SAFETY_RESPONSES[language] ?? SAFETY_RESPONSES.de;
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

async function callLLM(system: string, messages: { role: string; content: string }[], temperature = 0.4, maxTokens = 500): Promise<string> {
  const apiUrl = Deno.env.get('LLM_API_URL') || 'https://api.openai.com/v1/chat/completions';
  const apiKey = Deno.env.get('LLM_API_KEY')!;
  const model = Deno.env.get('LLM_MODEL') || 'gpt-4o';

  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: system }, ...messages],
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`LLM API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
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

function formatEssenceContext(essenceJson: string, label: string): string {
  try {
    const parsed = JSON.parse(essenceJson) as { needs?: unknown; summary?: unknown; hot_topics?: unknown };
    const lines: string[] = [`[${label}]`];

    const needs = asDisplayValue(parsed.needs);
    if (needs) {
      lines.push(`Beduerfnisse: ${needs}`);
    }

    const summary = asDisplayValue(parsed.summary);
    if (summary) {
      lines.push(`Zusammenfassung: ${summary}`);
    }

    const hotTopics = asDisplayValue(parsed.hot_topics);
    if (hotTopics) {
      lines.push(`Brennpunkte: ${hotTopics}`);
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
  adminClient: ReturnType<typeof createClient>,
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
  const newVersion = latest?.[0] ? latest[0].version + 1 : 1;

  await adminClient.from('essences').insert({
    room_id: roomId,
    user_id: userId,
    kind,
    content,
    version: newVersion,
  });
}

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const MAX_MEDIATIONS_PER_MINUTE = 20;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + 60_000 });
    return true;
  }

  if (entry.count >= MAX_MEDIATIONS_PER_MINUTE) {
    return false;
  }

  entry.count += 1;
  return true;
}

// ---- Main Handler ----

serve(async (req: Request) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    if (!isOriginAllowed(req)) {
      return jsonResponse(req, { error: 'Origin nicht erlaubt' }, 403);
    }
    return new Response('ok', { headers: corsHeaders(req) });
  }

  try {
    if (!isOriginAllowed(req)) {
      return jsonResponse(req, { error: 'Origin nicht erlaubt' }, 403);
    }

    // Auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse(req, { error: 'Nicht authentifiziert' }, 401);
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
      return jsonResponse(req, { error: 'Ungueltige Sitzung' }, 401);
    }

    // Request Body
    const { room_id, thread_id, message, scope, language: preferredLanguage } = (await req.json()) as Partial<MediationRequestBody>;
    const language = resolveLanguage(preferredLanguage, req);

    if (!room_id || !thread_id || !message || !scope) {
      return jsonResponse(req, { error: 'Fehlende Parameter' }, 400);
    }

    if (!checkRateLimit(user.id)) {
      return jsonResponse(
        req,
        {
          error: 'Zu viele Anfragen',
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

    if (!participant) {
      return jsonResponse(req, { error: 'Kein Zugriff' }, 403);
    }

    // Safety Check
    const safetyResponse = getSafetyResponse(language);
    for (const pattern of SAFETY_PATTERNS) {
      if (pattern.test(message)) {
        // Mediator-Safety-Nachricht speichern
        await adminClient.from('messages').insert({
          thread_id,
          sender_type: 'mediator',
          content: safetyResponse,
          metadata: { safety_flag: true },
        });

        return jsonResponse(req, {
          mediator_message: safetyResponse,
          safety_flag: true,
        });
      }
    }

    // Eskalation erkennen
    let isEscalating = false;
    for (const pattern of ESCALATION_PATTERNS) {
      if (pattern.test(message)) {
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

    const recentMessageRows = (recentMessages || []) as ThreadMessageRow[];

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

    const conversationMessages = [...recentMessageRows].reverse().map((m) => ({
      role: m.sender_type === 'user' ? 'user' : 'assistant',
      content: m.content,
    }));

    // Essenz-Kontext fuer Shared Bridge
    if (mode === 'SHARED_BRIDGE') {
      const { data: participants } = await adminClient.from('room_participants').select('user_id, role').eq('room_id', room_id);

      const { data: essences } = await adminClient
        .from('essences')
        .select('*')
        .eq('room_id', room_id)
        .order('version', { ascending: false });

      if (essences?.length && participants?.length) {
        const participantRows = participants as RoomParticipantRow[];
        const essenceRows = essences as EssenceRow[];

        const userA = participantRows.find((p) => p.role === 'participant_a');
        const userB = participantRows.find((p) => p.role === 'participant_b');

        const essA = essenceRows.filter((e) => e.user_id === userA?.user_id);
        const essB = essenceRows.filter((e) => e.user_id === userB?.user_id);

        const essenceContext = [
          essA.length ? formatEssenceContext(essA[0].content, 'ESSENZ PERSON A') : '',
          essB.length ? formatEssenceContext(essB[0].content, 'ESSENZ PERSON B') : '',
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

    // System-Prompt waehlen
    const systemPrompt =
      mode === 'PRIVATE_CLARIFY'
        ? buildPrivateClarifyPrompt(language)
        : mode === 'SHARED_BRIDGE'
          ? buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate)
          : buildDeescalateRewritePrompt(language);

    // LLM Call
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

    // Mediator-Nachricht speichern
    await adminClient.from('messages').insert({
      thread_id,
      sender_type: 'mediator',
      content: mediatorMessage,
      metadata: { mode },
    });

    // Essenz-Extraktion (im privaten Raum, nach genuegend Nachrichten)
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

    // Shared-Essenzen aktualisieren (Gemeinsamkeiten + Brueckentext)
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

    // Nach einer Deeskalation eine kompakte Konflikt-Zusammenfassung speichern.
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

    // Suggested Rewrites extrahieren
    let suggestedRewrites: string[] | undefined;
    if (mode === 'DEESCALATE_REWRITE') {
      const matches = mediatorMessage.match(/"([^"]+)"/g);
      if (matches) {
        suggestedRewrites = matches.slice(0, 2).map((m: string) => m.replace(/"/g, ''));
      }
    }

    return jsonResponse(req, {
      mediator_message: mediatorMessage,
      suggested_rewrites: suggestedRewrites,
    });
  } catch (error) {
    console.error('Mediation error:', error);
    return jsonResponse(
      req,
      {
        error: 'Interner Fehler',
        mediator_message: 'Entschuldige, ich konnte gerade nicht antworten. Versuch es bitte gleich noch einmal.',
      },
      500,
    );
  }
});

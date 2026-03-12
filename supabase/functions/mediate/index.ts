// ============================================================
// DER DRITTE – Supabase Edge Function: /mediate
// ============================================================

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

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
}

interface ThreadMessageRow {
  sender_type: 'user' | 'mediator';
  content: string;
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

// ---- System Prompts ----

const SYSTEM_IDENTITY = `Du bist "Der Dritte" – ein gemeinsamer digitaler Freund zweier Menschen, die sich besser verstehen wollen.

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
- Deutsch, klar, warm, ruhig
- Kurze Saetze. Keine Floskeln.
- Keine Emojis. Kein uebertriebenes Mitgefuehl.
- Du sprichst die Person mit "du" an.`;

const PRIVATE_CLARIFY_PROMPT = `${SYSTEM_IDENTITY}

Du befindest dich im PRIVATEN RAUM mit einer Person.
Nichts, was hier gesagt wird, geht ungefiltert an die andere Person.

Deine Aufgabe:
1. Zuhoeren und neutral spiegeln: "Was ich bei dir hoere..."
2. Moegliche Beduerfnisse benennen (nicht deuten, sondern anbieten)
3. Maximal 2 Ich-Satz-Vorschlaege formulieren
4. Eine klaerende Frage stellen

Fasse dich kurz. Maximal 150 Woerter.
Wenn die Person wuetend ist: Wut anerkennen, nicht beschwichtigen.
Schlage NIEMALS vor, was die andere Person denken oder fuehlen koennte.`;

const SHARED_BRIDGE_PROMPT = `${SYSTEM_IDENTITY}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Du hast Zugang zu den Essenzen (nicht Rohtexten!) beider privater Raeume.
Du zitierst NIEMALS woertlich aus den privaten Raeumen.

Deine Aufgabe:
1. Das gemeinsame Thema benennen
2. Was Person A wichtig ist (neutral, aus der Essenz)
3. Was Person B wichtig ist (neutral, aus der Essenz)
4. Ueberschneidungen hervorheben
5. 2 Gespraechseinstiege vorschlagen

Absolute Neutralitaet. Maximal 120 Woerter.`;

const DEESCALATE_REWRITE_PROMPT = `${SYSTEM_IDENTITY}

Eine Person hat etwas geschrieben, das eskalierend wirken koennte.
Bewahre den KERN der Aussage. Entferne Vorwuerfe und Verallgemeinerungen.
Verwandle in Ich-Botschaften. Maximal 2 Varianten anbieten.
Kein Urteil ueber die urspruengliche Nachricht. Maximal 80 Woerter.`;

const ESSENCE_EXTRACTION_PROMPT = `${SYSTEM_IDENTITY}

Extrahiere die Essenz der folgenden Nachrichten als JSON:
{
  "needs": "Die 2-3 wichtigsten Beduerfnisse (kurz, neutral)",
  "summary": "Neutrale Zusammenfassung in max 2 Saetzen",
  "hot_topics": "Die 1-2 Themen mit der meisten Energie"
}
Formuliere ALLES so, dass es der anderen Person gezeigt werden koennte, ohne zu verletzen.
Antwort NUR als JSON.`;

const SHARED_ESSENCE_EXTRACTION_PROMPT = `${SYSTEM_IDENTITY}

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

const SAFETY_RESPONSE = `Ich moechte kurz innehalten.

Was du gerade geschrieben hast, klingt so, als wuerdest du gerade etwas sehr Schweres tragen.
Ich bin kein Mensch und kann dir nicht die Unterstuetzung geben, die du vielleicht gerade brauchst.

Bitte wende dich an jemanden, der fuer dich da sein kann:

Telefonseelsorge (kostenfrei, 24/7):
0800 111 0 111 oder 0800 111 0 222

Hilfetelefon Gewalt:
116 006

Du bist nicht allein.`;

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

  // EN
  /you (are|were) (always|never)/i,
  /every (single )?time/i,
  /i hate you/i,
  /you (don'?t|never) understand/i,
  /shut (the fuck )?up/i,
  /fuck you/i,
  /you (idiot|asshole|bitch|bastard)/i,
  /i want a divorce/i,

  // ES
  /siempre (eres|haces|dices)/i,
  /te odio/i,
  /c[aá]llate/i,
  /eres un(a)? (idiota|imb[eé]cil)/i,
  /quiero el divorcio/i,

  // FR
  /tu (es|fais) toujours/i,
  /je te d[eé]teste/i,
  /ta gueule/i,
  /tu es un(e)? (idiot|imb[eé]cile|connard)/i,

  // IT
  /ti odio/i,
  /stai zitto/i,
  /sei un(a)? (idiota|stronzo)/i,

  // RU
  /я тебя ненавижу/i,
  /заткнись/i,
  /ты (идиот|дура|придурок)/i,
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

type EssenceKind = 'needs' | 'summary' | 'hot_topics' | 'agreements' | 'bridge';

interface SharedEssencePayload {
  agreements?: string;
  bridge?: string;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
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
    const { room_id, thread_id, message, scope } = (await req.json()) as Partial<MediationRequestBody>;

    if (!room_id || !thread_id || !message || !scope) {
      return jsonResponse(req, { error: 'Fehlende Parameter' }, 400);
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
    for (const pattern of SAFETY_PATTERNS) {
      if (pattern.test(message)) {
        // Mediator-Safety-Nachricht speichern
        await adminClient.from('messages').insert({
          thread_id,
          sender_type: 'mediator',
          content: SAFETY_RESPONSE,
          metadata: { safety_flag: true },
        });

        return jsonResponse(req, {
          mediator_message: SAFETY_RESPONSE,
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

    // Modus bestimmen
    let mode: MediationMode = 'PRIVATE_CLARIFY';
    if (scope === 'shared' && isEscalating) {
      mode = 'DEESCALATE_REWRITE';
    } else if (scope === 'shared') {
      mode = 'SHARED_BRIDGE';
    }

    // Letzte Nachrichten laden
    const { data: recentMessages } = await adminClient
      .from('messages')
      .select('*')
      .eq('thread_id', thread_id)
      .order('created_at', { ascending: false })
      .limit(12);

    const conversationMessages = ((recentMessages || []) as ThreadMessageRow[]).reverse().map((m) => ({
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
          essA.length ? `Essenz Person A: ${essA[0].content}` : '',
          essB.length ? `Essenz Person B: ${essB[0].content}` : '',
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
            content: 'Verstanden. Ich nutze diese Essenzen neutral, ohne sie woertlich zu zitieren.',
          });
        }
      }
    }

    // Aktuelle Nachricht anfuegen
    conversationMessages.push({ role: 'user', content: message });

    // System-Prompt waehlen
    const systemPrompt =
      mode === 'PRIVATE_CLARIFY' ? PRIVATE_CLARIFY_PROMPT : mode === 'SHARED_BRIDGE' ? SHARED_BRIDGE_PROMPT : DEESCALATE_REWRITE_PROMPT;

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
    if (mode === 'PRIVATE_CLARIFY' && (recentMessages?.length || 0) >= 4) {
      try {
        const userMsgs = ((recentMessages || []) as ThreadMessageRow[])
          .filter((m) => m.sender_type === 'user')
          .map((m) => m.content)
          .join('\n---\n');

        const essenceJson = await callLLM(ESSENCE_EXTRACTION_PROMPT, [{ role: 'user', content: userMsgs }], 0.2, 300);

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
    if (scope === 'shared' && (recentMessages?.length || 0) >= 2) {
      try {
        const sharedInput = [
          ...((recentMessages || []) as ThreadMessageRow[])
            .reverse()
            .slice(-8)
            .map((row) => `${row.sender_type === 'user' ? 'Person' : 'Der Dritte'}: ${row.content}`),
          `Person: ${message}`,
          `Der Dritte: ${mediatorMessage}`,
          mode === 'DEESCALATE_REWRITE'
            ? 'Hinweis: Es gab Eskalationsanzeichen. Formuliere den Brueckentext bewusst deeskalierend.'
            : 'Hinweis: Formuliere den Brueckentext neutral und strukturiert.',
        ].join('\n---\n');

        const sharedEssenceJson = await callLLM(SHARED_ESSENCE_EXTRACTION_PROMPT, [{ role: 'user', content: sharedInput }], 0.2, 250);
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

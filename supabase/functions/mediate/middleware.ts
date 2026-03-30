// ============================================================
// DER DRITTE – Auth, Validation & Access-Check Middleware
// ============================================================
// Extracts the cross-cutting concerns from the main handler:
// 1. CORS checks
// 2. Auth token → user resolution
// 3. Request body parsing & validation
// 4. Rate limiting
// 5. Participant & thread access verification
// 6. Room status validation
// ============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import { jsonResponse } from '../_shared/cors.ts';
import { isThreadScopeCompatible, type RoomParticipantRole } from './threadAccess.ts';
import type {
  MediationRequestBody,
  SupportedLanguage,
  ThreadAccessRow,
  EdgeSupabaseClient,
  RoomStatus,
  RelationshipType,
  TransitionMode,
  IntensityAssessment,
  IntensityTrail,
} from './types.ts';
import { resolveLanguage, checkRateLimit } from './essence-generator.ts';
import { ERROR_MESSAGES, SHARED_ROOM_NOT_ACTIVE_MESSAGES } from './prompts/shared.ts';

// ---- Types ----

export interface AuthenticatedContext {
  user: { id: string; email?: string };
  userClient: EdgeSupabaseClient;
  adminClient: EdgeSupabaseClient;
}

export interface ValidatedRequest {
  room_id: string;
  thread_id: string;
  scope: 'private' | 'shared';
  action:
    | 'mediate'
    | 'translate'
    | 'bootstrap_private'
    | 'bootstrap_shared'
    | 'send_shared'
    | 'generate_essence'
    | 'confirm_contract'
    | 'get_contract';
  messageText: string;
  messageIdToTranslate?: string;
  language: SupportedLanguage;
  participantRole: RoomParticipantRole;
  roomStatus: RoomStatus;
  relationshipType: RelationshipType;
  transitionMode: TransitionMode | null;
  intensityAssessment: IntensityAssessment | null;
  intensityTrail: IntensityTrail | null;
  diagnosticDelivered: boolean;
  memoryAbGroup?: string;
}

const ROOM_METADATA_SELECT = 'status, relationship_type, transition_mode, intensity_assessment, intensity_trail, diagnostic_delivered';
const ROOM_METADATA_SELECT_WITHOUT_DIAGNOSTIC = 'status, relationship_type, transition_mode, intensity_assessment, intensity_trail';
const ROOM_METADATA_SELECT_LEGACY = 'status, relationship_type, transition_mode, intensity_assessment';
const ROOM_METADATA_SELECT_MINIMAL = 'status';

function shouldApplyRateLimit(action: ValidatedRequest['action']): boolean {
  // Rate limiting is meant to throttle actual mediation turns.
  // Control actions must stay responsive so users can open the
  // shared room, confirm rules, or recover from UI retries.
  return action === 'mediate';
}

// ---- Auth ----

export function authenticateRequest(req: Request): AuthenticatedContext | Response {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse(req, { error: ERROR_MESSAGES.de.notAuthenticated }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  }) as EdgeSupabaseClient;

  const adminClient: EdgeSupabaseClient = createClient(supabaseUrl, supabaseServiceKey);

  // user is resolved asynchronously in validateRequest — we return the clients here
  return { user: { id: '' }, userClient, adminClient };
}

// ---- Full Validation Pipeline ----
// Combines auth, body parsing, rate limiting, and access checks in a single function.
// Returns either a ValidatedRequest or an error Response.

export async function validateRequest(req: Request, ctx: AuthenticatedContext): Promise<ValidatedRequest | Response> {
  // Verify user
  const {
    data: { user },
    error: userError,
  } = await ctx.userClient.auth.getUser();
  if (userError || !user) {
    return jsonResponse(req, { error: ERROR_MESSAGES.de.invalidSession }, 401);
  }

  ctx.user = user;

  // Parse body
  const body = (await req.json()) as Partial<MediationRequestBody>;
  const {
    room_id,
    thread_id,
    scope,
    language: preferredLanguage,
    action: rawAction,
    message_id: messageIdToTranslate,
    memory_ab_group,
  } = body;
  const language = resolveLanguage(preferredLanguage, req);

  if (!room_id || !thread_id || !scope) {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].missingParams }, 400);
  }

  if (
    rawAction &&
    rawAction !== 'mediate' &&
    rawAction !== 'translate' &&
    rawAction !== 'bootstrap_private' &&
    rawAction !== 'bootstrap_shared' &&
    rawAction !== 'send_shared' &&
    rawAction !== 'generate_essence' &&
    rawAction !== 'confirm_contract' &&
    rawAction !== 'get_contract'
  ) {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].invalidAction }, 400);
  }

  const action = (rawAction ?? 'mediate') as
    | 'mediate'
    | 'translate'
    | 'bootstrap_private'
    | 'bootstrap_shared'
    | 'send_shared'
    | 'generate_essence'
    | 'confirm_contract'
    | 'get_contract';
  const message = body.message;
  const messageText = typeof message === 'string' ? message.trim() : '';

  if ((action === 'mediate' || action === 'send_shared') && !messageText) {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].missingParams }, 400);
  }

  // Rate limit only actual mediation turns. Control actions like
  // contract confirmation must never be blocked by chat throughput.
  if (shouldApplyRateLimit(action)) {
    const rateLimitResult = await checkRateLimit(ctx.adminClient, user.id);
    if (rateLimitResult === null) {
      return jsonResponse(
        req,
        { error: ERROR_MESSAGES[language].internalError, mediator_message: ERROR_MESSAGES[language].internalErrorMessage },
        503,
      );
    }
    if (!rateLimitResult) {
      return jsonResponse(req, { error: ERROR_MESSAGES[language].tooManyRequests, mediator_message: getRateLimitMessage(language) }, 429);
    }
  }

  // Participant check
  const { data: participant } = await ctx.adminClient
    .from('room_participants')
    .select('role')
    .eq('room_id', room_id)
    .eq('user_id', user.id)
    .single();

  const participantAccess = participant as { role: RoomParticipantRole } | null;
  if (!participantAccess) {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
  }

  // Thread access
  const { data: threadRecord, error: threadLookupError } = await ctx.adminClient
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

  // Room status
  const roomLookup = await loadRoomMetadata(ctx.adminClient, room_id);

  const { data: roomRecord, error: roomLookupError } = roomLookup;

  if (roomLookupError || !roomRecord) {
    console.error('Room status lookup failed:', roomLookupError);
    return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
  }

  const typedRoomRecord = roomRecord as {
    status: RoomStatus;
    relationship_type?: RelationshipType | null;
    transition_mode?: TransitionMode | null;
    intensity_assessment?: IntensityAssessment | null;
    intensity_trail?: IntensityTrail | null;
    diagnostic_delivered?: boolean | null;
  };
  const roomStatus = typedRoomRecord.status;

  // Scope vs status validation
  if (scope === 'shared' && roomStatus !== 'shared_active' && roomStatus !== 'active') {
    return jsonResponse(
      req,
      {
        error: ERROR_MESSAGES[language].invalidAction,
        mediator_message: SHARED_ROOM_NOT_ACTIVE_MESSAGES[language],
      },
      409,
    );
  }

  if (scope === 'private' && roomStatus === 'closed') {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].noAccess }, 403);
  }

  return {
    room_id,
    thread_id,
    scope: scope as 'private' | 'shared',
    action,
    messageText,
    messageIdToTranslate: messageIdToTranslate ?? undefined,
    language,
    participantRole: participantAccess.role,
    roomStatus,
    relationshipType: typedRoomRecord.relationship_type ?? 'partner',
    transitionMode: typedRoomRecord.transition_mode ?? null,
    intensityAssessment: typedRoomRecord.intensity_assessment ?? null,
    intensityTrail: typedRoomRecord.intensity_trail ?? null,
    diagnosticDelivered: typedRoomRecord.diagnostic_delivered ?? false,
    memoryAbGroup: memory_ab_group,
  };
}

// ---- Helpers ----

function isMissingColumnError(error: { code?: string | null; message?: string | null } | null, column: string): boolean {
  if (!error) {
    return false;
  }

  return `${error.code ?? ''}` === '42703' || `${error.message ?? ''}`.toLowerCase().includes(column.toLowerCase());
}

async function loadRoomMetadata(adminClient: EdgeSupabaseClient, roomId: string) {
  let roomLookup = await adminClient.from('rooms').select(ROOM_METADATA_SELECT).eq('id', roomId).single();

  if (isMissingColumnError(roomLookup.error, 'diagnostic_delivered')) {
    console.warn('rooms.diagnostic_delivered is not available yet. Falling back to room metadata lookup without the diagnostic flag.');
    roomLookup = await adminClient.from('rooms').select(ROOM_METADATA_SELECT_WITHOUT_DIAGNOSTIC).eq('id', roomId).single();
  }

  if (isMissingColumnError(roomLookup.error, 'intensity_trail')) {
    console.warn('rooms.intensity_trail is not available yet. Falling back to legacy room metadata lookup.');
    roomLookup = await adminClient.from('rooms').select(ROOM_METADATA_SELECT_LEGACY).eq('id', roomId).single();
  }

  if (
    isMissingColumnError(roomLookup.error, 'relationship_type') ||
    isMissingColumnError(roomLookup.error, 'transition_mode') ||
    isMissingColumnError(roomLookup.error, 'intensity_assessment')
  ) {
    console.warn('rooms metadata columns are only partially available. Falling back to minimal room status lookup.');
    roomLookup = await adminClient.from('rooms').select(ROOM_METADATA_SELECT_MINIMAL).eq('id', roomId).single();
  }

  return roomLookup;
}

function getRateLimitMessage(language: SupportedLanguage): string {
  const messages: Record<SupportedLanguage, string> = {
    de: 'Du schreibst gerade sehr schnell. Mach bitte eine kurze Pause und versuche es gleich noch einmal.',
    en: 'You are sending very quickly right now. Please take a short pause and try again in a moment.',
    el: 'Στέλνεις πολύ γρήγορα αυτή τη στιγμή. Κάνε μια μικρή παύση και προσπάθησε ξανά σε λίγο.',
    sq: 'Po dërgon shumë shpejt tani. Bëj një pauzë të shkurtër dhe provo sërish pas pak.',
    ro: 'Trimiți foarte repede acum. Te rog ia o scurtă pauză și încearcă din nou imediat.',
    bg: 'В момента изпращаш много бързо. Направи кратка пауза и опитай отново след малко.',
    es: 'Estás enviando mensajes muy rápido. Haz una pausa breve e inténtalo de nuevo en un momento.',
    fr: 'Tu envoies des messages très vite en ce moment. Fais une courte pause puis réessaie dans un instant.',
    it: 'Stai inviando messaggi molto velocemente. Fai una breve pausa e riprova tra poco.',
    ru: 'Сейчас ты отправляешь сообщения очень быстро. Сделай короткую паузу и попробуй снова чуть позже.',
    pt: 'Estas a enviar mensagens muito depressa. Faz uma pequena pausa e tenta de novo dentro de instantes.',
    tr: 'Su anda cok hizli mesaj gonderiyorsun. Kisa bir ara verip birazdan tekrar dene.',
    ar: 'أنت ترسل الرسائل بسرعة كبيرة الآن. خذ/ي استراحة قصيرة ثم حاول/ي مرة أخرى بعد لحظات.',
    he: 'את/ה שולח/ת עכשיו הודעות מהר מאוד. קח/י הפסקה קצרה ונסה/י שוב בעוד רגע.',
    hi: 'आप अभी बहुत तेज़ी से संदेश भेज रहे हैं। कृपया थोड़ी देर रुकें और फिर दोबारा कोशिश करें।',
    bn: 'আপনি এখন খুব দ্রুত বার্তা পাঠাচ্ছেন। একটু বিরতি নিয়ে তারপর আবার চেষ্টা করুন।',
    ja: '今はとても速いペースでメッセージを送っています。少し間を置いてから、もう一度試してください。',
    ko: '지금 메시지를 너무 빠르게 보내고 있습니다. 잠시 쉬었다가 다시 시도해 주세요.',
    zh: '你现在发送得太快了。请先稍微停一下，过一会儿再试。',
    id: 'Saat ini kamu mengirim terlalu cepat. Tolong jeda sebentar lalu coba lagi.',
    fa: 'الان داری خیلی سریع پیام می‌فرستی. لطفاً یک مکث کوتاه کن و کمی بعد دوباره تلاش کن.',
    ur: 'آپ اس وقت بہت تیزی سے پیغامات بھیج رہے ہیں۔ براہِ کرم تھوڑا سا وقفہ لیں اور پھر دوبارہ کوشش کریں۔',
    nl: 'Je verstuurt nu erg snel berichten. Neem even een korte pauze en probeer het zo opnieuw.',
    da: 'Du sender meget hurtigt lige nu. Tag en kort pause, og prøv igen om et øjeblik.',
    pl: 'Wysylasz teraz wiadomosci bardzo szybko. Zrob krotka przerwe i sprobuj ponownie za chwile.',
    uk: 'Зараз ти надсилаєш повідомлення дуже швидко. Зроби коротку паузу і спробуй ще раз за мить.',
  };
  return messages[language];
}

export function isErrorResponse(value: ValidatedRequest | Response): value is Response {
  return value instanceof Response;
}

export { shouldApplyRateLimit };

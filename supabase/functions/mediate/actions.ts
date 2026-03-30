// ============================================================
// DER DRITTE – Action Handlers for /mediate
// ============================================================

import { jsonResponse } from '../_shared/cors.ts';
import type { EdgeSupabaseClient, IntensityTrail, MessageForTranslationRow, MessageVisibility, SharedMode, SupportedLanguage } from './types.ts';
import type { RoomParticipantRole } from './threadAccess.ts';
import { ERROR_MESSAGES } from './prompts/shared.ts';
import { callLLM } from './llm.ts';
import { buildPrivateBootstrapGreeting, buildTranslationPrompt } from './prompts/private.ts';
import { buildSharedBootstrapGreeting } from './prompts/shared-bootstrap.ts';
import { getParticipantLanguages, triggerGfkEssenceGeneration } from './essence-generator.ts';
import { confirmProcessContract, ensureProcessContractExists, getLocalizedRules } from './process-contract.ts';
import { evaluateSharedMessage, type GateResult } from './message-gate.ts';
import { buildMediatedReframePrompt } from './prompts/mediated-reframe.ts';
import { buildInterjectionPrompt } from './prompts/interjection.ts';

interface TranslateActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  scope: 'private' | 'shared';
  threadId: string;
  messageIdToTranslate: string | null;
  userId: string;
  language: SupportedLanguage;
}

export async function handleTranslateAction(params: TranslateActionParams): Promise<Response> {
  const { req, adminClient, scope, threadId, messageIdToTranslate, userId, language } = params;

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
    .eq('thread_id', threadId)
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

  if (translationSource.sender_user_id === userId) {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].ownMessage }, 400);
  }

  const translatedMessage = await callLLM(
    buildTranslationPrompt(language),
    [{ role: 'user', content: translationSource.content }],
    0.2,
    400,
  );

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
    content: translatedMessage,
    target_user_id: userId,
    metadata: {
      phase: 'final_answer',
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

interface BootstrapPrivateActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  scope: 'private' | 'shared';
  threadId: string;
  participantRole: RoomParticipantRole;
  language: SupportedLanguage;
}

export async function handleBootstrapPrivateAction(params: BootstrapPrivateActionParams): Promise<Response> {
  const { req, adminClient, scope, threadId, participantRole, language } = params;

  if (scope !== 'private') {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].invalidAction }, 400);
  }

  const { data: existingMediatorMessage } = await adminClient
    .from('messages')
    .select('id, content')
    .eq('thread_id', threadId)
    .eq('sender_type', 'mediator')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existingMediatorMessage) {
    return jsonResponse(req, {
      bootstrapped: false,
      mediator_message: (existingMediatorMessage as { content: string }).content,
    });
  }

  const bootstrapMessage = buildPrivateBootstrapGreeting(language, participantRole);

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
    content: bootstrapMessage,
    metadata: {
      mode: 'PRIVATE_INTAKE',
      phase: 'final_answer',
      bootstrap: true,
      bootstrap_for_role: participantRole,
    },
  });

  return jsonResponse(req, {
    bootstrapped: true,
    mediator_message: bootstrapMessage,
  });
}

interface ManualEssenceActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  roomId: string;
  language: SupportedLanguage;
}

export async function handleManualEssenceAction(params: ManualEssenceActionParams): Promise<Response> {
  const { req, adminClient, roomId, language } = params;
  const participantLangs = await getParticipantLanguages(adminClient, roomId);
  const langA = participantLangs.userA?.language ?? language;
  const langB = participantLangs.userB?.language ?? language;

  await triggerGfkEssenceGeneration(adminClient, roomId, 'manual', langA, langB);

  return jsonResponse(req, {
    requested: true,
    trigger_phase: 'manual',
  });
}

// ---- DR S4: Process Contract Confirmation ----

interface ConfirmContractActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  roomId: string;
  participantRole: RoomParticipantRole;
  language: SupportedLanguage;
}

export async function handleConfirmContractAction(params: ConfirmContractActionParams): Promise<Response> {
  const { req, adminClient, roomId, participantRole, language } = params;

  if (participantRole !== 'participant_a' && participantRole !== 'participant_b') {
    return jsonResponse(
      req,
      {
        error: language === 'de' ? 'Nur Teilnehmer können bestätigen.' : 'Only participants can confirm.',
      },
      403,
    );
  }

  const existing = await ensureProcessContractExists(adminClient, roomId);
  if (!existing) {
    return jsonResponse(
      req,
      {
        error: language === 'de' ? 'Prozess-Vertrag konnte nicht geladen werden.' : 'Process contract could not be loaded.',
      },
      500,
    );
  }

  const updated = await confirmProcessContract(adminClient, roomId, participantRole);

  if (!updated) {
    return jsonResponse(
      req,
      {
        error: language === 'de' ? 'Prozess-Vertrag konnte nicht bestätigt werden.' : 'Process contract could not be confirmed.',
      },
      500,
    );
  }

  const bothConfirmed = updated.confirmed_a && updated.confirmed_b;

  return jsonResponse(req, {
    confirmed: true,
    both_confirmed: bothConfirmed,
    my_role: participantRole,
    contract: {
      rules: getLocalizedRules(updated.rules, language),
      confirmed_a: updated.confirmed_a,
      confirmed_b: updated.confirmed_b,
    },
  });
}

// ---- DR S4: Get Process Contract (for UI rendering) ----

interface GetContractActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  roomId: string;
  participantRole: RoomParticipantRole;
  language: SupportedLanguage;
}

export async function handleGetContractAction(params: GetContractActionParams): Promise<Response> {
  const { req, adminClient, roomId, participantRole, language } = params;

  const contract = await ensureProcessContractExists(adminClient, roomId);

  if (!contract) {
    return jsonResponse(
      req,
      {
        error: language === 'de' ? 'Prozess-Vertrag konnte nicht geladen werden.' : 'Process contract could not be loaded.',
      },
      500,
    );
  }

  return jsonResponse(req, {
    contract: {
      id: contract.id,
      rules: getLocalizedRules(contract.rules, language),
      confirmed_a: contract.confirmed_a,
      confirmed_b: contract.confirmed_b,
    },
    my_role: participantRole,
  });
}

// ---- Bootstrap Shared Room Opening Statement ----

interface BootstrapSharedActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  scope: 'private' | 'shared';
  threadId: string;
  roomId: string;
  language: SupportedLanguage;
}

export async function handleBootstrapSharedAction(params: BootstrapSharedActionParams): Promise<Response> {
  const { req, adminClient, scope, threadId, roomId, language } = params;

  if (scope !== 'shared') {
    return jsonResponse(req, { error: ERROR_MESSAGES[language].invalidAction }, 400);
  }

  // Idempotency: if a mediator message already exists in this shared thread, skip
  const { data: existingMediatorMessage } = await adminClient
    .from('messages')
    .select('id, content')
    .eq('thread_id', threadId)
    .eq('sender_type', 'mediator')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existingMediatorMessage) {
    return jsonResponse(req, {
      bootstrapped: false,
      mediator_message: (existingMediatorMessage as { content: string }).content,
    });
  }

  // Fetch the room title for context in the greeting
  const { data: roomRow } = await adminClient
    .from('rooms')
    .select('title, transition_mode')
    .eq('id', roomId)
    .maybeSingle();

  const roomTitle = (roomRow as { title?: string } | null)?.title ?? undefined;
  const transitionMode = (roomRow as { transition_mode?: string } | null)?.transition_mode ?? undefined;
  const isAsync = transitionMode === 'ASYNC_SHARED';

  const bootstrapMessage = buildSharedBootstrapGreeting(language, roomTitle, isAsync);

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
    content: bootstrapMessage,
    metadata: {
      mode: 'SHARED_BRIDGE',
      phase: 'final_answer',
      bootstrap: true,
      bootstrap_scope: 'shared',
    },
  });

  return jsonResponse(req, {
    bootstrapped: true,
    mediator_message: bootstrapMessage,
  });
}

// ============================================================
// Shared Room v2: Per-Message Gate — send_shared Action
// ============================================================
// Replaces client-side message insertion for shared scope.
// The Edge Function evaluates the message, inserts it with a
// visibility flag, and optionally generates a mediator reframe
// or interjection.
//
// See: docs/decisions/adr-shared-room-v2.md
// ============================================================

interface SendSharedActionParams {
  req: Request;
  adminClient: EdgeSupabaseClient;
  userId: string;
  roomId: string;
  threadId: string;
  messageText: string;
  language: SupportedLanguage;
}

export async function handleSendSharedAction(params: SendSharedActionParams): Promise<Response> {
  const { req, adminClient, userId, roomId, threadId, messageText, language } = params;

  // 1. Load room context for gate evaluation
  const { data: roomRow } = await adminClient
    .from('rooms')
    .select('shared_mode, intensity_trail, relationship_type')
    .eq('id', roomId)
    .maybeSingle();

  const sharedMode: SharedMode = (roomRow as Record<string, unknown> | null)?.shared_mode === 'async' ? 'async' : 'sync';
  const intensityTrail = (roomRow as Record<string, unknown> | null)?.intensity_trail as IntensityTrail | null;
  const relationshipType = ((roomRow as Record<string, unknown> | null)?.relationship_type as string) || 'friends';

  // 2. Load recent messages for context
  const { data: recentRows } = await adminClient
    .from('messages')
    .select('content, sender_type, sender_user_id, target_user_id, metadata')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: false })
    .limit(8);

  const recentMessages = (recentRows ?? []).reverse() as Array<{
    sender_type: 'user' | 'mediator';
    sender_user_id?: string | null;
    target_user_id?: string | null;
    content: string;
    metadata?: Record<string, unknown> | null;
  }>;

  // 3. Evaluate message through the gate
  const gateResult: GateResult = evaluateSharedMessage(
    messageText,
    recentMessages,
    relationshipType as 'work' | 'friends' | 'partner' | 'family',
    intensityTrail,
  );

  // 4. Check recipient full_mediation override
  const { data: recipientParticipant } = await adminClient
    .from('room_participants')
    .select('full_mediation')
    .eq('room_id', roomId)
    .neq('user_id', userId)
    .maybeSingle();

  const recipientWantsFullMediation = (recipientParticipant as { full_mediation?: boolean } | null)?.full_mediation === true;
  const finalShouldMediate = gateResult.shouldMediate || recipientWantsFullMediation;
  const visibility: MessageVisibility = finalShouldMediate ? 'mediated' : 'direct';

  // 5. Insert user message with visibility flag
  const { data: insertedMessage, error: insertError } = await adminClient
    .from('messages')
    .insert({
      thread_id: threadId,
      content: messageText,
      sender_type: 'user',
      sender_user_id: userId,
      visibility,
      metadata: {
        gate_result: {
          reason: gateResult.reason,
          signals: gateResult.signals,
          intensity: gateResult.intensity,
          shouldMediate: gateResult.shouldMediate,
          shouldInterject: gateResult.shouldInterject,
          recipientOverride: recipientWantsFullMediation,
        },
      },
    })
    .select('id')
    .single();

  if (insertError) {
    console.error('Failed to insert shared message:', insertError);
    return jsonResponse(req, { error: ERROR_MESSAGES[language].internalError }, 500);
  }

  const messageId = (insertedMessage as { id: string }).id;

  // eslint-disable-next-line no-console
  console.info('[message-gate]', {
    roomId,
    messageId,
    visibility,
    reason: gateResult.reason,
    signals: gateResult.signals,
    sharedMode,
    recipientOverride: recipientWantsFullMediation,
  });

  // 6. If mediated → generate mediator reframe
  if (finalShouldMediate) {
    const senderLabel = language === 'de' ? 'deinem Gegenüber' : 'the other person';
    const reframePrompt = buildMediatedReframePrompt(language, messageText, senderLabel, gateResult.reason);

    try {
      const reframedText = await callLLM(reframePrompt, [], 0.3, 300);

      await adminClient.from('messages').insert({
        thread_id: threadId,
        sender_type: 'mediator',
        content: reframedText,
        metadata: {
          mode: 'SHARED_BRIDGE',
          phase: 'final_answer',
          gate_mediated: true,
          source_message_id: messageId,
          gate_reason: gateResult.reason,
        },
      });

      return jsonResponse(req, {
        message_id: messageId,
        visibility,
        gate_result: gateResult.reason,
        mediator_reframe: true,
      });
    } catch (err) {
      // Fail-open: if LLM fails, the original message stays mediated (invisible to other)
      // but no reframe is posted. Log and return.
      console.error('Mediated reframe LLM call failed:', err);
      return jsonResponse(req, {
        message_id: messageId,
        visibility,
        gate_result: gateResult.reason,
        mediator_reframe: false,
        reframe_error: true,
      });
    }
  }

  // 7. If direct + shouldInterject → post mediator interjection after the message
  if (gateResult.shouldInterject) {
    const interjectionPrompt = buildInterjectionPrompt(language, gateResult.signals);

    try {
      const interjectionText = await callLLM(interjectionPrompt, [], 0.3, 200);

      await adminClient.from('messages').insert({
        thread_id: threadId,
        sender_type: 'mediator',
        content: interjectionText,
        metadata: {
          mode: 'SHARED_BRIDGE',
          phase: 'final_answer',
          gate_interjection: true,
          gate_reason: gateResult.reason,
        },
      });
    } catch (err) {
      // Fail-open: interjection is non-critical, don't block the message
      console.error('Interjection LLM call failed (non-blocking):', err);
    }
  }

  // 8. Return success — barrier check and full mediation flow happen separately
  // via the standard 'mediate' action when both participants have written (sync mode)
  // or immediately in async mode (handled by the caller in index.ts)
  return jsonResponse(req, {
    message_id: messageId,
    visibility,
    gate_result: gateResult.reason,
    shared_mode: sharedMode,
  });
}

// ============================================================
// DER DRITTE – Action Handlers for /mediate
// ============================================================

import { jsonResponse } from '../_shared/cors.ts';
import type { EdgeSupabaseClient, MessageForTranslationRow, SupportedLanguage } from './types.ts';
import type { RoomParticipantRole } from './threadAccess.ts';
import { ERROR_MESSAGES } from './prompts/shared.ts';
import { callLLM } from './llm.ts';
import { buildPrivateBootstrapGreeting, buildTranslationPrompt } from './prompts/private.ts';
import { getParticipantLanguages, triggerGfkEssenceGeneration } from './essence-generator.ts';
import { confirmProcessContract, ensureProcessContractExists, getLocalizedRules } from './process-contract.ts';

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

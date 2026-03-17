// ============================================================
// DER DRITTE – Mediation Flow Execution
// ============================================================

import type { EdgeSupabaseClient, MediationMode, SupportedLanguage } from './types.ts';
import type { ConversationContextResult } from './context-builder.ts';
import { callLLM, FORBIDDEN_OUTPUT, forbiddenOutputRetryNotice, extractRewrites } from './llm.ts';
import { isPrivateMode } from './routing.ts';
import { buildSingleLanguagePrompt, buildBilingualPrompts } from './stage-routing.ts';
import { persistSingleMediatorMessage, persistBilingualMediatorMessages } from './message-persistence.ts';
import {
  extractPrivateEssence,
  extractSharedEssence,
  extractPostConflictSummary,
  getParticipantLanguages,
  triggerGfkEssenceGeneration,
} from './essence-generator.ts';

interface LlmConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

async function enforceOutputRules(
  systemPrompt: string,
  conversationMessages: LlmConversationMessage[],
  language: SupportedLanguage,
  temperature: number,
  maxTokens: number,
): Promise<string> {
  let mediatorMessage = await callLLM(systemPrompt, conversationMessages, temperature, maxTokens);

  for (const pattern of FORBIDDEN_OUTPUT) {
    if (pattern.test(mediatorMessage)) {
      console.warn(`Output-Regelbruch: ${pattern.source}`);
      mediatorMessage = await callLLM(`${systemPrompt}\n\n${forbiddenOutputRetryNotice(language)}`, conversationMessages, 0.2, 400);
      break;
    }
  }

  return mediatorMessage;
}

interface RunSingleLanguageFlowParams {
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  userId: string;
  scope: 'private' | 'shared';
  mode: MediationMode;
  language: SupportedLanguage;
  messageText: string;
  context: ConversationContextResult;
}

export async function runSingleLanguageFlow(params: RunSingleLanguageFlowParams): Promise<{
  mediator_message: string;
  suggested_rewrites?: string[];
}> {
  const { adminClient, roomId, threadId, userId, scope, mode, language, messageText, context } = params;
  const conversationMessages = [...context.conversationMessages, { role: 'user' as const, content: messageText }];

  const systemPrompt = buildSingleLanguagePrompt({
    mode,
    language,
    sharedMessageCount: context.sharedMessageCount,
    lastModeWasDeescalate: context.lastModeWasDeescalate,
    privateUserMessageCount: context.privateUserMessageCount,
    recentMessages: context.recentMessageRows,
    latestUserMessage: messageText,
  });

  const temperature = mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
  const maxTokens = mode === 'DEESCALATE_REWRITE' ? 200 : 400;
  const mediatorMessage = await enforceOutputRules(systemPrompt, conversationMessages, language, temperature, maxTokens);

  await persistSingleMediatorMessage({
    adminClient,
    threadId,
    mode,
    content: mediatorMessage,
    hasEssenceContext: context.hasEssenceContext,
  });

  if (isPrivateMode(mode)) {
    await extractPrivateEssence(adminClient, roomId, userId, context.recentMessageRows, language);
  }

  if (scope === 'shared') {
    await extractSharedEssence(adminClient, roomId, context.recentMessageRows, messageText, mediatorMessage, mode, language);
  }

  if (scope === 'shared' && mode === 'DEESCALATE_REWRITE') {
    await extractPostConflictSummary(adminClient, roomId, context.recentMessageRows, messageText, mediatorMessage, language);
  }

  const gfkTriggerPhase: 'after_private' | 'after_shared' | null = isPrivateMode(mode)
    ? 'after_private'
    : scope === 'shared'
      ? 'after_shared'
      : null;

  if (gfkTriggerPhase) {
    const gfkLangs =
      context.participantLangs.userA && context.participantLangs.userB
        ? context.participantLangs
        : await getParticipantLanguages(adminClient, roomId);

    const langA = gfkLangs.userA?.language ?? language;
    const langB = gfkLangs.userB?.language ?? language;

    triggerGfkEssenceGeneration(adminClient, roomId, gfkTriggerPhase, langA, langB).catch((err) =>
      console.error('GFK essence generation (single-lang) failed:', err),
    );
  }

  return {
    mediator_message: mediatorMessage,
    suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(mediatorMessage) : undefined,
  };
}

interface RunBilingualFlowParams {
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  mode: MediationMode;
  messageText: string;
  context: ConversationContextResult;
}

export async function runBilingualFlow(params: RunBilingualFlowParams): Promise<{
  mediator_message: string;
  suggested_rewrites?: string[];
  bilingual: true;
}> {
  const { adminClient, roomId, threadId, mode, messageText, context } = params;

  if (!context.currentParticipant || !context.otherParticipant) {
    throw new Error('Bilingual flow requires both current and other participant.');
  }

  const conversationMessages = [...context.conversationMessages, { role: 'user' as const, content: messageText }];
  const langCurrent = context.currentParticipant.language;
  const langOther = context.otherParticipant.language;

  const { promptCurrent, promptOther } = buildBilingualPrompts({
    mode,
    languageCurrent: langCurrent,
    languageOther: langOther,
    sharedMessageCount: context.sharedMessageCount,
    lastModeWasDeescalate: context.lastModeWasDeescalate,
  });

  const temperature = mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
  const maxTokens = mode === 'DEESCALATE_REWRITE' ? 200 : 400;

  const [validatedCurrent, validatedOther] = await Promise.all([
    enforceOutputRules(promptCurrent, conversationMessages, langCurrent, temperature, maxTokens),
    enforceOutputRules(promptOther, conversationMessages, langOther, temperature, maxTokens),
  ]);

  await persistBilingualMediatorMessages({
    adminClient,
    threadId,
    mode,
    currentUserId: context.currentParticipant.user_id,
    otherUserId: context.otherParticipant.user_id,
    currentLanguage: langCurrent,
    otherLanguage: langOther,
    currentMessage: validatedCurrent,
    otherMessage: validatedOther,
  });

  await extractSharedEssence(adminClient, roomId, context.recentMessageRows, messageText, validatedCurrent, mode, 'en');

  if (mode === 'DEESCALATE_REWRITE') {
    await extractPostConflictSummary(adminClient, roomId, context.recentMessageRows, messageText, validatedCurrent, 'en');
  }

  triggerGfkEssenceGeneration(adminClient, roomId, 'after_shared', langCurrent, langOther).catch((err) =>
    console.error('GFK essence generation (bilingual) failed:', err),
  );

  return {
    mediator_message: validatedCurrent,
    suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(validatedCurrent) : undefined,
    bilingual: true,
  };
}

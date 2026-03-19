// ============================================================
// DER DRITTE – Mediation Flow Execution
// ============================================================

import type {
  EdgeSupabaseClient,
  IntensityAssessment,
  MediationMode,
  RelationshipType,
  SupportedLanguage,
  TransitionDecision,
  TransitionMode,
} from './types.ts';
import type { ConversationContextResult } from './context-builder.ts';
import { callLLM, FORBIDDEN_OUTPUT, forbiddenOutputRetryNotice, extractRewrites } from './llm.ts';
import { isPrivateMode } from './routing.ts';
import { buildSingleLanguagePrompt, buildBilingualPrompts } from './stage-routing.ts';
import { persistSingleMediatorMessage, persistBilingualMediatorMessages } from './message-persistence.ts';
import { buildTransferPreviewPrompt } from './prompts/private.ts';
import { buildSafeFrameReferralPrompt } from './prompts/referral.ts';
import { buildPausePrompt, buildSharedReferralPrompt } from './prompts/shared-exit.ts';
import {
  extractPrivateEssence,
  extractSharedEssence,
  extractPostConflictSummary,
  getParticipantLanguages,
  triggerGfkEssenceGeneration,
} from './essence-generator.ts';
import { assessIntensity, evaluateTransition, transitionModePriority } from './situation-gate.ts';
import type { SharedBridgePromptOptions } from './prompts/shared.ts';
import { evaluateSharedExit } from './shared-exit-gate.ts';

// ---- Structured Turn Logging ----

export interface MediationTurnLog {
  room_id: string;
  scope: 'private' | 'shared';
  mode: MediationMode;
  prompt_version: string;
  safety_flag: 'none' | 'distress_pause' | 'human_referral' | 'hotline_referral';
  asymmetry_flag: 'none' | 'suspected' | 'confirmed';
  essence_card_created: boolean;
  transition_mode?: TransitionMode;
  intensity_level?: 'low' | 'medium' | 'high' | 'critical';
  intensity_signals?: string[];
  shielded?: boolean;
  exit_reason?: 'stagnation' | 'escalation_loop' | 'referral_needed';
}

// eslint-disable-next-line no-console
const mediationTurnLogger = console.info.bind(console);

export function logMediationTurn(log: MediationTurnLog): void {
  mediationTurnLogger(`[mediation-turn-log] ${JSON.stringify(log)}`);
}

// Prompt version constants for tracking
const PROMPT_VERSIONS: Record<MediationMode, string> = {
  PRIVATE_INTAKE: 'private_intake:v2.1',
  PRIVATE_PREPARE_SHARED: 'private_prepare:v2.1',
  PRIVATE_CLARIFY: 'private_clarify:v2.1',
  SHARED_BRIDGE: 'shared_bridge:v2.1',
  DEESCALATE_REWRITE: 'deescalate:v2.1',
};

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

const STEP_TAG_PATTERN = /\s*<!--\s*step:(true|false)\s*-->\s*$/i;

function extractConcreteStepMarker(content: string): { cleanContent: string; hasConcreteStep: boolean | null } {
  const match = content.match(STEP_TAG_PATTERN);
  if (!match) {
    return { cleanContent: content, hasConcreteStep: null };
  }

  return {
    cleanContent: content.replace(STEP_TAG_PATTERN, '').trimEnd(),
    hasConcreteStep: match[1].toLowerCase() === 'true',
  };
}

function getLastConcreteStep(context: ConversationContextResult): boolean {
  const lastMediatorMessage = context.recentMessageRows.find((row) => row.sender_type === 'mediator');
  if (!lastMediatorMessage) {
    return false;
  }

  if (typeof lastMediatorMessage.metadata?.has_concrete_step === 'boolean') {
    return lastMediatorMessage.metadata.has_concrete_step;
  }

  return extractConcreteStepMarker(lastMediatorMessage.content).hasConcreteStep ?? true;
}

function isShieldedAsync(transitionMode: TransitionMode | null, intensityAssessment: IntensityAssessment | null): boolean {
  return transitionMode === 'ASYNC_SHARED' && intensityAssessment?.level === 'high';
}

function getBridgePromptOptions(
  transitionMode: TransitionMode | null,
  intensityAssessment: IntensityAssessment | null,
): SharedBridgePromptOptions | undefined {
  const intensityLevel = intensityAssessment?.level ?? 'low';
  const resolvedTransitionMode = transitionMode ?? 'LIVE_SHARED';

  if (!intensityAssessment && !transitionMode) {
    return undefined;
  }

  if (resolvedTransitionMode === 'SAFE_FRAME_REFERRAL') {
    return {
      bridgeStrategy: 'frame_only',
      maxTokens: 300,
      wordLimit: 120,
      intensityLevel,
      transitionMode: resolvedTransitionMode,
    };
  }

  if (resolvedTransitionMode === 'ASYNC_SHARED') {
    const bridgeStrategy = intensityLevel === 'low' ? 'standard' : 'two_step';
    const wordLimit = intensityLevel === 'low' ? 170 : 220;
    const maxTokens = intensityLevel === 'low' ? 400 : 550;

    return {
      bridgeStrategy,
      asyncMode: true,
      maxTokens,
      wordLimit,
      intensityLevel,
      transitionMode: resolvedTransitionMode,
    };
  }

  if (intensityLevel === 'medium' || intensityLevel === 'high') {
    return {
      bridgeStrategy: 'two_step',
      maxTokens: 550,
      wordLimit: 220,
      intensityLevel,
      transitionMode: resolvedTransitionMode,
    };
  }

  return {
    bridgeStrategy: 'standard',
    maxTokens: 400,
    wordLimit: 170,
    intensityLevel,
    transitionMode: resolvedTransitionMode,
  };
}

async function persistTransitionDecision(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  existingTransitionMode: TransitionMode | null,
  existingIntensityAssessment: IntensityAssessment | null,
  transitionDecision: TransitionDecision,
): Promise<{ transitionMode: TransitionMode; intensityAssessment: IntensityAssessment }> {
  const shouldReplace = transitionModePriority(transitionDecision.mode) >= transitionModePriority(existingTransitionMode);
  const nextTransitionMode = shouldReplace ? transitionDecision.mode : (existingTransitionMode ?? transitionDecision.mode);
  const nextIntensityAssessment = shouldReplace
    ? transitionDecision.intensity_assessment
    : (existingIntensityAssessment ?? transitionDecision.intensity_assessment);

  const updatePayload: Record<string, unknown> = {
    transition_mode: nextTransitionMode,
    intensity_assessment: nextIntensityAssessment,
  };

  if (transitionDecision.mode === 'SAFE_FRAME_REFERRAL') {
    updatePayload.status = 'closed';
  }

  const { error } = await adminClient.from('rooms').update(updatePayload).eq('id', roomId);
  if (error) {
    console.error('Room transition update failed:', error);
  }

  return {
    transitionMode: nextTransitionMode,
    intensityAssessment: nextIntensityAssessment,
  };
}

async function persistSharedExitReferral(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  intensityAssessment: IntensityAssessment | null,
): Promise<void> {
  const { error } = await adminClient
    .from('rooms')
    .update({
      status: 'closed',
      transition_mode: 'SAFE_FRAME_REFERRAL',
      ...(intensityAssessment ? { intensity_assessment: intensityAssessment } : {}),
    })
    .eq('id', roomId);

  if (error) {
    console.error('Shared exit referral update failed:', error);
  }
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
  relationshipType: RelationshipType;
  roomTransitionMode: TransitionMode | null;
  roomIntensityAssessment: IntensityAssessment | null;
}

export async function runSingleLanguageFlow(params: RunSingleLanguageFlowParams): Promise<{
  mediator_message: string;
  suggested_rewrites?: string[];
  transition_mode?: TransitionMode;
  intensity_assessment?: IntensityAssessment | null;
  transfer_preview?: string | null;
}> {
  const {
    adminClient,
    roomId,
    threadId,
    userId,
    scope,
    mode,
    language,
    messageText,
    context,
    relationshipType,
    roomTransitionMode,
    roomIntensityAssessment,
  } = params;
  const conversationMessages = [...context.conversationMessages, { role: 'user' as const, content: messageText }];
  const promptIntensityAssessment = roomIntensityAssessment ?? assessIntensity(relationshipType, context.recentMessageRows, messageText);
  const bridgeOptions = scope === 'shared' ? getBridgePromptOptions(roomTransitionMode, promptIntensityAssessment) : undefined;

  if (scope === 'shared') {
    const exitAssessment = evaluateSharedExit(
      context.sharedMessageCount,
      context.recentMessageRows,
      promptIntensityAssessment.level,
      getLastConcreteStep(context),
    );

    if (exitAssessment.shouldExit && exitAssessment.reason) {
      const mediatorMessage =
        exitAssessment.suggestedAction === 'referral'
          ? buildSharedReferralPrompt(language, exitAssessment.reason)
          : buildPausePrompt(language);
      const nextTransitionMode: TransitionMode | null =
        exitAssessment.suggestedAction === 'referral' ? 'SAFE_FRAME_REFERRAL' : roomTransitionMode;

      if (exitAssessment.suggestedAction === 'referral') {
        await persistSharedExitReferral(adminClient, roomId, promptIntensityAssessment);
      }

      await persistSingleMediatorMessage({
        adminClient,
        threadId,
        mode: 'SHARED_BRIDGE',
        content: mediatorMessage,
        hasEssenceContext: context.hasEssenceContext,
        hasConcreteStep: false,
      });

      logMediationTurn({
        room_id: roomId,
        scope,
        mode: 'SHARED_BRIDGE',
        prompt_version: 'shared_exit_gate:v2.0',
        safety_flag: 'none',
        asymmetry_flag: promptIntensityAssessment.asymmetry_detected ? 'suspected' : 'none',
        essence_card_created: false,
        transition_mode: nextTransitionMode ?? undefined,
        intensity_level: promptIntensityAssessment.level,
        intensity_signals: promptIntensityAssessment.signals,
        shielded: isShieldedAsync(nextTransitionMode, promptIntensityAssessment),
        exit_reason: exitAssessment.reason,
      });

      return {
        mediator_message: mediatorMessage,
        transition_mode: nextTransitionMode ?? undefined,
        intensity_assessment: promptIntensityAssessment,
      };
    }
  }

  const { prompt: systemPrompt, effectiveMode } = buildSingleLanguagePrompt({
    mode,
    language,
    relationshipType,
    intensityLevel: promptIntensityAssessment.level,
    sharedMessageCount: context.sharedMessageCount,
    lastModeWasDeescalate: context.lastModeWasDeescalate,
    privateUserMessageCount: context.privateUserMessageCount,
    recentMessages: context.recentMessageRows,
    latestUserMessage: messageText,
    bridgeOptions,
  });

  let activeSystemPrompt = systemPrompt;
  let activeMaxTokens = effectiveMode === 'DEESCALATE_REWRITE' ? 200 : (bridgeOptions?.maxTokens ?? 400);
  let transitionMode = roomTransitionMode;
  let intensityAssessment = roomIntensityAssessment ?? promptIntensityAssessment;

  if (scope === 'private' && effectiveMode === 'PRIVATE_PREPARE_SHARED') {
    const transitionDecision = evaluateTransition(
      relationshipType,
      context.recentMessageRows,
      messageText,
      context.privateUserMessageCount,
      null,
    );

    if (transitionDecision) {
      const persistedTransition = await persistTransitionDecision(
        adminClient,
        roomId,
        roomTransitionMode,
        roomIntensityAssessment,
        transitionDecision,
      );
      transitionMode = persistedTransition.transitionMode;
      intensityAssessment = persistedTransition.intensityAssessment;

      if (transitionDecision.mode === 'SAFE_FRAME_REFERRAL') {
        activeSystemPrompt = buildSafeFrameReferralPrompt(language, transitionDecision.intensity_assessment.signals);
        activeMaxTokens = transitionDecision.prompt_overrides.max_tokens ?? 300;
      } else {
        const transferModeNote =
          transitionDecision.mode === 'ASYNC_SHARED'
            ? language === 'de'
              ? '\n\nKONTEXT: Der gemeinsame Raum wird nicht sofort live geoeffnet. Er startet versetzt, nachdem beide Seiten ihren privaten Raum abgeschlossen haben.'
              : '\n\nCONTEXT: The shared room will not open live immediately. It starts asynchronously once both sides have completed their private room.'
            : language === 'de'
              ? '\n\nKONTEXT: Wenn die Person zustimmt, kann der gemeinsame Raum als naechster Schritt live vorbereitet werden.'
              : '\n\nCONTEXT: If the person agrees, the shared room can be prepared as the next live step.';
        activeSystemPrompt = `${buildTransferPreviewPrompt(language)}${transferModeNote}`;
        activeMaxTokens = transitionDecision.prompt_overrides.max_tokens ?? 300;
      }
    }
  }

  const temperature = effectiveMode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
  const mediatorMessage = await enforceOutputRules(activeSystemPrompt, conversationMessages, language, temperature, activeMaxTokens);
  const { cleanContent: mediatorContent, hasConcreteStep } = extractConcreteStepMarker(mediatorMessage);

  await persistSingleMediatorMessage({
    adminClient,
    threadId,
    mode: effectiveMode,
    content: mediatorContent,
    hasEssenceContext: context.hasEssenceContext,
    hasConcreteStep: effectiveMode === 'SHARED_BRIDGE' ? (hasConcreteStep ?? true) : undefined,
  });

  if (isPrivateMode(effectiveMode)) {
    await extractPrivateEssence(adminClient, roomId, userId, context.recentMessageRows, language);
  }

  if (scope === 'shared') {
    await extractSharedEssence(adminClient, roomId, context.recentMessageRows, messageText, mediatorContent, effectiveMode, language);
  }

  if (scope === 'shared' && effectiveMode === 'DEESCALATE_REWRITE') {
    await extractPostConflictSummary(adminClient, roomId, context.recentMessageRows, messageText, mediatorContent, language);
  }

  const gfkTriggerPhase: 'after_private' | 'after_shared' | null = isPrivateMode(effectiveMode)
    ? 'after_private'
    : scope === 'shared'
      ? 'after_shared'
      : null;

  let essenceCardCreated = false;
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
    essenceCardCreated = true;
  }

  // Structured turn logging for future A/B testing
  logMediationTurn({
    room_id: roomId,
    scope,
    mode: effectiveMode,
    prompt_version: PROMPT_VERSIONS[effectiveMode] ?? `${effectiveMode}:unknown`,
    safety_flag: 'none',
    asymmetry_flag: intensityAssessment?.asymmetry_detected ? 'suspected' : 'none',
    essence_card_created: essenceCardCreated,
    transition_mode: transitionMode ?? undefined,
    intensity_level: intensityAssessment?.level,
    intensity_signals: intensityAssessment?.signals,
    shielded: isShieldedAsync(transitionMode, intensityAssessment ?? null),
  });

  return {
    mediator_message: mediatorContent,
    suggested_rewrites: effectiveMode === 'DEESCALATE_REWRITE' ? extractRewrites(mediatorContent) : undefined,
    transition_mode: transitionMode ?? undefined,
    intensity_assessment: intensityAssessment ?? null,
    transfer_preview:
      scope === 'private' && effectiveMode === 'PRIVATE_PREPARE_SHARED' && transitionMode !== 'SAFE_FRAME_REFERRAL'
        ? mediatorContent
        : null,
  };
}

interface RunBilingualFlowParams {
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  mode: MediationMode;
  messageText: string;
  context: ConversationContextResult;
  relationshipType: RelationshipType;
  roomTransitionMode: TransitionMode | null;
  roomIntensityAssessment: IntensityAssessment | null;
}

export async function runBilingualFlow(params: RunBilingualFlowParams): Promise<{
  mediator_message: string;
  suggested_rewrites?: string[];
  bilingual: true;
  transition_mode?: TransitionMode;
  intensity_assessment?: IntensityAssessment | null;
}> {
  const { adminClient, roomId, threadId, mode, messageText, context, relationshipType, roomTransitionMode, roomIntensityAssessment } =
    params;

  if (!context.currentParticipant || !context.otherParticipant) {
    throw new Error('Bilingual flow requires both current and other participant.');
  }

  const conversationMessages = [...context.conversationMessages, { role: 'user' as const, content: messageText }];
  const langCurrent = context.currentParticipant.language;
  const langOther = context.otherParticipant.language;
  const promptIntensityAssessment = roomIntensityAssessment ?? assessIntensity(relationshipType, context.recentMessageRows, messageText);

  const bridgeOptions = getBridgePromptOptions(roomTransitionMode, promptIntensityAssessment);

  const exitAssessment = evaluateSharedExit(
    context.sharedMessageCount,
    context.recentMessageRows,
    promptIntensityAssessment.level,
    getLastConcreteStep(context),
  );

  if (exitAssessment.shouldExit && exitAssessment.reason) {
    const currentMessage =
      exitAssessment.suggestedAction === 'referral'
        ? buildSharedReferralPrompt(langCurrent, exitAssessment.reason)
        : buildPausePrompt(langCurrent);
    const otherMessage =
      exitAssessment.suggestedAction === 'referral'
        ? buildSharedReferralPrompt(langOther, exitAssessment.reason)
        : buildPausePrompt(langOther);
    const nextTransitionMode: TransitionMode | null =
      exitAssessment.suggestedAction === 'referral' ? 'SAFE_FRAME_REFERRAL' : roomTransitionMode;

    if (exitAssessment.suggestedAction === 'referral') {
      await persistSharedExitReferral(adminClient, roomId, promptIntensityAssessment);
    }

    await persistBilingualMediatorMessages({
      adminClient,
      threadId,
      mode: 'SHARED_BRIDGE',
      currentUserId: context.currentParticipant.user_id,
      otherUserId: context.otherParticipant.user_id,
      currentLanguage: langCurrent,
      otherLanguage: langOther,
      currentMessage,
      otherMessage,
      hasConcreteStep: false,
    });

    logMediationTurn({
      room_id: roomId,
      scope: 'shared',
      mode: 'SHARED_BRIDGE',
      prompt_version: 'shared_exit_gate:v2.0',
      safety_flag: 'none',
      asymmetry_flag: promptIntensityAssessment.asymmetry_detected ? 'suspected' : 'none',
      essence_card_created: false,
      transition_mode: nextTransitionMode ?? undefined,
      intensity_level: promptIntensityAssessment.level,
      intensity_signals: promptIntensityAssessment.signals,
      shielded: isShieldedAsync(nextTransitionMode, promptIntensityAssessment),
      exit_reason: exitAssessment.reason,
    });

    return {
      mediator_message: currentMessage,
      bilingual: true,
      transition_mode: nextTransitionMode ?? undefined,
      intensity_assessment: promptIntensityAssessment,
    };
  }

  const { promptCurrent, promptOther } = buildBilingualPrompts({
    mode,
    languageCurrent: langCurrent,
    languageOther: langOther,
    sharedMessageCount: context.sharedMessageCount,
    lastModeWasDeescalate: context.lastModeWasDeescalate,
    bridgeOptions,
  });

  const temperature = mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
  const maxTokens = mode === 'DEESCALATE_REWRITE' ? 200 : (bridgeOptions?.maxTokens ?? 400);

  const [validatedCurrent, validatedOther] = await Promise.all([
    enforceOutputRules(promptCurrent, conversationMessages, langCurrent, temperature, maxTokens),
    enforceOutputRules(promptOther, conversationMessages, langOther, temperature, maxTokens),
  ]);
  const parsedCurrent = extractConcreteStepMarker(validatedCurrent);
  const parsedOther = extractConcreteStepMarker(validatedOther);
  const hasConcreteStep = parsedCurrent.hasConcreteStep ?? parsedOther.hasConcreteStep ?? true;

  await persistBilingualMediatorMessages({
    adminClient,
    threadId,
    mode,
    currentUserId: context.currentParticipant.user_id,
    otherUserId: context.otherParticipant.user_id,
    currentLanguage: langCurrent,
    otherLanguage: langOther,
    currentMessage: parsedCurrent.cleanContent,
    otherMessage: parsedOther.cleanContent,
    hasConcreteStep: mode === 'SHARED_BRIDGE' ? hasConcreteStep : undefined,
  });

  await extractSharedEssence(adminClient, roomId, context.recentMessageRows, messageText, parsedCurrent.cleanContent, mode, 'en');

  if (mode === 'DEESCALATE_REWRITE') {
    await extractPostConflictSummary(adminClient, roomId, context.recentMessageRows, messageText, parsedCurrent.cleanContent, 'en');
  }

  triggerGfkEssenceGeneration(adminClient, roomId, 'after_shared', langCurrent, langOther).catch((err) =>
    console.error('GFK essence generation (bilingual) failed:', err),
  );

  // Structured turn logging for future A/B testing
  logMediationTurn({
    room_id: roomId,
    scope: 'shared',
    mode,
    prompt_version: PROMPT_VERSIONS[mode] ?? `${mode}:unknown`,
    safety_flag: 'none',
    asymmetry_flag: roomIntensityAssessment?.asymmetry_detected ? 'suspected' : 'none',
    essence_card_created: true,
    transition_mode: roomTransitionMode ?? undefined,
    intensity_level: promptIntensityAssessment.level,
    intensity_signals: promptIntensityAssessment.signals,
    shielded: isShieldedAsync(roomTransitionMode, promptIntensityAssessment),
  });

  return {
    mediator_message: parsedCurrent.cleanContent,
    suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(parsedCurrent.cleanContent) : undefined,
    bilingual: true,
    transition_mode: roomTransitionMode ?? undefined,
    intensity_assessment: promptIntensityAssessment,
  };
}

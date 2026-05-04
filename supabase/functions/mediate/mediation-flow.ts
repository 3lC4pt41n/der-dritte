// ============================================================
// DER DRITTE – Mediation Flow Execution
// ============================================================

import { captureException } from '../_shared/sentry.ts';
import { captureEvent } from '../_shared/posthog.ts';
import type {
  AssistantMessagePhase,
  ConflictConfidence,
  ConflictFrame,
  ConflictType,
  EdgeSupabaseClient,
  IntensityAssessment,
  IntensityLevel,
  IntensityTrail,
  IntensityTrend,
  MediationMode,
  MemoryContext,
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
import { buildDiagnosticOutcomePrompt } from './prompts/diagnostic.ts';
import { buildSafeFrameReferralPrompt } from './prompts/referral.ts';
import { buildPausePrompt, buildSharedReferralPrompt } from './prompts/shared-exit.ts';
import {
  extractPrivateEssence,
  extractSharedEssence,
  extractPostConflictSummary,
  getParticipantLanguages,
  triggerGfkEssenceGeneration,
} from './essence-generator.ts';
import { assessIntensity, computeIntensityTrail, evaluateTransition, transitionModePriority } from './situation-gate.ts';
import { ERROR_MESSAGES } from './prompts/shared.ts';
import type { SharedBridgePromptOptions, PromptBlockOverrides } from './prompts/shared.ts';
import { evaluateSharedExit } from './shared-exit-gate.ts';
import { buildMemoryOverlay } from './prompts/memory.ts';
import { preloadPromptBlocks, getCachedPromptBlocks } from './prompt-registry.ts';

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
  intensity_level?: IntensityLevel;
  intensity_signals?: string[];
  conflict_type?: ConflictType;
  conflict_confidence?: ConflictConfidence;
  frame_selected?: ConflictFrame;
  intensity_trend?: IntensityTrend;
  intensity_peak?: IntensityLevel;
  sustained_high_turns?: number;
  structure_surfaced?: boolean;
  diagnostic_delivered?: boolean;
  shielded?: boolean;
  exit_reason?: 'stagnation' | 'escalation_loop' | 'referral_needed';
  /** S6-light: structured output target (both/person_a/person_b) */
  structured_target?: StructuredTarget;
  /** S6-light: whether structured JSON parsing succeeded */
  structured_parsed?: boolean;
}

// eslint-disable-next-line no-console
let mediationTurnLogger = console.info.bind(console);
let mediationTurnCaptureEvent = captureEvent;

export function resolveMediationTurnDistinctId(log: Pick<MediationTurnLog, 'room_id'>, distinctId?: string | null): string {
  const candidate = distinctId?.trim();
  if (candidate) {
    return candidate;
  }

  const roomId = log.room_id.trim();
  return roomId || 'edge-anonymous';
}

export function setMediationTurnLoggerForTest(logger: (message: string) => void): void {
  mediationTurnLogger = logger;
}

export function setMediationTurnCaptureEventForTest(capture: typeof captureEvent): void {
  mediationTurnCaptureEvent = capture;
}

export function resetMediationTurnTestHooks(): void {
  // eslint-disable-next-line no-console
  mediationTurnLogger = console.info.bind(console);
  mediationTurnCaptureEvent = captureEvent;
}

export function logMediationTurn(log: MediationTurnLog, distinctId?: string | null): void {
  mediationTurnLogger(`[mediation-turn-log] ${JSON.stringify(log)}`);

  try {
    mediationTurnCaptureEvent({
      distinctId: resolveMediationTurnDistinctId(log, distinctId),
      event: 'mediation_turn',
      properties: {
        ...log,
        source: 'edge_mediate',
      },
    });
  } catch (err) {
    console.warn('[mediation-turn-log] PostHog capture failed:', err);
  }
}

// Prompt version constants for tracking
const PROMPT_VERSIONS: Record<MediationMode, string> = {
  PRIVATE_INTAKE: 'private_intake:v2.1',
  PRIVATE_PREPARE_SHARED: 'private_prepare:v2.1',
  DIAGNOSTIC_OUTCOME: 'diagnostic_outcome:v1.0',
  PRIVATE_CLARIFY: 'private_clarify:v2.1',
  SHARED_BRIDGE: 'shared_bridge:v2.1',
  DEESCALATE_REWRITE: 'deescalate:v2.1',
};

interface LlmConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  phase?: AssistantMessagePhase;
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

// ---- S6-light: Structured Shared Output Parsing ----

type StructuredTarget = 'both' | 'person_a' | 'person_b';

interface StructuredSharedOutput {
  target: StructuredTarget;
  content: string;
  internal_reasoning: string | null;
}

/**
 * Attempts to parse the LLM's shared bridge output as a JSON envelope.
 * Falls back gracefully to raw freitext if parsing fails.
 */
function parseStructuredSharedOutput(raw: string): StructuredSharedOutput {
  const trimmed = raw.trim();

  // Try to extract JSON — the LLM might wrap it in markdown code fences
  let jsonStr = trimmed;
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  if (fenceMatch) {
    jsonStr = fenceMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(jsonStr);

    // Validate required fields
    if (typeof parsed.content !== 'string' || !parsed.content.trim()) {
      console.warn('S6-light: Parsed JSON but "content" is missing or empty, falling back to raw');
      return { target: 'both', content: raw, internal_reasoning: null };
    }

    const validTargets: StructuredTarget[] = ['both', 'person_a', 'person_b'];
    const target: StructuredTarget = validTargets.includes(parsed.target) ? parsed.target : 'both';
    const internalReasoning = typeof parsed.internal_reasoning === 'string' ? parsed.internal_reasoning : null;

    return {
      target,
      content: parsed.content,
      internal_reasoning: internalReasoning,
    };
  } catch {
    // JSON parse failed — graceful fallback to raw freitext
    // eslint-disable-next-line no-console
    console.info('S6-light: LLM did not return valid JSON, using raw freitext fallback');
    return { target: 'both', content: raw, internal_reasoning: null };
  }
}

/**
 * Maps a structured target (person_a/person_b) to a target_user_id.
 * Returns undefined for 'both' (no targeting).
 */
function resolveTargetUserId(
  target: StructuredTarget,
  userAId: string | null | undefined,
  userBId: string | null | undefined,
): string | undefined {
  if (target === 'person_a' && userAId) return userAId;
  if (target === 'person_b' && userBId) return userBId;
  return undefined;
}

function isShieldedAsync(transitionMode: TransitionMode | null, intensityAssessment: IntensityAssessment | null): boolean {
  return transitionMode === 'ASYNC_SHARED' && intensityAssessment?.level === 'high';
}

function buildMediatorLlmFallback(scope: 'private' | 'shared', language: SupportedLanguage): string {
  return scope === 'shared' ? buildPausePrompt(language) : ERROR_MESSAGES[language].internalErrorMessage;
}

function resolveCurrentTurn(scope: 'private' | 'shared', context: ConversationContextResult, previousTrail: IntensityTrail | null): number {
  const scopeTurn = scope === 'private' ? context.privateUserMessageCount + 1 : context.sharedMessageCount + 1;
  const lastTurn = previousTrail?.history[previousTrail.history.length - 1]?.turn ?? 0;
  return Math.max(scopeTurn, lastTurn + 1);
}

function buildIntensityState(
  scope: 'private' | 'shared',
  context: ConversationContextResult,
  relationshipType: RelationshipType,
  messageText: string,
  previousTrail: IntensityTrail | null,
): { assessment: IntensityAssessment; trail: IntensityTrail } {
  const assessment = assessIntensity(relationshipType, context.recentMessageRows, messageText);
  const trail = computeIntensityTrail(
    previousTrail,
    assessment.level,
    assessment.weightedScore,
    resolveCurrentTurn(scope, context, previousTrail),
  );
  return { assessment, trail };
}

function isMissingRoomColumnError(error: { code?: string | null; message?: string | null } | null, column: string): boolean {
  if (!error) {
    return false;
  }

  return `${error.code ?? ''}` === '42703' || `${error.message ?? ''}`.toLowerCase().includes(column.toLowerCase());
}

async function updateRoomWithColumnFallback(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  updatePayload: Record<string, unknown>,
  contextLabel: string,
) {
  const nextPayload: Record<string, unknown> = { ...updatePayload };
  let { error } = await adminClient.from('rooms').update(nextPayload).eq('id', roomId);

  if (isMissingRoomColumnError(error, 'diagnostic_delivered') && 'diagnostic_delivered' in nextPayload) {
    console.warn(`rooms.diagnostic_delivered is not available yet. Retrying ${contextLabel} without the diagnostic flag.`);
    delete nextPayload.diagnostic_delivered;
    ({ error } = await adminClient.from('rooms').update(nextPayload).eq('id', roomId));
  }

  if (isMissingRoomColumnError(error, 'intensity_trail') && 'intensity_trail' in nextPayload) {
    console.warn(`rooms.intensity_trail is not available yet. Retrying ${contextLabel} without intensity trail persistence.`);
    delete nextPayload.intensity_trail;
    ({ error } = await adminClient.from('rooms').update(nextPayload).eq('id', roomId));
  }

  return error;
}

function getTurnLogMetadata(
  intensityAssessment: IntensityAssessment | null,
  intensityTrail: IntensityTrail | null,
  structureSurfaced = false,
  diagnosticDelivered = false,
): Pick<
  MediationTurnLog,
  | 'asymmetry_flag'
  | 'conflict_type'
  | 'conflict_confidence'
  | 'frame_selected'
  | 'intensity_trend'
  | 'intensity_peak'
  | 'sustained_high_turns'
  | 'structure_surfaced'
  | 'diagnostic_delivered'
> {
  return {
    asymmetry_flag: intensityAssessment?.asymmetry_detected ? 'suspected' : 'none',
    conflict_type: intensityAssessment?.conflict_classification.primary,
    conflict_confidence: intensityAssessment?.conflict_classification.confidence,
    frame_selected: intensityAssessment?.conflict_classification.frame,
    intensity_trend: intensityTrail?.trend,
    intensity_peak: intensityTrail?.peak,
    sustained_high_turns: intensityTrail?.sustained_high_turns,
    structure_surfaced: structureSurfaced,
    ...(diagnosticDelivered ? { diagnostic_delivered: true } : {}),
  };
}

function shouldDeliverDiagnosticOutcome(
  scope: 'private' | 'shared',
  effectiveMode: MediationMode,
  transitionMode: TransitionMode | null,
  intensityAssessment: IntensityAssessment,
  diagnosticDelivered: boolean,
): boolean {
  if (scope !== 'private' || effectiveMode !== 'PRIVATE_PREPARE_SHARED' || diagnosticDelivered) {
    return false;
  }

  if (transitionMode === 'SAFE_FRAME_REFERRAL') {
    return false;
  }

  const conflictClassification = intensityAssessment.conflict_classification;
  return conflictClassification.confidence !== 'low' && conflictClassification.primary !== 'coordination';
}

function wasDiagnosticAlreadyDeliveredInThread(context: ConversationContextResult): boolean {
  return context.recentMessageRows.some((row) => row.sender_type === 'mediator' && row.metadata?.mode === 'DIAGNOSTIC_OUTCOME');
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
      maxTokens: 500,
      wordLimit: 180,
      intensityLevel,
      transitionMode: resolvedTransitionMode,
      conflictFrame: intensityAssessment?.conflict_classification.frame,
      conflictType: intensityAssessment?.conflict_classification.primary,
      conflictConfidence: intensityAssessment?.conflict_classification.confidence,
    };
  }

  if (resolvedTransitionMode === 'ASYNC_SHARED') {
    const bridgeStrategy = intensityLevel === 'low' ? 'standard' : 'two_step';
    const wordLimit = intensityLevel === 'low' ? 220 : 300;
    const maxTokens = intensityLevel === 'low' ? 600 : 800;

    return {
      bridgeStrategy,
      asyncMode: true,
      maxTokens,
      wordLimit,
      intensityLevel,
      transitionMode: resolvedTransitionMode,
      conflictFrame: intensityAssessment?.conflict_classification.frame,
      conflictType: intensityAssessment?.conflict_classification.primary,
      conflictConfidence: intensityAssessment?.conflict_classification.confidence,
    };
  }

  if (intensityLevel === 'medium' || intensityLevel === 'high') {
    return {
      bridgeStrategy: 'two_step',
      maxTokens: 800,
      wordLimit: 300,
      intensityLevel,
      transitionMode: resolvedTransitionMode,
      conflictFrame: intensityAssessment?.conflict_classification.frame,
      conflictType: intensityAssessment?.conflict_classification.primary,
      conflictConfidence: intensityAssessment?.conflict_classification.confidence,
    };
  }

  return {
    bridgeStrategy: 'standard',
    maxTokens: 600,
    wordLimit: 220,
    intensityLevel,
    transitionMode: resolvedTransitionMode,
    conflictFrame: intensityAssessment?.conflict_classification.frame,
    conflictType: intensityAssessment?.conflict_classification.primary,
    conflictConfidence: intensityAssessment?.conflict_classification.confidence,
  };
}

async function persistTransitionDecision(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  existingTransitionMode: TransitionMode | null,
  transitionDecision: TransitionDecision,
): Promise<{ transitionMode: TransitionMode; intensityAssessment: IntensityAssessment; intensityTrail: IntensityTrail }> {
  const shouldReplace = transitionModePriority(transitionDecision.mode) >= transitionModePriority(existingTransitionMode);
  const nextTransitionMode = shouldReplace ? transitionDecision.mode : (existingTransitionMode ?? transitionDecision.mode);
  const nextIntensityAssessment = transitionDecision.intensity_assessment;
  const nextIntensityTrail = transitionDecision.intensity_trail;

  const updatePayload: Record<string, unknown> = {
    transition_mode: nextTransitionMode,
    intensity_assessment: nextIntensityAssessment,
    intensity_trail: nextIntensityTrail,
  };

  if (transitionDecision.mode === 'SAFE_FRAME_REFERRAL') {
    updatePayload.status = 'closed';
  }

  const error = await updateRoomWithColumnFallback(adminClient, roomId, updatePayload, 'room transition update');
  if (error) {
    console.error('Room transition update failed:', error);
  }

  return {
    transitionMode: nextTransitionMode,
    intensityAssessment: nextIntensityAssessment,
    intensityTrail: nextIntensityTrail,
  };
}

async function persistIntensityState(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  intensityAssessment: IntensityAssessment,
  intensityTrail: IntensityTrail,
  diagnosticDelivered = false,
): Promise<void> {
  const updatePayload: Record<string, unknown> = {
    intensity_assessment: intensityAssessment,
    intensity_trail: intensityTrail,
    ...(diagnosticDelivered ? { diagnostic_delivered: true } : {}),
  };

  const error = await updateRoomWithColumnFallback(adminClient, roomId, updatePayload, 'room intensity update');

  if (error) {
    console.error('Room intensity update failed:', error);
  }
}

async function persistSharedExitReferral(
  adminClient: EdgeSupabaseClient,
  roomId: string,
  intensityAssessment: IntensityAssessment | null,
  intensityTrail: IntensityTrail | null,
): Promise<void> {
  const error = await updateRoomWithColumnFallback(
    adminClient,
    roomId,
    {
      status: 'closed',
      transition_mode: 'SAFE_FRAME_REFERRAL',
      ...(intensityAssessment ? { intensity_assessment: intensityAssessment } : {}),
      ...(intensityTrail ? { intensity_trail: intensityTrail } : {}),
    },
    'shared exit referral update',
  );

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
  roomIntensityTrail: IntensityTrail | null;
  diagnosticDelivered: boolean;
  memoryContext?: MemoryContext | null;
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
    roomIntensityTrail,
    diagnosticDelivered,
    memoryContext,
  } = params;
  const conversationMessages = [...context.conversationMessages, { role: 'user' as const, content: messageText }];
  const { assessment: promptIntensityAssessment, trail: promptIntensityTrail } = buildIntensityState(
    scope,
    context,
    relationshipType,
    messageText,
    roomIntensityTrail,
  );
  const diagnosticAlreadyDelivered = diagnosticDelivered || wasDiagnosticAlreadyDeliveredInThread(context);

  // Prompt registry: preload DB-managed prompt blocks for shared bridge mode.
  // Non-blocking: if the preload fails, code constants are used as fallback.
  let promptOverrides: PromptBlockOverrides | undefined;
  if (scope === 'shared') {
    await preloadPromptBlocks(adminClient, language).catch(() => {});
    // Get the cached blocks that were loaded by preload. If no blocks are cached,
    // leave promptOverrides undefined so the prompt builder uses code constants.
    const cachedBlocks = getCachedPromptBlocks(language);
    promptOverrides = Object.keys(cachedBlocks).length > 0 ? cachedBlocks : undefined;
  }

  const bridgeOptions =
    scope === 'shared' ? { ...getBridgePromptOptions(roomTransitionMode, promptIntensityAssessment), promptOverrides } : undefined;

  // R1: Three-stage exit gate with frame-dependent thresholds
  let exitGatePromptOverride: string | null = null;

  if (scope === 'shared') {
    const exitAssessment = evaluateSharedExit(
      context.sharedMessageCount,
      context.recentMessageRows,
      promptIntensityAssessment.level,
      getLastConcreteStep(context),
      promptIntensityAssessment.conflict_classification?.frame ?? null,
      language,
    );

    // R1: STUFE 3 — Exit/Referral (same behavior as before)
    if (exitAssessment.shouldExit && exitAssessment.reason) {
      const mediatorMessage =
        exitAssessment.suggestedAction === 'referral'
          ? buildSharedReferralPrompt(language, exitAssessment.reason)
          : buildPausePrompt(language);
      const nextTransitionMode: TransitionMode | null =
        exitAssessment.suggestedAction === 'referral' ? 'SAFE_FRAME_REFERRAL' : roomTransitionMode;

      if (exitAssessment.suggestedAction === 'referral') {
        await persistSharedExitReferral(adminClient, roomId, promptIntensityAssessment, promptIntensityTrail);
      } else {
        await persistIntensityState(adminClient, roomId, promptIntensityAssessment, promptIntensityTrail);
      }

      await persistSingleMediatorMessage({
        adminClient,
        threadId,
        mode: 'SHARED_BRIDGE',
        content: mediatorMessage,
        hasEssenceContext: context.hasEssenceContext,
        hasConcreteStep: false,
      });

      logMediationTurn(
        {
          room_id: roomId,
          scope,
          mode: 'SHARED_BRIDGE',
          prompt_version: 'shared_exit_gate:v3.0',
          safety_flag: 'none',
          essence_card_created: false,
          transition_mode: nextTransitionMode ?? undefined,
          intensity_level: promptIntensityAssessment.level,
          intensity_signals: promptIntensityAssessment.signals,
          ...getTurnLogMetadata(promptIntensityAssessment, promptIntensityTrail),
          shielded: isShieldedAsync(nextTransitionMode, promptIntensityAssessment),
          exit_reason: exitAssessment.reason,
        },
        userId,
      );

      return {
        mediator_message: mediatorMessage,
        transition_mode: nextTransitionMode ?? undefined,
        intensity_assessment: promptIntensityAssessment,
      };
    }

    // R1: STUFE 1+2 — Soft impulse or pause offer (prompt override, no exit)
    if (exitAssessment.promptOverride) {
      exitGatePromptOverride = exitAssessment.promptOverride;
    }
  }

  const {
    prompt: systemPrompt,
    effectiveMode,
    structureSurfaced,
  } = buildSingleLanguagePrompt({
    mode,
    language,
    relationshipType,
    intensityLevel: promptIntensityAssessment.level,
    sharedMessageCount: context.sharedMessageCount,
    lastModeWasDeescalate: context.lastModeWasDeescalate,
    privateUserMessageCount: context.privateUserMessageCount,
    recentMessages: context.recentMessageRows,
    latestUserMessage: messageText,
    conflictClassification: promptIntensityAssessment.conflict_classification,
    diagnosticDelivered: diagnosticAlreadyDelivered,
    bridgeOptions,
    memoryContext,
  });

  let activeSystemPrompt = systemPrompt;
  let activeMaxTokens = effectiveMode === 'DEESCALATE_REWRITE' ? 400 : (bridgeOptions?.maxTokens ?? 600);
  let transitionMode = roomTransitionMode;
  let intensityAssessment = promptIntensityAssessment;
  let intensityTrail = promptIntensityTrail;
  let activeMode: MediationMode = effectiveMode;
  let usedStructureSurfacing = structureSurfaced;
  let usedTransferPreview = false;
  let deliveredDiagnostic = false;

  if (scope === 'private' && effectiveMode === 'PRIVATE_PREPARE_SHARED') {
    const transitionDecision = evaluateTransition(
      relationshipType,
      context.recentMessageRows,
      messageText,
      context.privateUserMessageCount + 1,
      null,
      roomIntensityTrail,
    );

    if (transitionDecision) {
      const persistedTransition = await persistTransitionDecision(adminClient, roomId, roomTransitionMode, transitionDecision);
      transitionMode = persistedTransition.transitionMode;
      intensityAssessment = persistedTransition.intensityAssessment;
      intensityTrail = persistedTransition.intensityTrail;

      if (transitionDecision.mode === 'SAFE_FRAME_REFERRAL') {
        activeSystemPrompt = buildSafeFrameReferralPrompt(language, transitionDecision.intensity_assessment.signals);
        activeMaxTokens = transitionDecision.prompt_overrides.max_tokens ?? 300;
        usedStructureSurfacing = false;
      } else {
        if (!structureSurfaced) {
          usedTransferPreview = true;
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
  }

  if (shouldDeliverDiagnosticOutcome(scope, effectiveMode, transitionMode, intensityAssessment, diagnosticAlreadyDelivered)) {
    const conflictClassification = intensityAssessment.conflict_classification;
    activeSystemPrompt = buildDiagnosticOutcomePrompt(language, {
      conflictType: conflictClassification.primary,
      secondaryType: conflictClassification.secondary,
      confidence: conflictClassification.confidence,
      frame: conflictClassification.frame,
      intensityLevel: intensityAssessment.level,
      intensityTrend: intensityTrail.trend,
      asymmetryDetected: intensityAssessment.asymmetry_detected,
    });
    activeMaxTokens = 500;
    activeMode = 'DIAGNOSTIC_OUTCOME';
    usedStructureSurfacing = false;
    usedTransferPreview = false;
    deliveredDiagnostic = true;
  }

  // R1: Inject exit gate prompt override (soft impulse or pause offer) as supplement
  if (exitGatePromptOverride && scope === 'shared') {
    activeSystemPrompt += '\n\n' + exitGatePromptOverride;
  }

  const temperature = effectiveMode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
  let mediatorMessage: string;
  let llmFallbackUsed = false;

  try {
    mediatorMessage = await enforceOutputRules(activeSystemPrompt, conversationMessages, language, temperature, activeMaxTokens);
  } catch (error) {
    llmFallbackUsed = true;
    console.error('Primary mediator generation failed, using safe fallback.', {
      roomId,
      threadId,
      scope,
      mode: activeMode,
      language,
    });
    captureException(error, {
      functionName: 'runSingleLanguageFlow',
      extra: {
        roomId,
        threadId,
        scope,
        mode: activeMode,
        language,
        llmFallbackUsed: true,
      },
    });
    mediatorMessage = buildMediatorLlmFallback(scope, language);
  }

  // S6-light: Parse structured output for shared bridge mode
  let structuredTarget: StructuredTarget = 'both';
  let internalReasoning: string | null = null;
  let contentForProcessing: string;

  if (scope === 'shared' && activeMode === 'SHARED_BRIDGE' && !llmFallbackUsed) {
    const structured = parseStructuredSharedOutput(mediatorMessage);
    structuredTarget = structured.target;
    internalReasoning = structured.internal_reasoning;
    contentForProcessing = structured.content;
  } else {
    contentForProcessing = mediatorMessage;
  }

  const { cleanContent: mediatorContent, hasConcreteStep } = extractConcreteStepMarker(contentForProcessing);

  // S6-light: Resolve target to user ID for shared bridge
  const targetUserId =
    scope === 'shared' && structuredTarget !== 'both'
      ? resolveTargetUserId(structuredTarget, context.participantLangs.userA?.user_id, context.participantLangs.userB?.user_id)
      : undefined;

  await persistSingleMediatorMessage({
    adminClient,
    threadId,
    mode: activeMode,
    content: mediatorContent,
    hasEssenceContext: context.hasEssenceContext,
    hasConcreteStep: effectiveMode === 'SHARED_BRIDGE' ? (llmFallbackUsed ? false : (hasConcreteStep ?? true)) : undefined,
    targetUserId,
    extraMetadata: undefined,
  });

  // P1 Fix: Persist internal reasoning to server-only audit table
  if (internalReasoning) {
    adminClient
      .from('mediation_audit_log')
      .insert({
        room_id: roomId,
        thread_id: threadId,
        reasoning: internalReasoning,
        mode: activeMode,
        created_at: new Date().toISOString(),
      })
      .then(null, (err: unknown) => console.error('[audit] Failed to persist reasoning:', err)); // eslint-disable-line no-console
  }

  if (!(scope === 'private' && effectiveMode === 'PRIVATE_PREPARE_SHARED' && !deliveredDiagnostic)) {
    await persistIntensityState(adminClient, roomId, intensityAssessment, intensityTrail, deliveredDiagnostic);
  }

  if (isPrivateMode(activeMode)) {
    await extractPrivateEssence(adminClient, roomId, userId, context.recentMessageRows, language);
  }

  if (scope === 'shared') {
    await extractSharedEssence(adminClient, roomId, context.recentMessageRows, messageText, mediatorContent, activeMode, language);
  }

  if (scope === 'shared' && activeMode === 'DEESCALATE_REWRITE') {
    await extractPostConflictSummary(adminClient, roomId, context.recentMessageRows, messageText, mediatorContent, language);
  }

  const gfkTriggerPhase: 'after_private' | 'after_shared' | null = isPrivateMode(activeMode)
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
  logMediationTurn(
    {
      room_id: roomId,
      scope,
      mode: activeMode,
      prompt_version: PROMPT_VERSIONS[activeMode] ?? `${activeMode}:unknown`,
      safety_flag: 'none',
      essence_card_created: essenceCardCreated,
      transition_mode: transitionMode ?? undefined,
      intensity_level: intensityAssessment?.level,
      intensity_signals: intensityAssessment?.signals,
      ...getTurnLogMetadata(intensityAssessment ?? null, intensityTrail, usedStructureSurfacing, deliveredDiagnostic),
      shielded: isShieldedAsync(transitionMode, intensityAssessment ?? null),
      // S6-light: log structured output metadata
      ...(scope === 'shared' && activeMode === 'SHARED_BRIDGE'
        ? {
            structured_target: structuredTarget,
            structured_parsed: internalReasoning !== null || structuredTarget !== 'both',
          }
        : {}),
    },
    userId,
  );

  // S6-light: Log internal reasoning separately (not in structured turn log to avoid bloat)
  if (internalReasoning) {
    console.info(`[s6-reasoning] room=${roomId} target=${structuredTarget} reasoning=${internalReasoning}`); // eslint-disable-line no-console
  }

  return {
    mediator_message: mediatorContent,
    suggested_rewrites: activeMode === 'DEESCALATE_REWRITE' ? extractRewrites(mediatorContent) : undefined,
    transition_mode: transitionMode ?? undefined,
    intensity_assessment: intensityAssessment ?? null,
    transfer_preview: usedTransferPreview && transitionMode !== 'SAFE_FRAME_REFERRAL' ? mediatorContent : null,
  };
}

interface RunBilingualFlowParams {
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  userId: string;
  mode: MediationMode;
  messageText: string;
  context: ConversationContextResult;
  relationshipType: RelationshipType;
  roomTransitionMode: TransitionMode | null;
  roomIntensityTrail: IntensityTrail | null;
  memoryContext?: MemoryContext | null;
}

export async function runBilingualFlow(params: RunBilingualFlowParams): Promise<{
  mediator_message: string;
  suggested_rewrites?: string[];
  bilingual: true;
  transition_mode?: TransitionMode;
  intensity_assessment?: IntensityAssessment | null;
}> {
  // Diagnostic outcomes are private-only. Shared rooms are the only bilingual path in the current architecture.
  const {
    adminClient,
    roomId,
    threadId,
    userId,
    mode,
    messageText,
    context,
    relationshipType,
    roomTransitionMode,
    roomIntensityTrail,
    memoryContext,
  } = params;

  if (!context.currentParticipant || !context.otherParticipant) {
    throw new Error('Bilingual flow requires both current and other participant.');
  }

  const conversationMessages = [...context.conversationMessages, { role: 'user' as const, content: messageText }];
  const langCurrent = context.currentParticipant.language;
  const langOther = context.otherParticipant.language;
  const { assessment: promptIntensityAssessment, trail: promptIntensityTrail } = buildIntensityState(
    'shared',
    context,
    relationshipType,
    messageText,
    roomIntensityTrail,
  );

  // Prompt registry: preload DB-managed prompt blocks for bilingual shared bridge mode.
  // Since langCurrent and langOther may differ, preload for current language.
  // Non-blocking: if the preload fails, code constants are used as fallback.
  await preloadPromptBlocks(adminClient, langCurrent).catch(() => {});
  const cachedBlocksCurrent = getCachedPromptBlocks(langCurrent);
  const promptOverridesCurrent = Object.keys(cachedBlocksCurrent).length > 0 ? cachedBlocksCurrent : undefined;

  const bridgeOptions = getBridgePromptOptions(roomTransitionMode, promptIntensityAssessment);
  // Add prompt overrides to bridge options for bilingual prompts
  if (promptOverridesCurrent && bridgeOptions) {
    bridgeOptions.promptOverrides = promptOverridesCurrent;
  }

  // R1: Three-stage exit gate for bilingual flow
  const exitAssessment = evaluateSharedExit(
    context.sharedMessageCount,
    context.recentMessageRows,
    promptIntensityAssessment.level,
    getLastConcreteStep(context),
    promptIntensityAssessment.conflict_classification?.frame ?? null,
    langCurrent,
  );

  // R1: STUFE 3 — Exit/Referral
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
      await persistSharedExitReferral(adminClient, roomId, promptIntensityAssessment, promptIntensityTrail);
    } else {
      await persistIntensityState(adminClient, roomId, promptIntensityAssessment, promptIntensityTrail);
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

    logMediationTurn(
      {
        room_id: roomId,
        scope: 'shared',
        mode: 'SHARED_BRIDGE',
        prompt_version: 'shared_exit_gate:v3.0',
        safety_flag: 'none',
        essence_card_created: false,
        transition_mode: nextTransitionMode ?? undefined,
        intensity_level: promptIntensityAssessment.level,
        intensity_signals: promptIntensityAssessment.signals,
        ...getTurnLogMetadata(promptIntensityAssessment, promptIntensityTrail),
        shielded: isShieldedAsync(nextTransitionMode, promptIntensityAssessment),
        exit_reason: exitAssessment.reason,
      },
      userId,
    );

    return {
      mediator_message: currentMessage,
      bilingual: true,
      transition_mode: nextTransitionMode ?? undefined,
      intensity_assessment: promptIntensityAssessment,
    };
  }

  // R1: STUFE 1+2 — Capture prompt override for bilingual flow
  const bilingualExitGateOverride = exitAssessment.promptOverride;

  const { promptCurrent, promptOther } = buildBilingualPrompts({
    mode,
    languageCurrent: langCurrent,
    languageOther: langOther,
    relationshipType,
    sharedMessageCount: context.sharedMessageCount,
    lastModeWasDeescalate: context.lastModeWasDeescalate,
    bridgeOptions,
  });

  const temperature = mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5;
  const maxTokens = mode === 'DEESCALATE_REWRITE' ? 200 : (bridgeOptions?.maxTokens ?? 400);

  // R1: Inject exit gate prompt override for bilingual flow
  // R6: Build memory overlay for bilingual prompts (same memory, each participant's language)
  const memoryOverlayCurrent = memoryContext ? buildMemoryOverlay(langCurrent, memoryContext) : '';
  const memoryOverlayOther = memoryContext ? buildMemoryOverlay(langOther, memoryContext) : '';

  const activeCurrent =
    (bilingualExitGateOverride ? promptCurrent + '\n\n' + bilingualExitGateOverride : promptCurrent) + memoryOverlayCurrent;
  const activeOther = (bilingualExitGateOverride ? promptOther + '\n\n' + bilingualExitGateOverride : promptOther) + memoryOverlayOther;

  let validatedCurrent: string;
  let validatedOther: string;
  let llmFallbackUsed = false;

  try {
    [validatedCurrent, validatedOther] = await Promise.all([
      enforceOutputRules(activeCurrent, conversationMessages, langCurrent, temperature, maxTokens),
      enforceOutputRules(activeOther, conversationMessages, langOther, temperature, maxTokens),
    ]);
  } catch (error) {
    llmFallbackUsed = true;
    console.error('Bilingual mediator generation failed, using safe fallback.', {
      roomId,
      threadId,
      mode,
      langCurrent,
      langOther,
    });
    captureException(error, {
      functionName: 'runBilingualFlow',
      extra: {
        roomId,
        threadId,
        mode,
        langCurrent,
        langOther,
        llmFallbackUsed: true,
      },
    });
    validatedCurrent = buildPausePrompt(langCurrent);
    validatedOther = buildPausePrompt(langOther);
  }

  // S6-light: Parse structured output for bilingual shared bridge
  let bilingualReasoningCurrent: string | null = null;
  let bilingualReasoningOther: string | null = null;
  let contentCurrent: string;
  let contentOther: string;

  if (mode === 'SHARED_BRIDGE' && !llmFallbackUsed) {
    const structuredCurrent = parseStructuredSharedOutput(validatedCurrent);
    const structuredOther = parseStructuredSharedOutput(validatedOther);
    bilingualReasoningCurrent = structuredCurrent.internal_reasoning;
    bilingualReasoningOther = structuredOther.internal_reasoning;
    contentCurrent = structuredCurrent.content;
    contentOther = structuredOther.content;
  } else {
    contentCurrent = validatedCurrent;
    contentOther = validatedOther;
  }

  const parsedCurrent = extractConcreteStepMarker(contentCurrent);
  const parsedOther = extractConcreteStepMarker(contentOther);
  const hasConcreteStep = llmFallbackUsed ? false : (parsedCurrent.hasConcreteStep ?? parsedOther.hasConcreteStep ?? true);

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
    extraMetadataCurrent: undefined,
    extraMetadataOther: undefined,
  });

  // P1 Fix: Persist internal reasoning to server-only audit table
  if (bilingualReasoningCurrent) {
    adminClient
      .from('mediation_audit_log')
      .insert({
        room_id: roomId,
        thread_id: threadId,
        reasoning: bilingualReasoningCurrent,
        mode,
        created_at: new Date().toISOString(),
      })
      .then(null, (err: unknown) => console.error('[audit] Failed to persist reasoning (current):', err)); // eslint-disable-line no-console
  }

  if (bilingualReasoningOther) {
    adminClient
      .from('mediation_audit_log')
      .insert({
        room_id: roomId,
        thread_id: threadId,
        reasoning: bilingualReasoningOther,
        mode,
        created_at: new Date().toISOString(),
      })
      .then(null, (err: unknown) => console.error('[audit] Failed to persist reasoning (other):', err)); // eslint-disable-line no-console
  }

  await persistIntensityState(adminClient, roomId, promptIntensityAssessment, promptIntensityTrail);

  await extractSharedEssence(adminClient, roomId, context.recentMessageRows, messageText, parsedCurrent.cleanContent, mode, 'en');

  if (mode === 'DEESCALATE_REWRITE') {
    await extractPostConflictSummary(adminClient, roomId, context.recentMessageRows, messageText, parsedCurrent.cleanContent, 'en');
  }

  const langA = context.participantLangs.userA?.language ?? langCurrent;
  const langB = context.participantLangs.userB?.language ?? langOther;

  triggerGfkEssenceGeneration(adminClient, roomId, 'after_shared', langA, langB).catch((err) =>
    console.error('GFK essence generation (bilingual) failed:', err),
  );

  // Structured turn logging for future A/B testing
  logMediationTurn(
    {
      room_id: roomId,
      scope: 'shared',
      mode,
      prompt_version: PROMPT_VERSIONS[mode] ?? `${mode}:unknown`,
      safety_flag: 'none',
      essence_card_created: true,
      transition_mode: roomTransitionMode ?? undefined,
      intensity_level: promptIntensityAssessment.level,
      intensity_signals: promptIntensityAssessment.signals,
      ...getTurnLogMetadata(promptIntensityAssessment, promptIntensityTrail),
      shielded: isShieldedAsync(roomTransitionMode, promptIntensityAssessment),
      // S6-light: log structured output metadata for bilingual flow
      ...(mode === 'SHARED_BRIDGE' ? { structured_parsed: bilingualReasoningCurrent !== null || bilingualReasoningOther !== null } : {}),
    },
    userId,
  );

  // S6-light: Log internal reasoning for bilingual flow
  if (bilingualReasoningCurrent) {
    console.info(`[s6-reasoning] room=${roomId} lang=${langCurrent} reasoning=${bilingualReasoningCurrent}`); // eslint-disable-line no-console
  }
  if (bilingualReasoningOther) {
    console.info(`[s6-reasoning] room=${roomId} lang=${langOther} reasoning=${bilingualReasoningOther}`); // eslint-disable-line no-console
  }

  return {
    mediator_message: parsedCurrent.cleanContent,
    suggested_rewrites: mode === 'DEESCALATE_REWRITE' ? extractRewrites(parsedCurrent.cleanContent) : undefined,
    bilingual: true,
    transition_mode: roomTransitionMode ?? undefined,
    intensity_assessment: promptIntensityAssessment,
  };
}

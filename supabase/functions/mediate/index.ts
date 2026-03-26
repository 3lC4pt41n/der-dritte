// ============================================================
// DER DRITTE – Supabase Edge Function: /mediate (Orchestrator)
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { corsPreflightResponse, isOriginAllowed, jsonResponse } from '../_shared/cors.ts';
import { captureException } from '../_shared/sentry.ts';
import type { MediationMode, MemoryContext, SupportedLanguage, TransitionMode, ConflictFrame, RelationshipType } from './types.ts';
import { checkEscalation } from './safety.ts';
import { ERROR_MESSAGES } from './prompts/shared.ts';
import { authenticateRequest, validateRequest, isErrorResponse } from './middleware.ts';
import { selectMediationMode } from './routing.ts';
import { buildConversationContext } from './context-builder.ts';
import {
  handleTranslateAction,
  handleBootstrapPrivateAction,
  handleManualEssenceAction,
  handleConfirmContractAction,
  handleGetContractAction,
} from './actions.ts';
import { handleSafetyIfNeeded, checkSessionSafetyTermination, getSessionTerminationMessage } from './safety-handler.ts';
import { ensureMediationCredit } from './billing.ts';
import { runSingleLanguageFlow, runBilingualFlow } from './mediation-flow.ts';
import { checkSharedBarrier } from './shared-barrier.ts';
import { persistBarrierAck } from './barrier-ack.ts';
import { claimMediatorTurn, commitMediatorTurn, failMediatorTurn } from './mediator-turn-lock.ts';
import { isContractFullyConfirmed, createProcessContract, getProcessContract } from './process-contract.ts';
import { loadSessionMemory } from './memory-loader.ts';
import { captureEvent } from '../_shared/posthog.ts';

serve(async (req: Request) => {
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

    const authCtx = authenticateRequest(req);
    if (authCtx instanceof Response) return authCtx;

    const validated = await validateRequest(req, authCtx);
    if (isErrorResponse(validated)) return validated;

    const { adminClient } = authCtx;
    const user = authCtx.user;
    const {
      room_id,
      thread_id,
      scope,
      action,
      messageText,
      messageIdToTranslate,
      participantRole,
      relationshipType,
      transitionMode,
      intensityTrail,
      diagnosticDelivered,
      memoryAbGroup,
    } = validated;
    language = validated.language;

    if (action === 'translate') {
      return await handleTranslateAction({
        req,
        adminClient,
        scope,
        threadId: thread_id,
        messageIdToTranslate: messageIdToTranslate ?? null,
        userId: user.id,
        language,
      });
    }

    if (action === 'bootstrap_private') {
      return await handleBootstrapPrivateAction({
        req,
        adminClient,
        scope,
        threadId: thread_id,
        participantRole,
        language,
      });
    }

    if (action === 'generate_essence') {
      return await handleManualEssenceAction({
        req,
        adminClient,
        roomId: room_id,
        language,
      });
    }

    // DR S4: Process contract actions
    if (action === 'confirm_contract') {
      return await handleConfirmContractAction({
        req,
        adminClient,
        roomId: room_id,
        participantRole: participantRole,
        language,
      });
    }

    if (action === 'get_contract') {
      return await handleGetContractAction({
        req,
        adminClient,
        roomId: room_id,
        participantRole,
        language,
      });
    }

    // Load user message count BEFORE safety check — needed for context-aware
    // distress detection (distress_pause should not trigger on early messages).
    let userMessageCount = 0;
    {
      const { count, error: messageCountError } = await adminClient
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('thread_id', thread_id)
        .eq('sender_type', 'user');

      if (messageCountError) {
        console.error('User message count could not be loaded:', messageCountError);
      } else {
        userMessageCount = count ?? 0;
      }
    }

    // R2/L2: Dedup guard — if room is already terminated, block immediately.
    // Prevents redundant LLM calls after safety termination has fired.
    {
      const { data: roomRow } = await adminClient.from('rooms').select('status').eq('id', room_id).maybeSingle();

      if (roomRow?.status === 'terminated_safety') {
        const terminationMsg = getSessionTerminationMessage(language);
        return jsonResponse(req, {
          mediator_message: terminationMsg,
          safety_flag: true,
          escalation: 'session_terminated',
        });
      }
    }

    // R2: Check session-level safety termination BEFORE individual message safety check.
    // If 3+ safety incidents accumulated within the time window, block ALL further messages.
    const terminationMessage = await checkSessionSafetyTermination(adminClient, room_id, language);
    if (terminationMessage) {
      // R2/L2: Update room status to terminated_safety — prevents future messages
      await adminClient.from('rooms').update({ status: 'terminated_safety' }).eq('id', room_id);

      // R2: Persist termination message and return immediately — no LLM call
      await adminClient.from('messages').insert({
        thread_id: thread_id,
        sender_type: 'mediator',
        content: terminationMessage,
        metadata: { safety_flag: true, escalation: 'session_terminated' },
      });
      return jsonResponse(req, {
        mediator_message: terminationMessage,
        safety_flag: true,
        escalation: 'session_terminated',
      });
    }

    const safetyResponse = await handleSafetyIfNeeded({
      req,
      adminClient,
      roomId: room_id,
      threadId: thread_id,
      userId: user.id,
      scope,
      language,
      messageText,
      userMessageCount,
    });
    if (safetyResponse) return safetyResponse;

    // R6: Load cross-session memory (fail-open — returns null on error)
    // A/B gate: only load memory for treatment group (or when no flag is set → default on)
    const memoryEnabled = memoryAbGroup !== 'control';
    let memoryContext: MemoryContext | null = null;
    if (memoryEnabled) {
      try {
        memoryContext = await loadSessionMemory(adminClient, user.id, room_id, language);
      } catch {
        // Fail-open: memory loading failure must never block mediation
        console.warn('R6: Memory loading failed (fail-open), continuing without memory');
      }
    }

    // R6: Track memory A/B events (fire-and-forget)
    if (memoryEnabled) {
      const hasOverlay = memoryContext !== null && (memoryContext.userMemories.length > 0 || memoryContext.dyadMemories.length > 0);
      captureEvent({
        distinctId: user.id,
        event: hasOverlay ? 'memory_overlay_injected' : 'memory_overlay_empty',
        properties: {
          room_id,
          memory_ab_group: memoryAbGroup ?? 'default',
          user_memory_count: memoryContext?.userMemories.length ?? 0,
          dyad_memory_count: memoryContext?.dyadMemories.length ?? 0,
          has_safety_profile: memoryContext?.safetyProfile !== null && memoryContext?.safetyProfile !== undefined,
        },
      });
    }

    // Reuse the already-loaded count for private scope
    const privateUserMessageCount = scope === 'private' ? userMessageCount : 0;

    const { data: recentMessageRows } = await adminClient
      .from('messages')
      .select('content, sender_type')
      .eq('thread_id', thread_id)
      .order('created_at', { ascending: false })
      .limit(4);

    const recentUserTexts = ((recentMessageRows || []) as Array<{ content: string; sender_type: string }>)
      .filter((row) => row.sender_type === 'user')
      .map((row) => row.content);

    const isEscalating = checkEscalation(messageText, recentUserTexts);
    const routing = selectMediationMode({
      roomStatus: validated.roomStatus,
      scope,
      isEscalating,
      language,
      privateUserMessageCount,
    });

    if (!routing.ok) {
      return jsonResponse(
        req,
        {
          error: routing.error,
          ...(routing.mediatorMessage ? { mediator_message: routing.mediatorMessage } : {}),
        },
        routing.status,
      );
    }
    const mode: MediationMode = routing.mode;

    // ==================== DR S4: PROCESS CONTRACT AUTO-CREATE ====================
    // On first SHARED_BRIDGE request, auto-create the contract if it doesn't exist.
    // This ensures the contract is always present before the gate check.
    if (mode === 'SHARED_BRIDGE') {
      const existing = await getProcessContract(adminClient, room_id);
      if (!existing) {
        // Get room metadata for context-aware rules
        const { data: roomMeta } = await adminClient
          .from('rooms')
          .select('intensity_assessment, relationship_type, transition_mode')
          .eq('id', room_id)
          .maybeSingle();

        const intensityAssessment = roomMeta?.intensity_assessment as Record<string, unknown> | null;
        const conflictFrame = (intensityAssessment?.conflict_classification as Record<string, unknown>)?.frame as string | null;
        // Read transition_mode from the room column (authoritative), NOT from intensity_assessment JSON
        const transitionMode = (roomMeta?.transition_mode as string | null) ?? null;
        const relationshipType = roomMeta?.relationship_type as string | null;

        await createProcessContract(
          adminClient,
          room_id,
          transitionMode as TransitionMode | null,
          conflictFrame as ConflictFrame | null,
          relationshipType as RelationshipType | null,
        );
      }
    }
    // ==================== /DR S4: PROCESS CONTRACT AUTO-CREATE ====================

    // ==================== DR S4: PROCESS CONTRACT GATE ====================
    // In shared bridge, both participants must have confirmed the process
    // contract before mediation can begin. If not confirmed, return early.
    if (mode === 'SHARED_BRIDGE') {
      const contractConfirmed = await isContractFullyConfirmed(adminClient, room_id);
      if (!contractConfirmed) {
        return jsonResponse(req, {
          mediator_message:
            language === 'de'
              ? 'Bevor das gemeinsame Gespräch beginnt, müssen beide Seiten die Gesprächsregeln bestätigen.'
              : 'Before the shared conversation begins, both sides must confirm the process rules.',
          contract_pending: true,
        });
      }
    }
    // ==================== /DR S4: PROCESS CONTRACT GATE ====================

    // ==================== SHARED BARRIER GATE ====================
    // In shared bridge, NEVER respond substantively until BOTH
    // participants have spoken since the last mediator response.
    // This prevents race conditions where the LLM hallucinates
    // the missing participant's position.
    if (mode === 'SHARED_BRIDGE') {
      const barrier = await checkSharedBarrier(adminClient, thread_id, room_id);

      if (barrier.shouldWait) {
        const ackContent = await persistBarrierAck(adminClient, thread_id, language);

        // eslint-disable-next-line no-console
        console.info('[barrier-gate] Waiting for second participant', {
          roomId: room_id,
          threadId: thread_id,
          distinctSenders: barrier.distinctSenderCount,
          waitingFor: barrier.waitingForUserId,
        });

        return jsonResponse(req, {
          mediator_message: ackContent,
          barrier_active: true,
        });
      }
    }
    // ==================== /SHARED BARRIER GATE ====================

    // ==================== DR S2: MEDIATOR TURN LOCK ====================
    // In shared bridge, atomically claim the mediator turn to prevent
    // duplicate LLM calls when two requests pass the barrier simultaneously.
    let mediatorTurnId: string | undefined;
    if (mode === 'SHARED_BRIDGE') {
      const turnClaim = await claimMediatorTurn(adminClient, room_id, thread_id);

      if (!turnClaim.claimed) {
        // Another request already claimed this turn — return 202
        return jsonResponse(
          req,
          {
            mediator_message:
              language === 'de' ? 'Der Mediator antwortet gerade. Einen Moment bitte.' : 'The mediator is responding. One moment please.',
            status: 'turn_in_progress',
            turn_epoch: turnClaim.turnEpoch,
          },
          202,
        );
      }

      mediatorTurnId = turnClaim.turnId;
    }
    // ==================== /DR S2: MEDIATOR TURN LOCK ====================

    const context = await buildConversationContext({
      adminClient,
      roomId: room_id,
      threadId: thread_id,
      scope,
      userId: user.id,
      mode,
      language,
    });

    const creditResponse = await ensureMediationCredit({
      req,
      userClient: authCtx.userClient,
      userId: user.id,
      language,
    });
    if (creditResponse) return creditResponse;

    // DR S2: Wrap LLM flows with turn commit/fail for shared bridge concurrency safety
    try {
      if (!context.bilingual || !context.currentParticipant || !context.otherParticipant) {
        const singleLanguageResponse = await runSingleLanguageFlow({
          adminClient,
          roomId: room_id,
          threadId: thread_id,
          userId: user.id,
          scope,
          mode,
          language,
          messageText,
          context,
          relationshipType,
          roomTransitionMode: transitionMode,
          roomIntensityTrail: intensityTrail,
          diagnosticDelivered,
          memoryContext,
        });

        // DR S2: Commit the turn on success
        if (mediatorTurnId) await commitMediatorTurn(adminClient, mediatorTurnId);
        return jsonResponse(req, singleLanguageResponse);
      }

      const bilingualResponse = await runBilingualFlow({
        adminClient,
        roomId: room_id,
        threadId: thread_id,
        mode,
        messageText,
        context,
        relationshipType,
        roomTransitionMode: transitionMode,
        roomIntensityTrail: intensityTrail,
        memoryContext,
      });

      // DR S2: Commit the turn on success
      if (mediatorTurnId) await commitMediatorTurn(adminClient, mediatorTurnId);
      return jsonResponse(req, bilingualResponse);
    } catch (llmError) {
      // DR S2: Release the turn lock on LLM failure so the next request can retry
      if (mediatorTurnId) await failMediatorTurn(adminClient, mediatorTurnId);
      throw llmError; // Re-throw to be caught by the outer catch
    }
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

// ============================================================
// DER DRITTE – Mediator Message Persistence
// ============================================================

import type { EdgeSupabaseClient, MediationMode, SupportedLanguage } from './types.ts';

const DEFAULT_ASSISTANT_PHASE = 'final_answer' as const;

interface SingleMessageParams {
  adminClient: EdgeSupabaseClient;
  threadId: string;
  mode: MediationMode;
  content: string;
  language?: SupportedLanguage;
  targetUserId?: string;
  bilingual?: boolean;
  hasEssenceContext?: boolean;
  hasConcreteStep?: boolean;
  /** S6-light: Additional metadata fields (e.g. internal_reasoning) merged into metadata */
  extraMetadata?: Record<string, unknown>;
}

function shouldMarkParaphrase(mode: MediationMode, hasEssenceContext = false): boolean {
  if (mode === 'SHARED_BRIDGE') {
    return true;
  }
  return mode === 'DEESCALATE_REWRITE' && hasEssenceContext;
}

export async function persistSingleMediatorMessage(params: SingleMessageParams): Promise<void> {
  const { adminClient, threadId, mode, content, language, targetUserId, bilingual, hasEssenceContext, hasConcreteStep, extraMetadata } =
    params;

  const metadata: Record<string, unknown> = { mode };
  metadata.phase = DEFAULT_ASSISTANT_PHASE;
  if (language) metadata.language = language;
  if (bilingual) metadata.bilingual = true;
  if (typeof hasConcreteStep === 'boolean') {
    metadata.has_concrete_step = hasConcreteStep;
  }
  if (shouldMarkParaphrase(mode, hasEssenceContext)) {
    metadata.is_paraphrase = true;
  }
  // S6-light: Merge extra metadata (e.g. internal_reasoning for audit)
  if (extraMetadata) {
    Object.assign(metadata, extraMetadata);
  }

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
    content,
    ...(targetUserId ? { target_user_id: targetUserId } : {}),
    metadata,
  });
}

interface BilingualMessagesParams {
  adminClient: EdgeSupabaseClient;
  threadId: string;
  mode: MediationMode;
  currentUserId: string;
  otherUserId: string;
  currentLanguage: SupportedLanguage;
  otherLanguage: SupportedLanguage;
  currentMessage: string;
  otherMessage: string;
  hasConcreteStep?: boolean;
  /** S6-light: Additional metadata for current participant's message */
  extraMetadataCurrent?: Record<string, unknown>;
  /** S6-light: Additional metadata for other participant's message */
  extraMetadataOther?: Record<string, unknown>;
}

export async function persistBilingualMediatorMessages(params: BilingualMessagesParams): Promise<void> {
  const {
    adminClient,
    threadId,
    mode,
    currentUserId,
    otherUserId,
    currentLanguage,
    otherLanguage,
    currentMessage,
    otherMessage,
    hasConcreteStep,
    extraMetadataCurrent,
    extraMetadataOther,
  } = params;

  const isParaphrase = mode === 'SHARED_BRIDGE';

  await adminClient.from('messages').insert([
    {
      thread_id: threadId,
      sender_type: 'mediator',
      content: currentMessage,
      target_user_id: currentUserId,
      metadata: {
        mode,
        phase: DEFAULT_ASSISTANT_PHASE,
        language: currentLanguage,
        bilingual: true,
        ...(typeof hasConcreteStep === 'boolean' ? { has_concrete_step: hasConcreteStep } : {}),
        ...(isParaphrase ? { is_paraphrase: true } : {}),
        ...(extraMetadataCurrent ?? {}),
      },
    },
    {
      thread_id: threadId,
      sender_type: 'mediator',
      content: otherMessage,
      target_user_id: otherUserId,
      metadata: {
        mode,
        phase: DEFAULT_ASSISTANT_PHASE,
        language: otherLanguage,
        bilingual: true,
        ...(typeof hasConcreteStep === 'boolean' ? { has_concrete_step: hasConcreteStep } : {}),
        ...(isParaphrase ? { is_paraphrase: true } : {}),
        ...(extraMetadataOther ?? {}),
      },
    },
  ]);
}

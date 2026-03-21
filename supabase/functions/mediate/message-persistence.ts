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
}

function shouldMarkParaphrase(mode: MediationMode, hasEssenceContext = false): boolean {
  if (mode === 'SHARED_BRIDGE') {
    return true;
  }
  return mode === 'DEESCALATE_REWRITE' && hasEssenceContext;
}

export async function persistSingleMediatorMessage(params: SingleMessageParams): Promise<void> {
  const { adminClient, threadId, mode, content, language, targetUserId, bilingual, hasEssenceContext, hasConcreteStep } = params;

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
      },
    },
  ]);
}

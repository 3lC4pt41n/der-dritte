// ============================================================
// DER DRITTE – Mediator Message Persistence
// ============================================================

import type { EdgeSupabaseClient, MediationMode, SupportedLanguage } from './types.ts';

interface SingleMessageParams {
  adminClient: EdgeSupabaseClient;
  threadId: string;
  mode: MediationMode;
  content: string;
  language?: SupportedLanguage;
  targetUserId?: string;
  bilingual?: boolean;
  hasEssenceContext?: boolean;
}

function shouldMarkParaphrase(mode: MediationMode, hasEssenceContext = false): boolean {
  if (mode === 'SHARED_BRIDGE') {
    return true;
  }
  return mode === 'DEESCALATE_REWRITE' && hasEssenceContext;
}

export async function persistSingleMediatorMessage(params: SingleMessageParams): Promise<void> {
  const { adminClient, threadId, mode, content, language, targetUserId, bilingual, hasEssenceContext } = params;

  const metadata: Record<string, unknown> = { mode };
  if (language) metadata.language = language;
  if (bilingual) metadata.bilingual = true;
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
        language: currentLanguage,
        bilingual: true,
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
        language: otherLanguage,
        bilingual: true,
        ...(isParaphrase ? { is_paraphrase: true } : {}),
      },
    },
  ]);
}

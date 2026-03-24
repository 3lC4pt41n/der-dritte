// ============================================================
// DER DRITTE – Conversation Context Builder
// ============================================================

import type {
  AssistantMessagePhase,
  EdgeSupabaseClient,
  MediationMode,
  SupportedLanguage,
  ParticipantWithLanguage,
  ThreadMessageRow,
  EssenceRow,
  RoomParticipantRow,
} from './types.ts';
import { getParticipantLanguages, isBilingual, formatEssenceContext } from './essence-generator.ts';
import { LANGUAGE_LABELS, ESSENCE_LABELS } from './prompts/shared.ts';

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  phase?: AssistantMessagePhase;
}

interface BuildConversationContextParams {
  adminClient: EdgeSupabaseClient;
  roomId: string;
  threadId: string;
  scope: 'private' | 'shared';
  userId: string;
  mode: MediationMode;
  language: SupportedLanguage;
}

interface ParticipantLanguages {
  userA: ParticipantWithLanguage | null;
  userB: ParticipantWithLanguage | null;
}

export interface ConversationContextResult {
  recentMessageRows: ThreadMessageRow[];
  conversationMessages: ConversationMessage[];
  sharedMessageCount: number;
  privateUserMessageCount: number;
  lastModeWasDeescalate: boolean;
  participantLangs: ParticipantLanguages;
  bilingual: boolean;
  currentParticipant: ParticipantWithLanguage | null;
  otherParticipant: ParticipantWithLanguage | null;
  hasEssenceContext: boolean;
}

export async function buildConversationContext(params: BuildConversationContextParams): Promise<ConversationContextResult> {
  const { adminClient, roomId, threadId, scope, userId, mode, language } = params;

  const { data: recentMessages } = await adminClient
    .from('messages')
    .select('*')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: false })
    .limit(12);

  const recentMessageRows = ((recentMessages || []) as ThreadMessageRow[]).filter(
    (row) => row.metadata?.is_translation !== true && row.metadata?.phase !== 'barrier_ack',
  );
  const lastMediatorMessage = recentMessageRows.find((row) => row.sender_type === 'mediator');
  const lastModeWasDeescalate = lastMediatorMessage?.metadata?.mode === 'DEESCALATE_REWRITE';
  const sharedMessageCount = recentMessageRows.length;
  const privateUserMessageCount = recentMessageRows.filter((row) => row.sender_type === 'user').length;

  const conversationMessages: ConversationMessage[] = [...recentMessageRows].reverse().map((row) =>
    row.sender_type === 'user'
      ? {
          role: 'user',
          content: row.content,
        }
      : {
          role: 'assistant',
          content: row.content,
          phase: row.metadata?.phase ?? 'final_answer',
        },
  );

  let participantLangs: ParticipantLanguages = {
    userA: null,
    userB: null,
  };

  if (scope === 'shared') {
    participantLangs = await getParticipantLanguages(adminClient, roomId);
  }

  const bilingual = scope === 'shared' && isBilingual(participantLangs.userA, participantLangs.userB);

  const currentParticipant =
    participantLangs.userA?.user_id === userId
      ? participantLangs.userA
      : participantLangs.userB?.user_id === userId
        ? participantLangs.userB
        : null;

  const otherParticipant = currentParticipant === participantLangs.userA ? participantLangs.userB : participantLangs.userA;

  let hasEssenceContext = false;
  if (mode === 'SHARED_BRIDGE') {
    const essenceLanguage: SupportedLanguage = bilingual ? 'en' : language;
    const essenceContextParts: string[] = [];

    const { data: gfkCards } = await adminClient
      .from('essence_cards')
      .select(
        'observation_person_a_lang, observation_person_b_lang, common_ground_person_a_lang, common_ground_person_b_lang, next_step_person_a_lang, next_step_person_b_lang',
      )
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(3);

    if (gfkCards?.length) {
      const latestCard = gfkCards[0] as Record<string, string | null>;
      const bilingualLangSuffix = currentParticipant?.role === 'participant_b' ? 'person_b_lang' : 'person_a_lang';
      const langSuffix = bilingual ? bilingualLangSuffix : essenceLanguage === 'de' ? 'person_a_lang' : 'person_b_lang';
      const observation = latestCard[`observation_${langSuffix}`] ?? latestCard.observation_person_a_lang;
      const commonGround = latestCard[`common_ground_${langSuffix}`] ?? latestCard.common_ground_person_a_lang;
      const nextStep = latestCard[`next_step_${langSuffix}`] ?? latestCard.next_step_person_a_lang;

      const gfkParts = [
        observation ? `Observation: ${observation}` : '',
        commonGround ? `Common Ground: ${commonGround}` : '',
        nextStep ? `Next Step: ${nextStep}` : '',
      ].filter(Boolean);

      if (gfkParts.length > 0) {
        essenceContextParts.push(`[GFK ESSENCE — USE AS SCAFFOLD UNLESS LIVE MESSAGES CONTRADICT IT]\n${gfkParts.join('\n')}`);
      }
    }

    const { data: essences } = await adminClient.from('essences').select('*').eq('room_id', roomId).order('version', { ascending: false });

    if (essences?.length) {
      let userAId = participantLangs.userA?.user_id ?? null;
      let userBId = participantLangs.userB?.user_id ?? null;

      if (!userAId || !userBId) {
        const { data: participants } = await adminClient.from('room_participants').select('user_id, role').eq('room_id', roomId);
        const participantRows = (participants || []) as RoomParticipantRow[];
        userAId = participantRows.find((participantRow) => participantRow.role === 'participant_a')?.user_id ?? null;
        userBId = participantRows.find((participantRow) => participantRow.role === 'participant_b')?.user_id ?? null;
      }

      if (userAId && userBId) {
        const essenceRows = essences as EssenceRow[];
        const essA = essenceRows.filter((essence) => essence.user_id === userAId);
        const essB = essenceRows.filter((essence) => essence.user_id === userBId);

        const legacyContext = [
          essA.length ? formatEssenceContext(essA[0].content, ESSENCE_LABELS[essenceLanguage].personA, essenceLanguage) : '',
          essB.length ? formatEssenceContext(essB[0].content, ESSENCE_LABELS[essenceLanguage].personB, essenceLanguage) : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        if (legacyContext) {
          essenceContextParts.push(legacyContext);
        }
      }
    }

    if (essenceContextParts.length > 0) {
      const essenceContextHeader = essenceLanguage === 'de' ? 'ESSENZ-KONTEXT' : 'ESSENCE CONTEXT';
      conversationMessages.unshift({
        role: 'user',
        content: `[${essenceContextHeader}]\n${essenceContextParts.join('\n\n')}`,
      });
      conversationMessages.splice(1, 0, {
        role: 'assistant',
        content: LANGUAGE_LABELS[essenceLanguage].acknowledge,
        phase: 'final_answer',
      });
      hasEssenceContext = true;
    }
  }

  return {
    recentMessageRows,
    conversationMessages,
    sharedMessageCount,
    privateUserMessageCount,
    lastModeWasDeescalate,
    participantLangs,
    bilingual,
    currentParticipant,
    otherParticipant,
    hasEssenceContext,
  };
}

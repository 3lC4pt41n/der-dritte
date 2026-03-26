import type { Message } from '../../types';

export type ChatScope = 'private' | 'shared';
export type ReadOnlyReason = 'waiting' | 'paused' | 'closed' | 'terminated_safety';

export type SendChatMessageResult =
  | { status: 'sent'; suggestedRewrites: string[] }
  | { status: 'empty' }
  | { status: 'read_only'; reason: ReadOnlyReason }
  | { status: 'no_tokens' }
  | { status: 'contract_pending'; mediatorMessage: string }
  | { status: 'error'; error: unknown };

interface SendMessageFlowContext {
  readOnlyReason: ReadOnlyReason | null;
  messageText: string;
  scope: ChatScope;
  roomId: string;
  threadId: string;
  currentUserId: string | null;
  language: string;
}

interface SendMessageFlowDependencies {
  now: () => number;
  nowIso: () => string;
  canSendMessage: () => Promise<{ allowed: boolean }>;
  resolveUserId: () => Promise<string | null>;
  persistUserMessage: (threadId: string, content: string, senderUserId: string) => Promise<Message>;
  getAccessToken: () => Promise<string | null>;
  mediate: (request: {
    roomId: string;
    threadId: string;
    message: string;
    scope: ChatScope;
    language: string;
    accessToken: string | null;
  }) => Promise<unknown>;
  parseSuggestedRewrites: (payload: unknown) => string[];
}

interface SendMessageFlowMutations {
  setSending: (value: boolean) => void;
  setMediatorTyping: (value: boolean) => void;
  setMessageText: (value: string) => void;
  setCurrentUserId: (value: string) => void;
  appendMessage: (message: Message) => void;
  replaceOptimisticMessage: (optimisticMessageId: string, message: Message) => void;
  removeMessage: (messageId: string) => void;
}

interface ExecuteSendMessageFlowArgs {
  context: SendMessageFlowContext;
  dependencies: SendMessageFlowDependencies;
  mutations: SendMessageFlowMutations;
}

function isNoCreditsError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const maybeCode = (error as Error & { code?: unknown }).code;
  return error.name === 'MediationNoCreditsError' || maybeCode === 'no_tokens';
}

export async function executeSendMessageFlow({
  context,
  dependencies,
  mutations,
}: ExecuteSendMessageFlowArgs): Promise<SendChatMessageResult> {
  if (context.readOnlyReason) {
    return { status: 'read_only', reason: context.readOnlyReason };
  }

  const userMessage = context.messageText.trim();
  if (!userMessage) {
    return { status: 'empty' };
  }

  let messagePersisted = false;
  let optimisticMessageId: string | null = null;

  mutations.setSending(true);

  try {
    const access = await dependencies.canSendMessage();
    if (!access.allowed) {
      return { status: 'no_tokens' };
    }

    let senderUserId = context.currentUserId;
    if (!senderUserId) {
      senderUserId = await dependencies.resolveUserId();
    }

    if (!senderUserId) {
      throw new Error('Not authenticated');
    }

    const accessToken = await dependencies.getAccessToken();

    mutations.setCurrentUserId(senderUserId);
    mutations.setMessageText('');

    optimisticMessageId = `temp-${dependencies.now()}`;
    const optimisticMessage: Message = {
      id: optimisticMessageId,
      thread_id: context.threadId,
      sender_type: 'user',
      sender_user_id: senderUserId,
      content: userMessage,
      metadata: { optimistic: true },
      created_at: dependencies.nowIso(),
    };

    mutations.appendMessage(optimisticMessage);

    const savedUserMessage = await dependencies.persistUserMessage(context.threadId, userMessage, senderUserId);
    mutations.replaceOptimisticMessage(optimisticMessageId, savedUserMessage);

    messagePersisted = true;
    mutations.setMediatorTyping(true);

    const mediationPayload = await dependencies.mediate({
      roomId: context.roomId,
      threadId: context.threadId,
      message: userMessage,
      scope: context.scope,
      language: context.language,
      accessToken,
    });

    // Handle contract-pending gate response: server returns JSON with
    // contract_pending=true and a mediator_message but does NOT persist it.
    // The client must surface this message to the user.
    const payload = mediationPayload as Record<string, unknown> | null;
    if (payload?.contract_pending === true && typeof payload.mediator_message === 'string') {
      mutations.setMediatorTyping(false);
      // Inject the server's explanation as a local mediator message so the user sees feedback
      const contractMessage: Message = {
        id: `contract-pending-${dependencies.now()}`,
        thread_id: context.threadId,
        sender_type: 'mediator',
        sender_user_id: null,
        content: payload.mediator_message,
        metadata: { phase: 'contract_pending', local: true },
        created_at: dependencies.nowIso(),
      };
      mutations.appendMessage(contractMessage);
      return { status: 'contract_pending', mediatorMessage: payload.mediator_message };
    }

    const suggestedRewrites = context.scope === 'shared' ? dependencies.parseSuggestedRewrites(mediationPayload) : [];

    return { status: 'sent', suggestedRewrites };
  } catch (error) {
    mutations.setMediatorTyping(false);

    if (isNoCreditsError(error)) {
      return { status: 'no_tokens' };
    }

    if (!messagePersisted) {
      if (optimisticMessageId) {
        mutations.removeMessage(optimisticMessageId);
      }
      mutations.setMessageText(userMessage);
    }

    return { status: 'error', error };
  } finally {
    mutations.setSending(false);
  }
}

import { useEffect, useMemo, useState } from 'react';
import { getRoom } from '../lib/db/rooms';
import { getMessages, sendMessage as persistMessage, subscribeToMessages } from '../lib/db/messages';
import { canSendMessage, consumeToken } from '../lib/purchases';
import { supabase } from '../lib/supabase';
import i18n from '../i18n';
import { track } from '../lib/analytics';
import { Sentry } from '../lib/sentry';
import { executeSendMessageFlow, type ChatScope, type ReadOnlyReason, type SendChatMessageResult } from './chatRoom/sendMessageFlow';
import type { Message, RoomStatus } from '../types';

interface UseChatRoomOptions {
  roomId: string;
  threadId: string;
  scope: ChatScope;
}

export type { SendChatMessageResult };

interface MediationResponsePayload {
  suggested_rewrites?: unknown;
}

const LOAD_MESSAGES_MAX_ATTEMPTS = 2;
const LOAD_MESSAGES_RETRY_DELAY_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseSuggestedRewrites(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const { suggested_rewrites } = payload as MediationResponsePayload;
  if (!Array.isArray(suggested_rewrites)) {
    return [];
  }

  return suggested_rewrites
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .map((value) => value.trim())
    .slice(0, 2);
}

function getLatestSafetyMessageId(messages: Message[]): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const metadata = messages[index].metadata as { safety_flag?: unknown } | null | undefined;
    if (metadata?.safety_flag === true) {
      return messages[index].id;
    }
  }
  return null;
}

export function useChatRoom({ roomId, threadId, scope }: UseChatRoomOptions) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [sending, setSending] = useState(false);
  const [isMediatorTyping, setIsMediatorTyping] = useState(false);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);
  const [dismissedSafetyMessageId, setDismissedSafetyMessageId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadCurrentUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!cancelled) {
        setCurrentUserId(user?.id || null);
      }
    };

    void loadCurrentUser();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setDismissedSafetyMessageId(null);
  }, [threadId]);

  useEffect(() => {
    let cancelled = false;

    const loadRoomStatus = async () => {
      try {
        const room = await getRoom(roomId);
        if (!cancelled) {
          setRoomStatus(room.status);
        }
      } catch (error) {
        console.error('Room status could not be loaded:', error);
      }
    };

    void loadRoomStatus();

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  useEffect(() => {
    const channel = supabase
      .channel(`room-status:${scope}:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const nextStatus = (payload.new as { status?: RoomStatus }).status;
          if (nextStatus) {
            setRoomStatus(nextStatus);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, scope]);

  useEffect(() => {
    let cancelled = false;

    const loadMessages = async () => {
      setLoading(true);
      setIsMediatorTyping(false);

      for (let attempt = 1; attempt <= LOAD_MESSAGES_MAX_ATTEMPTS; attempt += 1) {
        try {
          const loadedMessages = await getMessages(threadId);
          if (!cancelled) {
            setMessages(loadedMessages);
            setLoadError(null);
            setLoading(false);
          }
          return;
        } catch (error) {
          if (attempt < LOAD_MESSAGES_MAX_ATTEMPTS) {
            await sleep(LOAD_MESSAGES_RETRY_DELAY_MS);
            if (cancelled) {
              return;
            }
            continue;
          }

          if (!cancelled) {
            setLoadError(error);
            console.error('Messages could not be loaded:', error);
            setLoading(false);
          }
          return;
        }
      }
    };

    void loadMessages();

    return () => {
      cancelled = true;
    };
  }, [threadId]);

  useEffect(() => {
    const unsubscribe = subscribeToMessages(threadId, (newMessage) => {
      if (newMessage.target_user_id && (!currentUserId || newMessage.target_user_id !== currentUserId)) {
        return;
      }

      setMessages((prev) => {
        if (prev.some((msg) => msg.id === newMessage.id)) return prev;

        const optimisticIndex = prev.findIndex(
          (msg) =>
            msg.id.startsWith('temp-') &&
            msg.sender_type === 'user' &&
            msg.sender_user_id === newMessage.sender_user_id &&
            msg.content === newMessage.content,
        );

        if (optimisticIndex !== -1) {
          const next = [...prev];
          next[optimisticIndex] = newMessage;
          return next;
        }

        return [...prev, newMessage];
      });

      if (newMessage.sender_type === 'mediator') {
        setIsMediatorTyping(false);
      }
    });

    return () => unsubscribe();
  }, [threadId, currentUserId]);

  const readOnlyReason: ReadOnlyReason | null = useMemo(() => {
    if (roomStatus === 'paused') return 'paused';
    if (roomStatus === 'closed') return 'closed';
    // Private rooms: allow chat during waiting, private_phase, and ready_phase
    // Shared room: only allow during shared_active (or legacy 'active')
    if (scope === 'shared') {
      if (roomStatus === 'waiting' || roomStatus === 'private_phase' || roomStatus === 'ready_phase') {
        return 'waiting';
      }
    }
    // For private scope: waiting is allowed (Person A can chat immediately)
    return null;
  }, [roomStatus, scope]);

  const latestSafetyMessageId = useMemo(() => getLatestSafetyMessageId(messages), [messages]);
  const showSafetyBanner = Boolean(latestSafetyMessageId) && latestSafetyMessageId !== dismissedSafetyMessageId;

  const sendMessage = async (): Promise<SendChatMessageResult> => {
    const result = await executeSendMessageFlow({
      context: {
        readOnlyReason,
        messageText,
        scope,
        roomId,
        threadId,
        currentUserId,
        language: i18n.language,
      },
      dependencies: {
        now: () => Date.now(),
        nowIso: () => new Date().toISOString(),
        canSendMessage,
        resolveUserId: async () => {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          return user?.id || null;
        },
        persistUserMessage: (threadIdValue, content, senderUserId) => persistMessage(threadIdValue, content, 'user', senderUserId),
        getAccessToken: async () => {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          return session?.access_token || null;
        },
        mediate: async ({ roomId: nextRoomId, threadId: nextThreadId, message, scope: nextScope, language, accessToken }) => {
          const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/mediate`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify({
              room_id: nextRoomId,
              thread_id: nextThreadId,
              message,
              scope: nextScope,
              language,
            }),
          });

          if (!response.ok) {
            const errorBody = await response.text().catch(() => '');
            throw new Error(`Mediation API failed (HTTP ${response.status}): ${errorBody.slice(0, 200)}`);
          }

          return response.json();
        },
        parseSuggestedRewrites,
        consumeToken,
        onTokenConsumeWarning: () => {
          console.warn('Token could not be consumed after successful mediation');
          Sentry.captureMessage('Token consume failed after mediation', {
            level: 'warning',
            tags: { module: 'chat', operation: 'consumeToken' },
          });
        },
      },
      mutations: {
        setSending,
        setMediatorTyping: setIsMediatorTyping,
        setMessageText,
        setCurrentUserId: (senderUserId) => {
          setCurrentUserId((prev) => prev || senderUserId);
        },
        appendMessage: (message) => {
          setMessages((prev) => [...prev, message]);
        },
        replaceOptimisticMessage: (optimisticMessageId, savedUserMessage) => {
          setMessages((prev) => {
            const withoutOptimistic = prev.filter((msg) => msg.id !== optimisticMessageId);
            if (withoutOptimistic.some((msg) => msg.id === savedUserMessage.id)) {
              return withoutOptimistic;
            }
            return [...withoutOptimistic, savedUserMessage];
          });
        },
        removeMessage: (messageId) => {
          setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
        },
      },
    });

    if (result.status === 'sent') {
      track('message_sent', { scope, room_id: roomId });
      track('mediation_received', { scope, room_id: roomId });
    }

    return result;
  };

  return {
    messages,
    messageText,
    setMessageText,
    loading,
    loadError,
    sending,
    isMediatorTyping,
    currentUserId,
    roomStatus,
    isReadOnly: Boolean(readOnlyReason),
    readOnlyReason,
    latestSafetyMessageId,
    showSafetyBanner,
    dismissSafetyBanner: setDismissedSafetyMessageId,
    sendMessage,
  };
}

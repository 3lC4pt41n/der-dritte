import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getRoom } from '../lib/db/rooms';
import { getMessages, sendMessage as persistMessage, subscribeToMessages } from '../lib/db/messages';
import { canSendMessage } from '../lib/purchases';
import { getRequiredAccessToken, supabase } from '../lib/supabase';
import { getCurrentLanguage } from '../i18n';
import { track } from '../lib/analytics';
import { getErrorMessage } from '../lib/errors';
import { Sentry } from '../lib/sentry';
import { executeSendMessageFlow, type ChatScope, type ReadOnlyReason, type SendChatMessageResult } from './chatRoom/sendMessageFlow';
import { invokeMediationRequest, sendSharedMessage } from '../services/mediation';
import { useAppStateReconnect } from './useAppStateReconnect';
import type { IntensityAssessment, Message, RoomStatus, TransitionMode } from '../types';

/** Safety timeout for the mediator typing indicator. If the mediation
 *  request takes longer than this (e.g. due to stale connection after
 *  idle), the typing indicator is dismissed to prevent an infinite spinner. */
const MEDIATOR_TYPING_TIMEOUT_MS = 60_000;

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
  const [transitionMode, setTransitionMode] = useState<TransitionMode | null>(null);
  const [intensityAssessment, setIntensityAssessment] = useState<IntensityAssessment | null>(null);
  const [dismissedSafetyBannerKey, setDismissedSafetyBannerKey] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Safety timeout: if isMediatorTyping stays true for too long (stale request),
  // reset it to prevent an infinite spinner.
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isMediatorTyping) {
      typingTimeoutRef.current = setTimeout(() => {
        console.warn('[useChatRoom] Mediator typing timeout — dismissing typing indicator');
        setIsMediatorTyping(false);
        setSending(false);
      }, MEDIATOR_TYPING_TIMEOUT_MS);
    } else if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [isMediatorTyping]);

  // Reconnect realtime channels and re-fetch messages when app returns from background.
  const handleForeground = useCallback(() => {
    const refreshMessages = async () => {
      try {
        const freshMessages = await getMessages(threadId);
        setMessages(freshMessages);
        setIsMediatorTyping(false);
        setSending(false);
        setLoading(false);
      } catch (err) {
        console.warn('[useChatRoom] Message refresh on foreground failed:', err);
      }
    };

    void refreshMessages();
  }, [threadId]);

  useAppStateReconnect({ onForeground: handleForeground });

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
    let cancelled = false;

    const loadRoomStatus = async () => {
      try {
        const room = await getRoom(roomId);
        if (!cancelled) {
          setRoomStatus(room.status);
          setTransitionMode(room.transition_mode);
          setIntensityAssessment(room.intensity_assessment);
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
          const nextRoom = payload.new as {
            status?: RoomStatus;
            transition_mode?: TransitionMode | null;
            intensity_assessment?: IntensityAssessment | null;
          };
          const nextStatus = nextRoom.status;
          if (nextStatus) {
            setRoomStatus(nextStatus);
          }
          if ('transition_mode' in nextRoom) {
            setTransitionMode(nextRoom.transition_mode ?? null);
          }
          if ('intensity_assessment' in nextRoom) {
            setIntensityAssessment(nextRoom.intensity_assessment ?? null);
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
    let cancelled = false;

    const unsubscribe = subscribeToMessages(
      threadId,
      (newMessage) => {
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
      },
      // Once the realtime subscription is confirmed active, re-fetch messages
      // to close any gap between the initial load and subscription activation.
      // This prevents missed messages when the INSERT fires before the channel
      // is fully subscribed (race condition).
      async () => {
        if (cancelled) return;
        try {
          const freshMessages = await getMessages(threadId);
          if (!cancelled) {
            setMessages((prev) => {
              // Merge: keep all existing messages (including optimistic ones)
              // and add any that were missed during the subscription gap.
              const existingIds = new Set(prev.map((m) => m.id));
              const missed = freshMessages.filter((m) => !existingIds.has(m.id));
              if (missed.length === 0) return prev;
              const merged = [...prev.filter((m) => !m.id.startsWith('temp-')), ...missed];
              // Re-merge any optimistic messages that haven't been confirmed yet
              const confirmedIds = new Set(merged.map((m) => m.id));
              const pendingOptimistic = prev.filter((m) => m.id.startsWith('temp-') && !confirmedIds.has(m.id));
              return [...merged, ...pendingOptimistic].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
            });
          }
        } catch (error) {
          console.warn('Failed to re-fetch messages after subscription activated:', error);
        }
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [threadId, currentUserId]);

  const readOnlyReason: ReadOnlyReason | null = useMemo(() => {
    if (roomStatus === 'terminated_safety') return 'terminated_safety';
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
  const latestSafetyBannerKey = useMemo(
    () => (latestSafetyMessageId ? `${threadId}:${latestSafetyMessageId}` : null),
    [threadId, latestSafetyMessageId],
  );
  const showSafetyBanner = Boolean(latestSafetyBannerKey) && latestSafetyBannerKey !== dismissedSafetyBannerKey;

  const dismissSafetyBanner = (messageId: string | null) => {
    if (!messageId) {
      return;
    }

    setDismissedSafetyBannerKey(`${threadId}:${messageId}`);
  };

  const sendMessage = async (): Promise<SendChatMessageResult> => {
    const result = await executeSendMessageFlow({
      context: {
        readOnlyReason,
        messageText,
        scope,
        roomId,
        threadId,
        currentUserId,
        language: getCurrentLanguage(),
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
        getAccessToken: getRequiredAccessToken,
        mediate: async ({ roomId: nextRoomId, threadId: nextThreadId, message, scope: nextScope, language }) =>
          invokeMediationRequest({
            roomId: nextRoomId,
            threadId: nextThreadId,
            message,
            scope: nextScope,
            language,
          }),
        sendShared: async ({ roomId: r, threadId: t, message: m, language: l }) =>
          sendSharedMessage({ roomId: r, threadId: t, message: m, language: l }),
        parseSuggestedRewrites,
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

    if (result.status === 'error') {
      Sentry.captureException(result.error, {
        tags: { module: 'chat', operation: 'mediate', scope },
        extra: {
          room_id: roomId,
          thread_id: threadId,
          message_preview: messageText.trim().slice(0, 120),
          error_message: getErrorMessage(result.error),
        },
      });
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
    transitionMode,
    intensityAssessment,
    isReadOnly: Boolean(readOnlyReason),
    readOnlyReason,
    latestSafetyMessageId,
    showSafetyBanner,
    dismissSafetyBanner,
    sendMessage,
  };
}

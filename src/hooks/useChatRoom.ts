import { useEffect, useMemo, useState } from 'react';
import { getRoom } from '../lib/db/rooms';
import { getMessages, sendMessage as persistMessage, subscribeToMessages } from '../lib/db/messages';
import { canSendMessage, consumeToken } from '../lib/purchases';
import { supabase } from '../lib/supabase';
import type { Message, RoomStatus } from '../types';

type ChatScope = 'private' | 'shared';
type ReadOnlyReason = 'waiting' | 'paused' | 'closed';

interface UseChatRoomOptions {
  roomId: string;
  threadId: string;
  scope: ChatScope;
}

export type SendChatMessageResult =
  | { status: 'sent'; suggestedRewrites: string[] }
  | { status: 'empty' }
  | { status: 'read_only'; reason: ReadOnlyReason }
  | { status: 'no_tokens' }
  | { status: 'error'; error: unknown };

interface MediationResponsePayload {
  suggested_rewrites?: unknown;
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
      try {
        setLoading(true);
        setIsMediatorTyping(false);
        const loadedMessages = await getMessages(threadId);
        if (!cancelled) {
          setMessages(loadedMessages);
          setLoadError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error);
          console.error('Messages could not be loaded:', error);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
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
  }, [threadId]);

  const readOnlyReason: ReadOnlyReason | null = useMemo(() => {
    if (roomStatus === 'paused') return 'paused';
    if (roomStatus === 'closed') return 'closed';
    if (roomStatus === 'waiting') return 'waiting';
    return null;
  }, [roomStatus]);

  const latestSafetyMessageId = useMemo(() => getLatestSafetyMessageId(messages), [messages]);
  const showSafetyBanner = Boolean(latestSafetyMessageId) && latestSafetyMessageId !== dismissedSafetyMessageId;

  const sendMessage = async (): Promise<SendChatMessageResult> => {
    if (readOnlyReason) {
      return { status: 'read_only', reason: readOnlyReason };
    }

    if (!messageText.trim()) {
      return { status: 'empty' };
    }

    const userMessage = messageText.trim();
    let messagePersisted = false;
    let optimisticMessageId: string | null = null;

    setSending(true);

    try {
      const access = await canSendMessage();
      if (!access.allowed) {
        return { status: 'no_tokens' };
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error('Not authenticated');
      }

      setCurrentUserId((prev) => prev || user.id);
      setMessageText('');

      optimisticMessageId = `temp-${Date.now()}`;
      const optimisticMessage: Message = {
        id: optimisticMessageId,
        thread_id: threadId,
        sender_type: 'user',
        sender_user_id: user.id,
        content: userMessage,
        metadata: { optimistic: true },
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimisticMessage]);

      const savedUserMessage = await persistMessage(threadId, userMessage, 'user', user.id);
      setMessages((prev) => {
        const withoutOptimistic = optimisticMessageId ? prev.filter((msg) => msg.id !== optimisticMessageId) : prev;
        if (withoutOptimistic.some((msg) => msg.id === savedUserMessage.id)) {
          return withoutOptimistic;
        }
        return [...withoutOptimistic, savedUserMessage];
      });

      messagePersisted = true;
      setIsMediatorTyping(true);

      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;

      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/mediate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          room_id: roomId,
          thread_id: threadId,
          message: userMessage,
          scope,
        }),
      });

      if (!response.ok) {
        throw new Error('API request failed');
      }

      const payload: unknown = await response.json();
      const suggestedRewrites = scope === 'shared' ? parseSuggestedRewrites(payload) : [];

      // Charge only after successful mediation.
      const consumed = await consumeToken();
      if (!consumed) {
        console.warn('Token could not be consumed after successful mediation');
      }

      return { status: 'sent', suggestedRewrites };
    } catch (error) {
      setIsMediatorTyping(false);

      if (!messagePersisted) {
        if (optimisticMessageId) {
          setMessages((prev) => prev.filter((msg) => msg.id !== optimisticMessageId));
        }
        setMessageText(userMessage);
      }

      return { status: 'error', error };
    } finally {
      setSending(false);
    }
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

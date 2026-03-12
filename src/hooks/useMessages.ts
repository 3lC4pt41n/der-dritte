// ============================================================
// DER DRITTE – useMessages Hook
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import { getMessages, subscribeToMessages } from '../lib/db/messages';
import type { Message } from '../types';
import { getErrorMessage } from '../lib/errors';

export function useMessages(threadId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initial load
  const loadMessages = useCallback(async () => {
    if (!threadId) return;
    setLoading(true);
    try {
      const data = await getMessages(threadId);
      setMessages(data);
      setError(null);
    } catch (e: unknown) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [threadId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Realtime subscription
  useEffect(() => {
    if (!threadId) return;

    const unsubscribe = subscribeToMessages(threadId, (newMessage) => {
      setMessages((prev) => {
        // Deduplicate
        if (prev.some((m) => m.id === newMessage.id)) return prev;
        return [...prev, newMessage];
      });
    });

    return unsubscribe;
  }, [threadId]);

  return { messages, loading, error, reload: loadMessages };
}

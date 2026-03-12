// ============================================================
// DER DRITTE – useMediation Hook
// ============================================================

import { useState, useCallback } from 'react';
import type { MediationResponse } from '../types';
import { getErrorMessage } from '../lib/errors';

interface MediateParams {
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
}

export function useMediation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestedRewrites, setSuggestedRewrites] = useState<string[]>([]);

  const mediate = useCallback(async (params: MediateParams): Promise<MediationResponse | null> => {
    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

      const response = await fetch(`${apiUrl}/api/mediate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });

      if (!response.ok) {
        throw new Error(`API Fehler: ${response.status}`);
      }

      const data: MediationResponse = await response.json();

      if (data.suggested_rewrites?.length) {
        setSuggestedRewrites(data.suggested_rewrites);
      } else {
        setSuggestedRewrites([]);
      }

      return data;
    } catch (e: unknown) {
      setError(getErrorMessage(e));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearRewrites = useCallback(() => {
    setSuggestedRewrites([]);
  }, []);

  return { mediate, loading, error, suggestedRewrites, clearRewrites };
}

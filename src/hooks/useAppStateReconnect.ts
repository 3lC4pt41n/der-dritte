// ============================================================
// DER DRITTE – App State Reconnect Hook
// ============================================================
// Handles app lifecycle transitions (background → foreground).
// When the app returns from idle/background:
//   1. Reconnects Supabase realtime channels
//   2. Refreshes the auth session (token may have expired)
//   3. Calls an optional onForeground callback for screen-level refresh
//
// Without this, realtime channels go stale after idle time,
// promises never resolve, and loading spinners hang indefinitely.
// ============================================================

import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { supabase } from '../lib/supabase';

interface UseAppStateReconnectOptions {
  /** Called when app returns to foreground. Use to re-fetch data. */
  onForeground?: () => void;
  /** Minimum ms the app must have been backgrounded to trigger reconnect. Default: 5000 */
  minBackgroundMs?: number;
}

/**
 * Hook that reconnects Supabase realtime and refreshes auth
 * when the app transitions from background to foreground.
 */
export function useAppStateReconnect(options: UseAppStateReconnectOptions = {}) {
  const { onForeground, minBackgroundMs = 5000 } = options;
  const backgroundedAtRef = useRef<number | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      const previousState = appStateRef.current;

      if (previousState === 'active' && nextState.match(/inactive|background/)) {
        // App going to background — record timestamp
        backgroundedAtRef.current = Date.now();
      }

      if (nextState === 'active' && previousState.match(/inactive|background/)) {
        // App returning to foreground
        const backgroundedAt = backgroundedAtRef.current;
        const wasBackgroundedLongEnough = backgroundedAt !== null && Date.now() - backgroundedAt >= minBackgroundMs;

        if (wasBackgroundedLongEnough) {
          // eslint-disable-next-line no-console
          console.info('[AppState] Returning from background — reconnecting realtime & refreshing session');

          // 1. Reconnect all realtime channels
          // Supabase JS v2: disconnect + connect forces a fresh WebSocket
          try {
            supabase.realtime.disconnect();
            supabase.realtime.connect();
          } catch (err) {
            console.warn('[AppState] Realtime reconnect failed:', err);
          }

          // 2. Refresh auth session (token may have expired during idle)
          supabase.auth.refreshSession().catch((err) => {
            console.warn('[AppState] Session refresh after foreground failed:', err);
          });

          // 3. Notify caller to re-fetch data
          if (onForeground) {
            try {
              onForeground();
            } catch (err) {
              console.warn('[AppState] onForeground callback failed:', err);
            }
          }
        }

        backgroundedAtRef.current = null;
      }

      appStateRef.current = nextState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [onForeground, minBackgroundMs]);
}

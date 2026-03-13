// ============================================================
// DER DRITTE – Analytics Module
// ============================================================
// Lightweight analytics abstraction. Currently logs to console.
// Swap the implementation for PostHog, Mixpanel, or Amplitude
// when you're ready — the rest of the codebase only imports
// `track` and `identify` from this file.
// ============================================================

type EventProperties = Record<string, string | number | boolean | null>;

const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? '';
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

let _userId: string | null = null;
let _enabled = false;

/**
 * Initialize analytics. Call once at app start.
 * No-op when EXPO_PUBLIC_POSTHOG_API_KEY is not set.
 */
export function initAnalytics(): void {
  if (!POSTHOG_API_KEY) {
    if (__DEV__) console.log('[Analytics] No API key – tracking disabled'); // eslint-disable-line no-console
    return;
  }
  _enabled = true;
  if (__DEV__) console.log('[Analytics] Initialized'); // eslint-disable-line no-console
}

/**
 * Identify the current user (call after login).
 */
export function identify(userId: string, traits?: EventProperties): void {
  _userId = userId;
  if (!_enabled) {
    if (__DEV__) console.log('[Analytics] identify', userId, traits); // eslint-disable-line no-console
    return;
  }

  // PostHog identify via HTTP API (fire-and-forget)
  post('/capture/', {
    api_key: POSTHOG_API_KEY,
    distinct_id: userId,
    event: '$identify',
    properties: { $set: traits ?? {} },
  });
}

/**
 * Reset analytics state (call after logout).
 */
export function resetAnalytics(): void {
  _userId = null;
}

/**
 * Track a named event with optional properties.
 */
export function track(event: string, properties?: EventProperties): void {
  if (!_enabled) {
    if (__DEV__) console.log('[Analytics] track', event, properties); // eslint-disable-line no-console
    return;
  }

  post('/capture/', {
    api_key: POSTHOG_API_KEY,
    distinct_id: _userId ?? 'anonymous',
    event,
    properties: {
      ...properties,
      $lib: 'der-dritte',
    },
  });
}

// ---- PostHog HTTP API (lightweight, no SDK needed) ----

function post(path: string, body: unknown): void {
  fetch(`${POSTHOG_HOST}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch((err) => {
    if (__DEV__) console.warn('[Analytics] POST failed:', err);
  });
}

// ============================================================
// DER DRITTE – Analytics Module (PostHog SDK)
// ============================================================
// Platform-specific PostHog integration with feature flags and
// persistent event queueing. All callsites continue to use the
// same `track`, `identify`, `resetAnalytics` API surface.
// ============================================================

import { Platform } from 'react-native';
import type PostHogNative from 'posthog-react-native';
import type { PostHogOptions as NativePostHogOptions } from 'posthog-react-native';
import type { PostHog as PostHogWeb } from 'posthog-js';

type EventProperties = Record<string, string | number | boolean | null>;
type NativePostHogConstructor = new (apiKey: string, options?: NativePostHogOptions) => PostHogNative;
type AnalyticsClient = { platform: 'native'; client: PostHogNative } | { platform: 'web'; client: PostHogWeb };
type PostHogWebModule = { default: PostHogWeb };

const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? '';
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

let _client: AnalyticsClient | null = null;

/**
 * Initialize PostHog. Call once at app start.
 * No-op when EXPO_PUBLIC_POSTHOG_API_KEY is not set.
 */
export function initAnalytics(): void {
  if (_client) return;

  if (!POSTHOG_API_KEY) {
    if (__DEV__) console.log('[Analytics] No API key – tracking disabled'); // eslint-disable-line no-console
    return;
  }

  if (Platform.OS === 'web') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const posthog = (require('posthog-js') as PostHogWebModule).default;
    posthog.init(POSTHOG_API_KEY, {
      api_host: POSTHOG_HOST,
      autocapture: false,
      capture_pageview: false,
      person_profiles: 'identified_only',
    });
    _client = { platform: 'web', client: posthog };
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const PostHog = (require('posthog-react-native') as { default: NativePostHogConstructor }).default;
    _client = {
      platform: 'native',
      client: new PostHog(POSTHOG_API_KEY, {
        host: POSTHOG_HOST,
        // Flush events every 30s or when 20 events are queued
        flushAt: 20,
        flushInterval: 30000,
        // Automatically load feature flags on init and on identify
        preloadFeatureFlags: true,
      }),
    };
  }

  if (__DEV__) console.log('[Analytics] PostHog SDK initialized'); // eslint-disable-line no-console
}

/**
 * Returns the platform-specific PostHog client instance (or null if not initialized).
 */
export function getPostHogClient(): AnalyticsClient['client'] | null {
  return _client?.client ?? null;
}

/**
 * Identify the current user (call after login).
 */
export function identify(userId: string, traits?: EventProperties): void {
  if (!_client) {
    if (__DEV__) console.log('[Analytics] identify', userId, traits); // eslint-disable-line no-console
    return;
  }
  _client.client.identify(userId, traits);
}

/**
 * Reset analytics state (call after logout).
 */
export function resetAnalytics(): void {
  if (!_client) return;
  _client.client.reset();
}

/**
 * Track a named event with optional properties.
 */
export function track(event: string, properties?: EventProperties): void {
  if (!_client) {
    if (__DEV__) console.log('[Analytics] track', event, properties); // eslint-disable-line no-console
    return;
  }
  _client.client.capture(event, properties ?? undefined);
}

/**
 * Get a feature flag value for the current user.
 * Returns the flag value (boolean | string) or undefined if not loaded.
 */
export function getFeatureFlag(flag: string): boolean | string | undefined {
  if (!_client) return undefined;
  return _client.client.getFeatureFlag(flag);
}

/**
 * Check if a boolean feature flag is enabled.
 * Returns false when the flag is not loaded or client is not initialized.
 */
export function isFeatureEnabled(flag: string): boolean {
  if (!_client) return false;
  return _client.client.getFeatureFlag(flag) === true;
}

/**
 * Reload feature flags from PostHog.
 * Useful after identify() or when flags may have changed.
 */
export async function reloadFeatureFlags(): Promise<void> {
  if (!_client) return;
  if (_client.platform === 'native') {
    await _client.client.reloadFeatureFlagsAsync();
    return;
  }
  _client.client.reloadFeatureFlags();
}

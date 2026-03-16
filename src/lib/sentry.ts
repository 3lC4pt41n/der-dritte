// ============================================================
// DER DRITTE – Sentry Error Tracking Configuration
// ============================================================
// DSN is read from EXPO_PUBLIC_SENTRY_DSN environment variable.
// Fallback to hardcoded DSN for production builds.
// In development (no DSN set), Sentry is a no-op.
// ============================================================

import * as Sentry from '@sentry/react-native';
import type { ErrorEvent, ReactNativeOptions } from '@sentry/react-native';

const FALLBACK_DSN = 'https://82cc03fe6f050a6a80d7cf7babbe8f72@o4510994144493568.ingest.de.sentry.io/4511039659376720';
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || FALLBACK_DSN;
const ENABLE_IN_DEV = process.env.EXPO_PUBLIC_SENTRY_ENABLE_IN_DEV === 'true';

let isInitialized = false;

function redactSensitiveBreadcrumbHeaders(event: ErrorEvent): ErrorEvent {
  if (!event.breadcrumbs) {
    return event;
  }

  event.breadcrumbs = event.breadcrumbs.map((breadcrumb) => {
    if (!breadcrumb.data) {
      return breadcrumb;
    }

    const data = { ...breadcrumb.data };

    // Redact sensitive headers
    if ('headers' in data && data.headers && typeof data.headers === 'object') {
      const headers = { ...data.headers } as Record<string, unknown>;
      if ('authorization' in headers) headers.authorization = '[REDACTED]';
      if ('apikey' in headers) headers.apikey = '[REDACTED]';
      data.headers = headers;
    }

    return { ...breadcrumb, data };
  });

  return event;
}

export function initSentry(): void {
  if (isInitialized) {
    return;
  }

  if (!DSN) {
    console.warn('[Sentry] No DSN configured, error tracking disabled');
    return;
  }

  const baseConfig: ReactNativeOptions = {
    dsn: DSN,
    // Set to 1.0 for beta to capture all errors; reduce in production
    tracesSampleRate: __DEV__ ? 0 : 1.0,
    // Disabled in development by default (opt-in with EXPO_PUBLIC_SENTRY_ENABLE_IN_DEV=true)
    enabled: !__DEV__ || ENABLE_IN_DEV,
    // Send default PII (user email from Supabase auth)
    sendDefaultPii: true,
    // Environment tag
    environment: __DEV__ ? 'development' : 'production',
    // Attach stack traces to all messages
    attachStacktrace: true,
    // Session Replay — capture 10% of sessions, 100% on error
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    // Before sending, strip any LLM API keys that might leak into breadcrumbs
    beforeSend(event: ErrorEvent): ErrorEvent {
      return redactSensitiveBreadcrumbHeaders(event);
    },
  };

  try {
    Sentry.init({
      ...baseConfig,
      // Integrations: Mobile Replay (feedback via Sentry.captureFeedback() API)
      integrations: [Sentry.mobileReplayIntegration()],
    });
    isInitialized = true;
  } catch (integrationError) {
    console.warn('[Sentry] Init with replay integration failed, retrying without replay', integrationError);
    try {
      Sentry.init(baseConfig);
      isInitialized = true;
    } catch (fatalInitError) {
      console.error('[Sentry] Initialization failed:', fatalInitError);
    }
  }
}

/**
 * Set the Sentry user context after login.
 * Call this after successful authentication.
 */
export function setSentryUser(userId: string, email?: string): void {
  Sentry.setUser({ id: userId, email });
}

/**
 * Clear the Sentry user context after logout.
 */
export function clearSentryUser(): void {
  Sentry.setUser(null);
}

export { Sentry };

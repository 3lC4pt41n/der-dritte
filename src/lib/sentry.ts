// ============================================================
// DER DRITTE – Sentry Error Tracking Configuration
// ============================================================
// DSN is read from EXPO_PUBLIC_SENTRY_DSN environment variable.
// Fallback to hardcoded DSN for production builds.
// In development (no DSN set), Sentry is a no-op.
// ============================================================

import * as Sentry from '@sentry/react-native';

const FALLBACK_DSN = 'https://82cc03fe6f050a6a80d7cf7babbe8f72@o4510994144493568.ingest.de.sentry.io/4511039659376720';
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || FALLBACK_DSN;

export function initSentry(): void {
  if (!DSN) {
    console.log('[Sentry] No DSN configured – error tracking disabled'); // eslint-disable-line no-console
    return;
  }

  Sentry.init({
    dsn: DSN,
    // Set to 1.0 for beta to capture all errors; reduce in production
    tracesSampleRate: __DEV__ ? 0 : 1.0,
    // Don't send events in development
    enabled: !__DEV__,
    // Send default PII (user email from Supabase auth)
    sendDefaultPii: true,
    // Environment tag
    environment: __DEV__ ? 'development' : 'production',
    // Attach stack traces to all messages
    attachStacktrace: true,
    // Enable Sentry Logs
    enableLogs: true,
    // Session Replay — capture 10% of sessions, 100% on error
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    // Integrations: Mobile Replay + User Feedback widget
    integrations: [Sentry.mobileReplayIntegration(), Sentry.feedbackIntegration()],
    // Before sending, strip any LLM API keys that might leak into breadcrumbs
    beforeSend(event) {
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs.map((breadcrumb) => {
          if (breadcrumb.data) {
            const data = { ...breadcrumb.data };
            // Redact sensitive headers
            if (data.headers) {
              const headers = { ...data.headers };
              if (headers.authorization) headers.authorization = '[REDACTED]';
              if (headers.apikey) headers.apikey = '[REDACTED]';
              data.headers = headers;
            }
            return { ...breadcrumb, data };
          }
          return breadcrumb;
        });
      }
      return event;
    },
  });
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

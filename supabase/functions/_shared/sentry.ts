// ============================================================
// DER DRITTE – Lightweight Sentry error reporting for Edge Functions
// ============================================================
// Uses the Sentry HTTP envelope API (no SDK dependency needed in Deno).
// Set SENTRY_DSN as a Supabase Secret to enable.
// When no DSN is set, errors are only logged to console.
// ============================================================

const SENTRY_DSN = (Deno.env.get('SENTRY_DSN') ?? '').trim();

interface SentryDsnParts {
  publicKey: string;
  host: string;
  projectId: string;
}

interface SentryBreadcrumb {
  category?: string;
  level?: 'debug' | 'info' | 'warning' | 'error' | 'fatal';
  message?: string;
  data?: Record<string, unknown>;
}

function parseDsn(dsn: string): SentryDsnParts | null {
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const host = url.host;
    const projectId = url.pathname.replace('/', '');
    if (!publicKey || !host || !projectId) return null;
    return { publicKey, host, projectId };
  } catch {
    return null;
  }
}

const dsnParts = SENTRY_DSN ? parseDsn(SENTRY_DSN) : null;

/**
 * Report an error to Sentry from an Edge Function.
 * Non-blocking — fires and forgets. Never throws.
 */
export function captureException(
  error: unknown,
  context?: {
    functionName?: string;
    userId?: string;
    extra?: Record<string, unknown>;
    breadcrumbs?: SentryBreadcrumb[];
  },
): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  // Always log to console for Supabase log viewer
  console.error(`[Sentry] ${context?.functionName ?? 'edge-function'}:`, message, stack ?? '');

  if (!dsnParts) return;

  const eventId = crypto.randomUUID().replace(/-/g, '');
  const timestamp = Date.now() / 1000;

  const event = {
    event_id: eventId,
    timestamp,
    platform: 'node' as const,
    level: 'error' as const,
    server_name: 'supabase-edge-functions',
    environment: Deno.env.get('ENVIRONMENT') ?? 'production',
    tags: {
      function_name: context?.functionName ?? 'unknown',
      runtime: 'deno',
    },
    user: context?.userId ? { id: context.userId } : undefined,
    extra: context?.extra,
    breadcrumbs: context?.breadcrumbs
      ? {
          values: context.breadcrumbs.map((breadcrumb) => ({
            timestamp,
            ...breadcrumb,
          })),
        }
      : undefined,
    exception: {
      values: [
        {
          type: error instanceof Error ? error.constructor.name : 'Error',
          value: message,
          stacktrace: stack
            ? {
                frames: stack
                  .split('\n')
                  .filter((line) => line.includes('at '))
                  .map((line) => ({ value: line.trim() }))
                  .reverse()
                  .slice(0, 20),
              }
            : undefined,
        },
      ],
    },
  };

  const envelope = [
    JSON.stringify({
      event_id: eventId,
      dsn: SENTRY_DSN,
      sent_at: new Date().toISOString(),
    }),
    JSON.stringify({ type: 'event' }),
    JSON.stringify(event),
  ].join('\n');

  const envelopeUrl = `https://${dsnParts.host}/api/${dsnParts.projectId}/envelope/`;

  // Fire and forget — don't await, don't let failures bubble
  fetch(envelopeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-sentry-envelope',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=der-dritte-edge/1.0, sentry_key=${dsnParts.publicKey}`,
    },
    body: envelope,
  }).catch((fetchErr) => {
    console.error('[Sentry] Failed to send event:', fetchErr);
  });
}

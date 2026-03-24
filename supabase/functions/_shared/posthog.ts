// ============================================================
// DER DRITTE – Server-side PostHog Event Tracking
// ============================================================
// Lightweight fire-and-forget event capture for Edge Functions.
// Uses the PostHog HTTP API directly — no SDK needed server-side.
// ============================================================

const POSTHOG_API_KEY = Deno.env.get('POSTHOG_API_KEY') ?? '';
const POSTHOG_HOST = Deno.env.get('POSTHOG_HOST') ?? 'https://eu.i.posthog.com';

interface PostHogEvent {
  distinctId: string;
  event: string;
  properties?: Record<string, unknown>;
}

/**
 * Capture a PostHog event server-side (fire-and-forget).
 * No-op when POSTHOG_API_KEY is not set.
 */
export function captureEvent({ distinctId, event, properties }: PostHogEvent): void {
  if (!POSTHOG_API_KEY) return;

  fetch(`${POSTHOG_HOST}/capture/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: POSTHOG_API_KEY,
      distinct_id: distinctId,
      event,
      properties: {
        ...properties,
        $lib: 'der-dritte-edge',
      },
    }),
  }).catch((err) => {
    console.warn(`[PostHog] Server capture failed for ${event}:`, err);
  });
}

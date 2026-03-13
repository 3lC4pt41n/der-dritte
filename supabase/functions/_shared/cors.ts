// ============================================================
// DER DRITTE – Shared CORS utility for Edge Functions
// ============================================================
// Reads CORS_ALLOWED_ORIGINS from Supabase Secrets (comma-separated).
// When the secret is empty or unset, all origins are allowed (dev mode).
// In production, set it to restrict access, e.g.:
//   supabase secrets set CORS_ALLOWED_ORIGINS="https://yourdomain.com,exp://192.168.x.x:8081"
// ============================================================

const CORS_ALLOWED_ORIGINS: string[] = (Deno.env.get('CORS_ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

/**
 * Check whether the request's Origin header is in the allow-list.
 * Returns true when no allow-list is configured (open / dev mode)
 * or when the request has no Origin header (non-browser / native client).
 */
export function isOriginAllowed(req: Request): boolean {
  if (CORS_ALLOWED_ORIGINS.length === 0) {
    return true;
  }
  const origin = req.headers.get('origin');
  if (!origin) {
    return true; // Native clients (React Native) don't send Origin
  }
  return CORS_ALLOWED_ORIGINS.includes(origin);
}

/**
 * Resolve the value for `Access-Control-Allow-Origin`.
 * - No allow-list → `*`
 * - Origin matches → echo it back (proper CORS)
 * - No match → `null` (browser will block)
 */
function resolveCorsOrigin(req: Request): string {
  if (CORS_ALLOWED_ORIGINS.length === 0) {
    return '*';
  }
  const origin = req.headers.get('origin');
  if (!origin) {
    return CORS_ALLOWED_ORIGINS[0];
  }
  if (CORS_ALLOWED_ORIGINS.includes(origin)) {
    return origin;
  }
  return 'null';
}

/** Build CORS response headers for the given request. */
export function corsHeaders(req: Request): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': resolveCorsOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

/** Convenience: return a CORS preflight response. */
export function corsPreflightResponse(req: Request): Response {
  return new Response('ok', { headers: corsHeaders(req) });
}

/** Convenience: return a JSON response with CORS headers. */
export function jsonResponse(req: Request, payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

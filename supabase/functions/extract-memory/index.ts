// ============================================================
// DER DRITTE – Supabase Edge Function: /extract-memory
// ============================================================
// R6: Memory Extraction Entry Point
// Triggered by database trigger when a room transitions to
// 'closed' or 'terminated_safety'. Extracts and persists
// session memory from essence cards.
//
// Called by: trigger_memory_extraction() in postgres
// Pattern: Async HTTP POST from pg_net with Bearer token auth
// Fail-open: Errors are logged but never block the room close
//
// Required Supabase Secrets:
//   SUPABASE_URL            – Supabase project URL
//   SUPABASE_SERVICE_ROLE_KEY – Service role key for admin access
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { captureException } from '../_shared/sentry.ts';
import { extractAndPersistMemory } from '../mediate/memory-writer.ts';
import type { EdgeSupabaseClient, SupportedLanguage } from '../mediate/types.ts';

// ---- Types ----

interface ExtractMemoryPayload {
  room_id: string;
  status?: 'closed' | 'terminated_safety';
  language?: string;
}

interface _ExtractMemoryResponse {
  success: boolean;
  room_id?: string;
  error?: string;
}

// ---- Helper: Validate Bearer Token ----

function validateBearerToken(req: Request): boolean {
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return false;
  }

  const token = authHeader.slice(7).trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  // The trigger sends the service role key as the Bearer token
  // This is safe because the trigger is internal (pg_net) and the
  // secret is configured via Supabase settings
  return token === serviceKey && serviceKey.length > 0;
}

// ---- Main Handler ----

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req) });
  }

  // Only accept POST
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed', success: false }, 405);
  }

  let roomId: string | null = null;

  try {
    // Validate Bearer token (from trigger)
    if (!validateBearerToken(req)) {
      console.warn('[extract-memory] Unauthorized: invalid or missing Bearer token');
      return jsonResponse(req, { error: 'Unauthorized', success: false }, 401);
    }

    // Parse request body
    let payload: ExtractMemoryPayload | null = null;
    try {
      payload = (await req.json()) as ExtractMemoryPayload;
    } catch {
      console.error('[extract-memory] Failed to parse JSON body');
      return jsonResponse(req, { error: 'Invalid JSON', success: false }, 400);
    }

    if (!payload) {
      console.error('[extract-memory] Empty payload');
      return jsonResponse(req, { error: 'Empty payload', success: false }, 400);
    }

    // Validate room_id
    roomId = payload.room_id?.trim();
    if (!roomId) {
      console.error('[extract-memory] Missing or empty room_id');
      return jsonResponse(req, { error: 'Missing room_id', success: false }, 400);
    }

    // Resolve language: accept all SupportedLanguage values, default non-DE to 'en'
    // (memory extraction prompts are only DE/EN, so non-DE languages use EN)
    const SUPPORTED_LANGUAGES: readonly string[] = [
      'de',
      'en',
      'es',
      'fr',
      'it',
      'ru',
      'pt',
      'tr',
      'ar',
      'he',
      'hi',
      'bn',
      'ja',
      'ko',
      'zh',
      'id',
      'fa',
      'ur',
      'nl',
      'da',
      'pl',
      'uk',
    ];
    const rawLang = (payload.language ?? '').trim();
    const language: SupportedLanguage = SUPPORTED_LANGUAGES.includes(rawLang) ? (rawLang as SupportedLanguage) : 'en';

    // Create admin client
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('[extract-memory] Missing Supabase configuration');
      return jsonResponse(req, { error: 'Server misconfigured', success: false }, 500);
    }

    const adminClient: EdgeSupabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    // Call memory extraction
    // eslint-disable-next-line no-console
    console.log(`[extract-memory] Processing room: ${roomId}`);
    await extractAndPersistMemory(adminClient, roomId, language);

    // eslint-disable-next-line no-console
    console.log(`[extract-memory] Success for room: ${roomId}`);
    return jsonResponse(req, { success: true, room_id: roomId }, 200);
  } catch (err) {
    // Fail-open: errors are logged but return 200 so the trigger doesn't retry
    console.error('[extract-memory] Unhandled error:', err);

    if (roomId) {
      captureException(err, {
        functionName: 'extract-memory',
        extra: {
          roomId,
          supabaseUrlConfigured: Boolean(Deno.env.get('SUPABASE_URL')),
        },
      });
    }

    // Return 200 (fail-open) to prevent infinite retry loops from the trigger
    return jsonResponse(
      req,
      {
        success: false,
        room_id: roomId,
        error: err instanceof Error ? err.message : 'Internal server error',
      },
      200,
    );
  }
});

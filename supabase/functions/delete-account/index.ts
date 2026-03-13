// ============================================================
// DER DRITTE – Edge Function: /delete-account
// Deletes the authenticated user's account and all associated data.
// Requires a valid JWT (verify_jwt = true in config).
// Uses service_role to call auth.admin.deleteUser().
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import { corsPreflightResponse, jsonResponse, isOriginAllowed } from '../_shared/cors.ts';
import { captureException } from '../_shared/sentry.ts';

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return corsPreflightResponse(req);
  }

  // Block disallowed origins
  if (!isOriginAllowed(req)) {
    return jsonResponse(req, { error: 'Origin not allowed' }, 403);
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  try {
    // 1. Verify the user's JWT and get their ID
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse(req, { error: 'Missing authorization header' }, 401);
    }

    // Client with user's JWT — to verify identity
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return jsonResponse(req, { error: 'Invalid or expired token' }, 401);
    }

    // 2. Optional: require confirmation phrase from body
    let body: { confirm?: string } = {};
    try {
      body = await req.json();
    } catch {
      // Empty body is fine, we just won't check confirm phrase
    }

    if (body.confirm !== 'DELETE') {
      return jsonResponse(req, { error: 'Confirmation required. Send { "confirm": "DELETE" }' }, 400);
    }

    // 3. Delete user via admin API (service_role)
    // The CASCADE constraints in the DB will clean up:
    //   auth.users → profiles (cascade)
    //   profiles → room_participants (cascade), user_tokens (cascade), token_transactions (cascade)
    //   profiles → messages.sender_user_id (set null), rooms.created_by (set null), essences.user_id (set null)
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);

    if (deleteError) {
      captureException(deleteError, { functionName: 'delete-account', userId: user.id });
      return jsonResponse(req, { error: 'Account deletion failed. Please try again or contact support.' }, 500);
    }

    // eslint-disable-next-line no-console
    console.log('Account deleted successfully:', user.id);

    return jsonResponse(req, { success: true });
  } catch (err) {
    captureException(err, { functionName: 'delete-account' });
    return jsonResponse(req, { error: 'Internal server error' }, 500);
  }
});

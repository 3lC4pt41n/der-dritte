// ============================================================
// DER DRITTE – Mediation Engine (deprecated)
//
// Security note:
// Client-side mediation has been removed to avoid prompt/key drift and
// to keep all mediation logic on the Supabase Edge Function.
// ============================================================

import type { MediationContext, MediationResponse } from '../../types';

export async function mediate(_context: MediationContext, _userMessage: string, _userId: string): Promise<MediationResponse> {
  throw new Error('Client-side mediation is deprecated. Use the Supabase Edge Function /mediate endpoint.');
}

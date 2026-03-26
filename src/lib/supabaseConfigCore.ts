const INVALID_SUPABASE_URL = 'https://invalid.derdritte.local';
const INVALID_SUPABASE_ANON_KEY = 'missing-supabase-anon-key';

export interface SupabaseRuntimeConfig {
  authConfigured: boolean;
  functionsBaseUrl: string;
  missingKeys: string[];
  supabaseAnonKey: string;
  supabaseUrl: string;
}

export function resolveSupabaseRuntimeConfig(input: {
  apiUrl?: string;
  supabaseAnonKey?: string;
  supabaseUrl?: string;
}): SupabaseRuntimeConfig {
  const missingKeys: string[] = [];

  if (!input.supabaseUrl) {
    missingKeys.push('EXPO_PUBLIC_SUPABASE_URL');
  }

  if (!input.supabaseAnonKey) {
    missingKeys.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  }

  const authConfigured = missingKeys.length === 0;
  const supabaseUrl = authConfigured ? input.supabaseUrl!.trim() : INVALID_SUPABASE_URL;
  const supabaseAnonKey = authConfigured ? input.supabaseAnonKey!.trim() : INVALID_SUPABASE_ANON_KEY;

  return {
    authConfigured,
    functionsBaseUrl: input.apiUrl?.trim() || `${supabaseUrl}/functions/v1`,
    missingKeys,
    supabaseAnonKey,
    supabaseUrl,
  };
}

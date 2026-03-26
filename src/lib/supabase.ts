// ============================================================
// DER DRITTE – Supabase Client
// ============================================================

import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { getLocales } from 'expo-localization';

// Fallbacks keep production builds alive even when EAS env wiring is missing.
// Supabase anon key is public client config by design.
const FALLBACK_SUPABASE_URL = 'https://fznpfqxkxblozuqozkkm.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ6bnBmcXhreGJsb3p1cW96a2ttIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIzOTI5MDQsImV4cCI6MjA4Nzk2ODkwNH0.YoEWzMk5Hy3vqXt0NqPB83cn29kp__6b6NkEKVrwNlo';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || FALLBACK_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || FALLBACK_SUPABASE_ANON_KEY;
export const functionsBaseUrl = process.env.EXPO_PUBLIC_API_URL || `${supabaseUrl}/functions/v1`;

if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
  console.warn('[Config] Missing EXPO_PUBLIC_SUPABASE_* env values; using fallback Supabase config');
}
if (!process.env.EXPO_PUBLIC_API_URL) {
  console.warn('[Config] Missing EXPO_PUBLIC_API_URL; using Supabase functions fallback URL');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

function isSessionAccessTokenFresh(session: { access_token?: string; expires_at?: number | null } | null): boolean {
  if (!session?.access_token) {
    return false;
  }

  if (!session.expires_at) {
    return true;
  }

  const nowInSeconds = Math.floor(Date.now() / 1000);
  return session.expires_at - nowInSeconds > 60;
}

export async function getRequiredAccessToken(): Promise<string> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`Session lookup failed: ${sessionError.message}`);
  }

  const currentAccessToken = session?.access_token;
  if (isSessionAccessTokenFresh(session) && currentAccessToken) {
    return currentAccessToken;
  }

  const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) {
    throw new Error(`Session refresh failed: ${refreshError.message}`);
  }

  const refreshedAccessToken = refreshed.session?.access_token;
  if (!isSessionAccessTokenFresh(refreshed.session) || !refreshedAccessToken) {
    throw new Error('Not authenticated');
  }

  return refreshedAccessToken;
}

export async function getAuthenticatedFunctionHeaders(): Promise<Record<string, string>> {
  const accessToken = await getRequiredAccessToken();

  return {
    'Content-Type': 'application/json',
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${accessToken}`,
  };
}

const SUPPORTED_LANGUAGE_CODES = [
  'de',
  'en',
  'el',
  'sq',
  'ro',
  'bg',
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
] as const;
type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGE_CODES)[number];

function isSupportedLanguageCode(language: string | undefined): language is SupportedLanguageCode {
  return Boolean(language && SUPPORTED_LANGUAGE_CODES.includes(language as SupportedLanguageCode));
}

export function resolveSupportedLanguage(preferredLanguage?: string): SupportedLanguageCode {
  const candidate = preferredLanguage?.toLowerCase().split('-')[0];
  const normalizedCandidate = candidate === 'iw' ? 'he' : candidate === 'in' ? 'id' : candidate;
  if (isSupportedLanguageCode(normalizedCandidate)) {
    return normalizedCandidate;
  }

  const localeLanguage = getLocales()[0]?.languageCode?.toLowerCase();
  const normalizedLocaleLanguage = localeLanguage === 'iw' ? 'he' : localeLanguage === 'in' ? 'id' : localeLanguage;
  if (isSupportedLanguageCode(normalizedLocaleLanguage)) {
    return normalizedLocaleLanguage;
  }

  return 'de';
}

export async function syncProfileLanguage(preferredLanguage?: string): Promise<void> {
  const language = resolveSupportedLanguage(preferredLanguage);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return;
  }

  const { data: profile } = await supabase.from('profiles').select('language').eq('id', user.id).maybeSingle();

  if (profile?.language === language) {
    return;
  }

  const { error } = await supabase.from('profiles').update({ language }).eq('id', user.id);
  if (error) {
    console.warn('Profile language could not be synced:', error.message);
  }
}

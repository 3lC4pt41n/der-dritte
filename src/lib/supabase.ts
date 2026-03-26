// ============================================================
// DER DRITTE – Supabase Client
// ============================================================

import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type User } from '@supabase/supabase-js';
import { getLocales } from 'expo-localization';
import { resolveSupabaseRuntimeConfig } from './supabaseConfigCore';

export const supabaseRuntimeConfig = resolveSupabaseRuntimeConfig({
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
});
export const functionsBaseUrl = supabaseRuntimeConfig.functionsBaseUrl;
const supabaseUrl = supabaseRuntimeConfig.supabaseUrl;
const supabaseAnonKey = supabaseRuntimeConfig.supabaseAnonKey;

if (!supabaseRuntimeConfig.authConfigured) {
  console.error(
    `[Config] Missing required auth env values: ${supabaseRuntimeConfig.missingKeys.join(', ')}. Auth is blocked until configuration is fixed.`,
  );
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

function resolveDisplayNameFromUser(user: Pick<User, 'user_metadata'>): string | undefined {
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const candidates = [metadata?.display_name, metadata?.full_name, metadata?.name];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }

  return undefined;
}

export async function syncProfileFromAuthMetadata(user: User): Promise<void> {
  const displayName = resolveDisplayNameFromUser(user);
  if (!displayName) {
    return;
  }

  const { data: profile, error: profileError } = await supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
  if (profileError) {
    console.warn('Profile metadata could not be loaded:', profileError.message);
    return;
  }

  if (profile?.display_name && profile.display_name !== 'Anonym') {
    return;
  }

  const { error } = await supabase.from('profiles').upsert({ id: user.id, display_name: displayName }, { onConflict: 'id' });
  if (error) {
    console.warn('Profile display name could not be synced:', error.message);
  }
}

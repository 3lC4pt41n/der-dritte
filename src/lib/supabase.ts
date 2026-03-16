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

if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
  console.warn('[Config] Missing EXPO_PUBLIC_SUPABASE_* env values; using fallback Supabase config');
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

const SUPPORTED_LANGUAGE_CODES = ['de', 'en', 'es', 'fr', 'it', 'ru'] as const;
type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGE_CODES)[number];

function isSupportedLanguageCode(language: string | undefined): language is SupportedLanguageCode {
  return Boolean(language && SUPPORTED_LANGUAGE_CODES.includes(language as SupportedLanguageCode));
}

export function resolveSupportedLanguage(preferredLanguage?: string): SupportedLanguageCode {
  const candidate = preferredLanguage?.toLowerCase().split('-')[0];
  if (isSupportedLanguageCode(candidate)) {
    return candidate;
  }

  const localeLanguage = getLocales()[0]?.languageCode?.toLowerCase();
  if (isSupportedLanguageCode(localeLanguage)) {
    return localeLanguage;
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

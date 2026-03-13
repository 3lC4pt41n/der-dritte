// ============================================================
// DER DRITTE – Supabase Client
// ============================================================

import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { getLocales } from 'expo-localization';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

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

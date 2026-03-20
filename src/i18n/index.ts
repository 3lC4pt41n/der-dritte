import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import de from './locales/de.json';
import en from './locales/en.json';
import it from './locales/it.json';
import fr from './locales/fr.json';
import ru from './locales/ru.json';
import es from './locales/es.json';
import pt from './locales/pt.json';
import tr from './locales/tr.json';

export const SUPPORTED_LANGUAGES = {
  de: { label: 'Deutsch', flag: '🇩🇪' },
  en: { label: 'English', flag: '🇬🇧' },
  it: { label: 'Italiano', flag: '🇮🇹' },
  fr: { label: 'Français', flag: '🇫🇷' },
  ru: { label: 'Русский', flag: '🇷🇺' },
  es: { label: 'Español', flag: '🇪🇸' },
  pt: { label: 'Português', flag: '🇵🇹' },
  tr: { label: 'Türkçe', flag: '🇹🇷' },
} as const;

export type SupportedLanguage = keyof typeof SUPPORTED_LANGUAGES;

const LANGUAGE_STORAGE_KEY = '@der_dritte_language';

export async function getStoredLanguage(): Promise<SupportedLanguage | null> {
  try {
    const lang = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (lang && lang in SUPPORTED_LANGUAGES) {
      return lang as SupportedLanguage;
    }
    return null;
  } catch {
    return null;
  }
}

export async function storeLanguage(lang: SupportedLanguage): Promise<void> {
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch (error) {
    console.warn('Language preference could not be stored:', error);
  }
}

export function normalizeLanguage(language?: string | null): SupportedLanguage {
  const candidate = language?.toLowerCase().split('-')[0];
  if (candidate && candidate in SUPPORTED_LANGUAGES) {
    return candidate as SupportedLanguage;
  }

  return 'de';
}

function getDeviceLanguage(): SupportedLanguage {
  try {
    const locales = getLocales();
    if (locales.length > 0) {
      return normalizeLanguage(locales[0].languageCode ?? locales[0].languageTag ?? null);
    }
  } catch {
    // Fallback
  }
  return 'de';
}

const resources = {
  de: { translation: de },
  en: { translation: en },
  it: { translation: it },
  fr: { translation: fr },
  ru: { translation: ru },
  es: { translation: es },
  pt: { translation: pt },
  tr: { translation: tr },
};

i18n.use(initReactI18next).init({
  resources,
  lng: getDeviceLanguage(),
  fallbackLng: 'de',
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

// Locale-Mapping fuer Datum/Zeit-Formatierung
export const DATE_LOCALES: Record<SupportedLanguage, string> = {
  de: 'de-DE',
  en: 'en-US',
  it: 'it-IT',
  fr: 'fr-FR',
  ru: 'ru-RU',
  es: 'es-ES',
  pt: 'pt-PT',
  tr: 'tr-TR',
};

export function getCurrentLanguage(): SupportedLanguage {
  return normalizeLanguage(i18n.resolvedLanguage ?? i18n.language);
}

export function getDateLocale(): string {
  return DATE_LOCALES[getCurrentLanguage()] || 'de-DE';
}

export default i18n;

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import de from './locales/de.json';
import en from './locales/en.json';
import el from './locales/el.json';
import sq from './locales/sq.json';
import ro from './locales/ro.json';
import bg from './locales/bg.json';
import nl from './locales/nl.json';
import da from './locales/da.json';
import pl from './locales/pl.json';
import uk from './locales/uk.json';
import it from './locales/it.json';
import fr from './locales/fr.json';
import ru from './locales/ru.json';
import es from './locales/es.json';
import pt from './locales/pt.json';
import tr from './locales/tr.json';
import ar from './locales/ar.json';
import he from './locales/he.json';
import hi from './locales/hi.json';
import bn from './locales/bn.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import zh from './locales/zh.json';
import id from './locales/id.json';
import fa from './locales/fa.json';
import ur from './locales/ur.json';

export const SUPPORTED_LANGUAGES = {
  de: { label: 'Deutsch', flag: '🇩🇪' },
  en: { label: 'English', flag: '🇬🇧' },
  el: { label: 'Ελληνικά', flag: '🇬🇷' },
  sq: { label: 'Shqip', flag: '🇦🇱' },
  ro: { label: 'Română', flag: '🇷🇴' },
  bg: { label: 'Български', flag: '🇧🇬' },
  nl: { label: 'Nederlands', flag: '🇳🇱' },
  da: { label: 'Dansk', flag: '🇩🇰' },
  pl: { label: 'Polski', flag: '🇵🇱' },
  uk: { label: 'Українська', flag: '🇺🇦' },
  it: { label: 'Italiano', flag: '🇮🇹' },
  fr: { label: 'Français', flag: '🇫🇷' },
  ru: { label: 'Русский', flag: '🇷🇺' },
  es: { label: 'Español', flag: '🇪🇸' },
  pt: { label: 'Português', flag: '🇵🇹' },
  tr: { label: 'Türkçe', flag: '🇹🇷' },
  ar: { label: 'العربية', flag: '🇸🇦' },
  he: { label: 'עברית', flag: '🇮🇱' },
  hi: { label: 'हिंदी', flag: '🇮🇳' },
  bn: { label: 'বাংলা', flag: '🇧🇩' },
  ja: { label: '日本語', flag: '🇯🇵' },
  ko: { label: '한국어', flag: '🇰🇷' },
  zh: { label: '中文', flag: '🇨🇳' },
  id: { label: 'Bahasa Indonesia', flag: '🇮🇩' },
  fa: { label: 'فارسی', flag: '🇮🇷' },
  ur: { label: 'اردو', flag: '🇵🇰' },
} as const;

export type SupportedLanguage = keyof typeof SUPPORTED_LANGUAGES;

const LANGUAGE_STORAGE_KEY = '@der_dritte_language';
export const RTL_LANGUAGES = ['ar', 'he', 'fa', 'ur'] as const;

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
  if (candidate === 'iw') {
    return 'he';
  }
  if (candidate === 'in') {
    return 'id';
  }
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
  el: { translation: el },
  sq: { translation: sq },
  ro: { translation: ro },
  bg: { translation: bg },
  nl: { translation: nl },
  da: { translation: da },
  pl: { translation: pl },
  uk: { translation: uk },
  it: { translation: it },
  fr: { translation: fr },
  ru: { translation: ru },
  es: { translation: es },
  pt: { translation: pt },
  tr: { translation: tr },
  ar: { translation: ar },
  he: { translation: he },
  hi: { translation: hi },
  bn: { translation: bn },
  ja: { translation: ja },
  ko: { translation: ko },
  zh: { translation: zh },
  id: { translation: id },
  fa: { translation: fa },
  ur: { translation: ur },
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
  el: 'el-GR',
  sq: 'sq-AL',
  ro: 'ro-RO',
  bg: 'bg-BG',
  nl: 'nl-NL',
  da: 'da-DK',
  pl: 'pl-PL',
  uk: 'uk-UA',
  it: 'it-IT',
  fr: 'fr-FR',
  ru: 'ru-RU',
  es: 'es-ES',
  pt: 'pt-PT',
  tr: 'tr-TR',
  ar: 'ar-SA',
  he: 'he-IL',
  hi: 'hi-IN',
  bn: 'bn-BD',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  id: 'id-ID',
  fa: 'fa-IR',
  ur: 'ur-PK',
};

export function isRTLLanguage(language?: string | null): boolean {
  return RTL_LANGUAGES.includes(normalizeLanguage(language) as (typeof RTL_LANGUAGES)[number]);
}

export function getLayoutDirection(language?: string | null): 'rtl' | 'ltr' {
  return isRTLLanguage(language) ? 'rtl' : 'ltr';
}

export function getCurrentLanguage(): SupportedLanguage {
  return normalizeLanguage(i18n.resolvedLanguage ?? i18n.language);
}

export function getDateLocale(): string {
  return DATE_LOCALES[getCurrentLanguage()] || 'de-DE';
}

export default i18n;

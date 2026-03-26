#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Phase 3.2: Add missing CLDR plural forms for all 22 locales.
 * 4 keys × 22 languages with language-specific plural rules.
 */

const fs = require('node:fs');
const path = require('node:path');

const localesDir = path.join(__dirname, '..', 'src', 'i18n', 'locales');

// CLDR plural categories per language
const PLURAL_RULES = {
  ar: ['zero', 'one', 'two', 'few', 'many', 'other'],
  bn: ['one', 'other'],
  da: ['one', 'other'],
  de: ['one', 'other'],
  en: ['one', 'other'],
  es: ['one', 'other'],
  fa: ['one', 'other'],
  fr: ['one', 'other'],
  he: ['one', 'other'], // simplified; he also has 'two' but i18next uses one/other
  hi: ['one', 'other'],
  id: ['other'], // Indonesian has no plural distinction
  it: ['one', 'other'],
  ja: ['other'], // Japanese has no plural distinction
  ko: ['other'], // Korean has no plural distinction
  nl: ['one', 'other'],
  pl: ['one', 'few', 'many', 'other'],
  pt: ['one', 'other'],
  ru: ['one', 'few', 'many', 'other'],
  tr: ['one', 'other'],
  uk: ['one', 'few', 'many', 'other'],
  ur: ['one', 'other'],
  zh: ['other'], // Chinese has no plural distinction
};

// Translations for each key × suffix × language
// Format: { keyPath: { suffix: { lang: value } } }
const PLURAL_FORMS = {
  'paywall.tokensRemaining': {
    zero: { ar: 'لا رسائل متبقية' },
    one: {
      ar: 'رسالة واحدة متبقية',
      bn: '{{count}}টি বার্তা বাকি',
      da: '{{count}} besked tilbage',
      de: '{{count}} Nachricht übrig',
      en: '{{count}} message remaining',
      es: '{{count}} mensaje restante',
      fa: '{{count}} پیام باقیمانده',
      fr: '{{count}} message restant',
      he: 'הודעה {{count}} נותרה',
      hi: '{{count}} संदेश शेष',
      it: '{{count}} messaggio rimanente',
      nl: '{{count}} bericht over',
      pl: '{{count}} wiadomość pozostała',
      pt: '{{count}} mensagem restante',
      ru: '{{count}} сообщение осталось',
      tr: '{{count}} mesaj kaldı',
      uk: '{{count}} повідомлення залишилось',
      ur: '{{count}} پیغام باقی',
    },
    two: { ar: 'رسالتان متبقيتان' },
    few: {
      ar: '{{count}} رسائل متبقية',
      pl: '{{count}} wiadomości pozostałe',
      ru: '{{count}} сообщения осталось',
      uk: '{{count}} повідомлення залишилось',
    },
    many: {
      ar: '{{count}} رسالة متبقية',
      pl: '{{count}} wiadomości pozostałych',
      ru: '{{count}} сообщений осталось',
      uk: '{{count}} повідомлень залишилось',
    },
    other: {
      ar: '{{count}} رسالة متبقية',
      bn: '{{count}}টি বার্তা বাকি',
      da: '{{count}} beskeder tilbage',
      de: '{{count}} Nachrichten übrig',
      en: '{{count}} messages remaining',
      es: '{{count}} mensajes restantes',
      fa: '{{count}} پیام باقیمانده',
      fr: '{{count}} messages restants',
      he: '{{count}} הודעות נותרו',
      hi: '{{count}} संदेश शेष',
      id: '{{count}} pesan tersisa',
      it: '{{count}} messaggi rimanenti',
      ja: '{{count}}件のメッセージが残っています',
      ko: '{{count}}개 메시지 남음',
      nl: '{{count}} berichten over',
      pl: '{{count}} wiadomości pozostałych',
      pt: '{{count}} mensagens restantes',
      ru: '{{count}} сообщений осталось',
      tr: '{{count}} mesaj kaldı',
      uk: '{{count}} повідомлень залишилось',
      ur: '{{count}} پیغامات باقی',
      zh: '剩余{{count}}条消息',
    },
  },
  'paywall.messagesPerMonth': {
    zero: { ar: 'لا رسائل / شهريًا' },
    one: {
      ar: 'رسالة واحدة / شهريًا',
      bn: '{{count}}টি বার্তা / মাস',
      da: '{{count}} besked / måned',
      de: '{{count}} Nachricht / Monat',
      en: '{{count}} message / month',
      es: '{{count}} mensaje / mes',
      fa: '{{count}} پیام / ماه',
      fr: '{{count}} message / mois',
      he: 'הודעה {{count}} / חודש',
      hi: '{{count}} संदेश / माह',
      it: '{{count}} messaggio / mese',
      nl: '{{count}} bericht / maand',
      pl: '{{count}} wiadomość / miesiąc',
      pt: '{{count}} mensagem / mês',
      ru: '{{count}} сообщение / месяц',
      tr: '{{count}} mesaj / ay',
      uk: '{{count}} повідомлення / місяць',
      ur: '{{count}} پیغام / ماہ',
    },
    two: { ar: 'رسالتان / شهريًا' },
    few: {
      ar: '{{count}} رسائل / شهريًا',
      pl: '{{count}} wiadomości / miesiąc',
      ru: '{{count}} сообщения / месяц',
      uk: '{{count}} повідомлення / місяць',
    },
    many: {
      ar: '{{count}} رسالة / شهريًا',
      pl: '{{count}} wiadomości / miesiąc',
      ru: '{{count}} сообщений / месяц',
      uk: '{{count}} повідомлень / місяць',
    },
    other: {
      ar: '{{count}} رسالة / شهريًا',
      bn: '{{count}}টি বার্তা / মাস',
      da: '{{count}} beskeder / måned',
      de: '{{count}} Nachrichten / Monat',
      en: '{{count}} messages / month',
      es: '{{count}} mensajes / mes',
      fa: '{{count}} پیام / ماه',
      fr: '{{count}} messages / mois',
      he: '{{count}} הודעות / חודש',
      hi: '{{count}} संदेश / माह',
      id: '{{count}} pesan / bulan',
      it: '{{count}} messaggi / mese',
      ja: '{{count}}件 / 月',
      ko: '{{count}}개 / 월',
      nl: '{{count}} berichten / maand',
      pl: '{{count}} wiadomości / miesiąc',
      pt: '{{count}} mensagens / mês',
      ru: '{{count}} сообщений / месяц',
      tr: '{{count}} mesaj / ay',
      uk: '{{count}} повідомлень / місяць',
      ur: '{{count}} پیغامات / ماہ',
      zh: '{{count}}条 / 月',
    },
  },
  'async.minutesShort': {
    zero: { ar: '{{count}} د' },
    one: {
      ar: 'دقيقة واحدة',
      bn: '{{count}} মিনিট',
      da: '{{count}} min',
      de: '{{count}} Min',
      en: '{{count}} min',
      es: '{{count}} min',
      fa: '{{count}} دقیقه',
      fr: '{{count}} min',
      he: 'דקה {{count}}',
      hi: '{{count}} मिनट',
      it: '{{count}} min',
      nl: '{{count}} min',
      pl: '{{count}} min',
      pt: '{{count}} min',
      ru: '{{count}} мин',
      tr: '{{count}} dk',
      uk: '{{count}} хв',
      ur: '{{count}} منٹ',
    },
    two: { ar: 'دقيقتان' },
    few: { ar: '{{count}} دقائق', pl: '{{count}} min', ru: '{{count}} мин', uk: '{{count}} хв' },
    many: { ar: '{{count}} دقيقة', pl: '{{count}} min', ru: '{{count}} мин', uk: '{{count}} хв' },
    other: {
      ar: '{{count}} دقيقة',
      bn: '{{count}} মিনিট',
      da: '{{count}} min',
      de: '{{count}} Min',
      en: '{{count}} min',
      es: '{{count}} min',
      fa: '{{count}} دقیقه',
      fr: '{{count}} min',
      he: '{{count}} דקות',
      hi: '{{count}} मिनट',
      id: '{{count}} mnt',
      it: '{{count}} min',
      ja: '{{count}}分',
      ko: '{{count}}분',
      nl: '{{count}} min',
      pl: '{{count}} min',
      pt: '{{count}} min',
      ru: '{{count}} мин',
      tr: '{{count}} dk',
      uk: '{{count}} хв',
      ur: '{{count}} منٹ',
      zh: '{{count}}分钟',
    },
  },
  'async.hoursShort': {
    zero: { ar: '{{count}} س' },
    one: {
      ar: 'ساعة واحدة',
      bn: '{{count}} ঘণ্টা',
      da: '{{count}} t',
      de: '{{count}} Std',
      en: '{{count}}h',
      es: '{{count}}h',
      fa: '{{count}} ساعت',
      fr: '{{count}}h',
      he: 'שעה {{count}}',
      hi: '{{count}} घंटा',
      it: '{{count}}h',
      nl: '{{count}} u',
      pl: '{{count}} godz',
      pt: '{{count}}h',
      ru: '{{count}} ч',
      tr: '{{count}} sa',
      uk: '{{count}} год',
      ur: '{{count}} گھنٹہ',
    },
    two: { ar: 'ساعتان' },
    few: { ar: '{{count}} ساعات', pl: '{{count}} godz', ru: '{{count}} ч', uk: '{{count}} год' },
    many: { ar: '{{count}} ساعة', pl: '{{count}} godz', ru: '{{count}} ч', uk: '{{count}} год' },
    other: {
      ar: '{{count}} ساعة',
      bn: '{{count}} ঘণ্টা',
      da: '{{count}} t',
      de: '{{count}} Std',
      en: '{{count}}h',
      es: '{{count}}h',
      fa: '{{count}} ساعت',
      fr: '{{count}}h',
      he: '{{count}} שעות',
      hi: '{{count}} घंटे',
      id: '{{count}} jam',
      it: '{{count}}h',
      ja: '{{count}}時間',
      ko: '{{count}}시간',
      nl: '{{count}} u',
      pl: '{{count}} godz',
      pt: '{{count}}h',
      ru: '{{count}} ч',
      tr: '{{count}} sa',
      uk: '{{count}} год',
      ur: '{{count}} گھنٹے',
      zh: '{{count}}小时',
    },
  },
};

let totalAdded = 0;

const files = fs.readdirSync(localesDir).filter((f) => f.endsWith('.json'));

for (const file of files) {
  const lang = file.replace('.json', '');
  const rules = PLURAL_RULES[lang];
  if (!rules) continue;

  const filePath = path.join(localesDir, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let added = 0;

  for (const [keyPath, suffixes] of Object.entries(PLURAL_FORMS)) {
    const [ns, key] = keyPath.split('.');
    if (!data[ns]) continue;

    for (const suffix of rules) {
      const pluralKey = `${key}_${suffix}`;
      if (!data[ns][pluralKey] && suffixes[suffix]?.[lang]) {
        data[ns][pluralKey] = suffixes[suffix][lang];
        added++;
      }
    }
  }

  if (added > 0) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`${lang}: +${added} plural forms`);
    totalAdded += added;
  }
}

console.log(`\nTotal: +${totalAdded} plural forms added`);

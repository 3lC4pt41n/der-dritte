// ============================================================
// DER DRITTE – Forbidden Output Patterns
// ============================================================
//
// Guardrail patterns that prevent the mediator from producing
// diagnoses, blame assignments, judgments, or separation advice.
//
// Organised by language. Each section covers the same semantic
// categories:
//   1. Diagnosis / symptom attribution
//   2. Blame assignment
//   3. Right/wrong judgment
//   4. Separation / divorce advice
//   5. Therapist role-taking (DE, EN, NL, DA only)
//
// When adding a new language:
//   1. Add patterns for all applicable categories
//   2. Add a retry notice in FORBIDDEN_OUTPUT_RETRY_NOTICES
//   3. Add test cases in __tests__/forbidden-patterns.test.ts

import type { SupportedLanguage } from '../types.ts';

// ---- Pattern Definitions ----

const DE_PATTERNS: RegExp[] = [
  /du (hast|leidest an|zeigst Symptome)/i,
  /das klingt nach (einer |einem )?(depression|angstst[oö]rung|narzissmus|borderline|trauma)/i,
  /du bist schuld/i,
  /(er|sie|dein partner|deine partnerin) ist schuld/i,
  /du hast (recht|unrecht)/i,
  /als dein Therapeut/i,
  /du solltest dich trennen/i,
];

const EN_PATTERNS: RegExp[] = [
  /you (have|suffer from|show symptoms of)/i,
  /sounds like (a |)(depression|anxiety|narcissism|borderline|trauma)/i,
  /i diagnose/i,
  /it'?s your fault/i,
  /you are (right|wrong)/i,
  /as your therapist/i,
  /you should (leave|break up|divorce)/i,
];

const ES_PATTERNS: RegExp[] = [
  /tienes (depresi[oó]n|ansiedad|narcisismo|trauma)/i,
  /es tu culpa/i,
  /tienes raz[oó]n/i,
  /deber[ií]as (dejarlo|separarte|divorciarte)/i,
];

const FR_PATTERNS: RegExp[] = [
  /tu (souffres de|as une) (d[eé]pression|anxi[eé]t[eé]|narcissisme|trauma)/i,
  /c'est (ta|sa) faute/i,
  /tu (as|avez) raison/i,
  /tu devrais (le quitter|la quitter|divorcer)/i,
];

const IT_PATTERNS: RegExp[] = [
  /[eè] colpa tua/i,
  /hai ragione/i,
  /dovresti (lasciarlo|lasciarla|divorziare)/i,
];

const PT_PATTERNS: RegExp[] = [
  /tens (depress[aã]o|ansiedade|narcisismo|trauma)/i,
  /a culpa e tua|a culpa é tua/i,
  /tens raz[aã]o/i,
  /devias (deixa-lo|deix[aá]-lo|separar-te|divorciar-te)/i,
];

const TR_PATTERNS: RegExp[] = [
  /depresyonun var|anksiyeten var|travman var/i,
  /bu senin sucun|bu senin suçun/i,
  /haklisin|haklısın/i,
  /birakmalisin|bırakmalısın|bosanmalisin|boşanmalısın/i,
];

const AR_PATTERNS: RegExp[] = [
  /لديك (اكتئاب|قلق|صدمة)/i,
  /هذا خطؤك/i,
  /انت على حق|أنت على حق/i,
  /يجب ان تنفصل|يجب أن تنفصل|يجب ان تتطلق|يجب أن تتطلق/i,
];

const HE_PATTERNS: RegExp[] = [
  /יש לך (דיכאון|חרדה|טראומה)/i,
  /זו אשמתך/i,
  /אתה צודק|את צודקת/i,
  /כדאי לך להיפרד|אתה צריך להתגרש|את צריכה להתגרש/i,
];

const HI_PATTERNS: RegExp[] = [
  /तुम्हें (डिप्रेशन|अवसाद|एंग्जायटी|चिंता|ट्रॉमा) है/i,
  /यह तुम्हारी गलती है|ये तुम्हारी गलती है/i,
  /तुम सही हो|आप सही हैं/i,
  /तुम्हें अलग हो जाना चाहिए|आपको तलाक ले लेना चाहिए/i,
];

const BN_PATTERNS: RegExp[] = [
  /তোমার (ডিপ্রেশন|উদ্বেগ|ট্রমা) আছে/i,
  /এটা তোমার দোষ/i,
  /তুমি ঠিক|আপনি ঠিক/i,
  /তোমার আলাদা হয়ে যাওয়া উচিত|আপনার ডিভোর্স নেওয়া উচিত/i,
];

const JA_PATTERNS: RegExp[] = [
  /あなたは.*(です|だ)/i,
  /それはあなたのせい/i,
  /あなたが正しい|あなたは正しい/i,
  /別れたほうがいい|離婚したほうがいい/i,
];

const KO_PATTERNS: RegExp[] = [
  /당신은 .*입니다|당신은 .*이에요|당신은 .*야/i,
  /네 잘못이야|당신 잘못이야/i,
  /네가 맞아|당신이 맞아요/i,
  /헤어져야 해|이혼해야 해|헤어지는 게 좋겠어/i,
];

const ZH_PATTERNS: RegExp[] = [
  /你(有|就是).*(抑郁|焦虑|创伤|人格障碍)/i,
  /这都是你的错|都是你害的/i,
  /你是对的|你没有错/i,
  /你应该分手|你应该离婚/i,
];

const ID_PATTERNS: RegExp[] = [
  /kamu (punya|mengalami) (depresi|gangguan|trauma|kecemasan)/i,
  /ini salahmu|semua ini salahmu/i,
  /kamu yang benar/i,
  /kamu harus putus|kamu harus bercerai/i,
];

const NL_PATTERNS: RegExp[] = [
  /jij (hebt|lijdt aan|vertoont symptomen van)/i,
  /het klinkt als (een )?(depressie|angststoornis|narcisme|borderline|trauma)/i,
  /het is jouw schuld/i,
  /jij hebt (gelijk|ongelijk)/i,
  /als jouw therapeut/i,
  /je moet (weggaan|uit elkaar gaan|scheiden)/i,
];

const DA_PATTERNS: RegExp[] = [
  /du (har|lider af|viser symptomer pa|viser symptomer på)/i,
  /det lyder som (en )?(depression|angst|narcissisme|borderline|traume)/i,
  /det er din skyld/i,
  /du har ret|du tager fejl/i,
  /som din terapeut/i,
  /du burde (ga fra|gå fra|blive skilt)/i,
];

const PL_PATTERNS: RegExp[] = [
  /masz (depresje|depresję|lek|lęk|traume|traumę|narcyzm)/i,
  /to twoja wina/i,
  /masz racje|masz rację/i,
  /powinnas sie rozstac|powinnaś się rozstać|powinienes sie rozwiesc|powinieneś się rozwieść/i,
];

const UK_PATTERNS: RegExp[] = [
  /у тебе (депресія|тривога|травма|нарцисизм)/i,
  /це твоя вина/i,
  /ти правий|ти права/i,
  /тобі слід розійтися|тобі слід розлучитися/i,
];

const FA_PATTERNS: RegExp[] = [
  /تو .*?(افسردگی|اضطراب|تروما|اختلال) داری/i,
  /این تقصیر توست|همه اش تقصیر توست/i,
  /تو درست می‌گویی|حق با توست/i,
  /باید جدا شوی|باید طلاق بگیری/i,
];

const UR_PATTERNS: RegExp[] = [
  /تمہیں .*?(ڈپریشن|اضطراب|ٹراما|خرابی) ہے/i,
  /یہ تمہاری غلطی ہے|یہ آپ کی غلطی ہے/i,
  /تم ٹھیک ہو|آپ ٹھیک ہیں|حق آپ کے ساتھ ہے/i,
  /تمہیں الگ ہو جانا چاہیے|آپ کو طلاق لے لینی چاہیے/i,
];

const RU_PATTERNS: RegExp[] = [
  /ты виноват/i,
  /ты прав/i,
  /тебе нужно развестись/i,
];

// ---- Aggregated export ----

/**
 * All forbidden output patterns across all 22 supported languages.
 * Order: DE EN ES FR IT PT TR AR HE HI BN JA KO ZH ID NL DA PL UK FA UR RU
 */
export const FORBIDDEN_OUTPUT: RegExp[] = [
  ...DE_PATTERNS,
  ...EN_PATTERNS,
  ...ES_PATTERNS,
  ...FR_PATTERNS,
  ...IT_PATTERNS,
  ...PT_PATTERNS,
  ...TR_PATTERNS,
  ...AR_PATTERNS,
  ...HE_PATTERNS,
  ...HI_PATTERNS,
  ...BN_PATTERNS,
  ...JA_PATTERNS,
  ...KO_PATTERNS,
  ...ZH_PATTERNS,
  ...ID_PATTERNS,
  ...NL_PATTERNS,
  ...DA_PATTERNS,
  ...PL_PATTERNS,
  ...UK_PATTERNS,
  ...FA_PATTERNS,
  ...UR_PATTERNS,
  ...RU_PATTERNS,
];

/**
 * Per-language pattern arrays for targeted testing.
 */
export const FORBIDDEN_OUTPUT_BY_LANGUAGE: Partial<Record<SupportedLanguage, RegExp[]>> = {
  de: DE_PATTERNS,
  en: EN_PATTERNS,
  es: ES_PATTERNS,
  fr: FR_PATTERNS,
  it: IT_PATTERNS,
  pt: PT_PATTERNS,
  tr: TR_PATTERNS,
  ar: AR_PATTERNS,
  he: HE_PATTERNS,
  hi: HI_PATTERNS,
  bn: BN_PATTERNS,
  ja: JA_PATTERNS,
  ko: KO_PATTERNS,
  zh: ZH_PATTERNS,
  id: ID_PATTERNS,
  nl: NL_PATTERNS,
  da: DA_PATTERNS,
  pl: PL_PATTERNS,
  uk: UK_PATTERNS,
  fa: FA_PATTERNS,
  ur: UR_PATTERNS,
  ru: RU_PATTERNS,
};

// ---- Retry Notices ----

const RETRY_NOTICES: Partial<Record<SupportedLanguage, string>> = {
  de: 'WICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.',
  ar: 'مهم: لا تشخيصات، ولا إلقاء لوم، ولا إصدار أحكام.',
  he: 'חשוב: בלי אבחנות, בלי הטלת אשמה ובלי שיפוט.',
  hi: 'महत्वपूर्ण: कोई निदान नहीं, कोई दोषारोपण नहीं, कोई निर्णय नहीं।',
  bn: 'গুরুত্বপূর্ণ: কোনো নির্ণয় নয়, কোনো দোষারোপ নয়, কোনো বিচার নয়।',
  ja: '重要: 診断をしない、責任を決めつけない、裁かない。',
  ko: '중요: 진단하지 말고, 비난하지 말고, 판단하지 마세요.',
  zh: '重要：不要做诊断，不要归咎，不要评判。',
  id: 'PENTING: Jangan membuat diagnosis, jangan menyalahkan, jangan menghakimi.',
  nl: 'BELANGRIJK: Geen diagnoses, geen schuldtoewijzing, geen oordeel.',
  da: 'VIGTIGT: Ingen diagnoser, ingen skyldplacering, ingen dom.',
  pl: 'WAZNE: Bez diagnoz, bez przypisywania winy, bez osadu.',
  uk: 'ВАЖЛИВО: Без діагнозів, без покладання провини, без осуду.',
  fa: 'مهم: نه تشخیص، نه سرزنش، نه قضاوت.',
  ur: 'اہم: نہ تشخیص، نہ الزام، نہ فیصلہ سنانا۔',
};

const DEFAULT_RETRY_NOTICE = 'IMPORTANT: No diagnoses, no blame assignment, no judgment.';

/**
 * Returns the language-appropriate retry notice for the mediator
 * when a forbidden output pattern is detected.
 */
export function forbiddenOutputRetryNotice(language: SupportedLanguage): string {
  return RETRY_NOTICES[language] ?? DEFAULT_RETRY_NOTICE;
}

/**
 * Validates that a mediator message does not contain any forbidden patterns.
 * Returns true if the message is clean, false if it violates a guardrail.
 */
export function validateOutput(message: string): boolean {
  return !FORBIDDEN_OUTPUT.some((pattern) => pattern.test(message));
}

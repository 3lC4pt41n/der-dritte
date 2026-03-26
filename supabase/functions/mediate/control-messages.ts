// ============================================================
// DR: Localized control messages for shared room gates
// ============================================================
// Provides user-facing control messages in all 26 supported languages.
// Used by index.ts for contract_pending, turn_in_progress, and similar
// non-LLM responses that need to be localized.
// ============================================================

import type { SupportedLanguage } from './types.ts';

type ControlMessageKey = 'contract_pending' | 'turn_in_progress';

/**
 * Control messages keyed by message type → language → text.
 * Falls back to EN for any unsupported language.
 */
const MESSAGES: Record<ControlMessageKey, Partial<Record<SupportedLanguage, string>> & { en: string }> = {
  contract_pending: {
    de: 'Bevor das gemeinsame Gespräch beginnt, müssen beide Seiten die Gesprächsregeln bestätigen.',
    en: 'Before the shared conversation begins, both sides must confirm the process rules.',
    el: 'Πριν αρχίσει η κοινή συνομιλία, και οι δύο πλευρές πρέπει να επιβεβαιώσουν τους κανόνες της διαδικασίας.',
    sq: 'Përpara se të fillojë biseda e përbashkët, të dyja palët duhet të konfirmojnë rregullat e procesit.',
    ro: 'Înainte să înceapă conversația comună, ambele părți trebuie să confirme regulile procesului.',
    bg: 'Преди да започне общият разговор, и двете страни трябва да потвърдят правилата на процеса.',
    es: 'Antes de comenzar la conversación compartida, ambas partes deben confirmar las reglas del proceso.',
    fr: 'Avant le début de la conversation commune, les deux parties doivent confirmer les règles du processus.',
    it: 'Prima di iniziare la conversazione condivisa, entrambe le parti devono confermare le regole del processo.',
    ru: 'Прежде чем начать совместный разговор, обе стороны должны подтвердить правила процесса.',
    pt: 'Antes de iniciar a conversa compartilhada, ambos os lados devem confirmar as regras do processo.',
    tr: 'Ortak konuşma başlamadan önce her iki tarafın da süreç kurallarını onaylaması gerekmektedir.',
    ar: 'قبل بدء المحادثة المشتركة، يجب على كلا الطرفين تأكيد قواعد العملية.',
    he: 'לפני שהשיחה המשותפת מתחילה, שני הצדדים צריכים לאשר את כללי התהליך.',
    hi: 'साझा बातचीत शुरू होने से पहले, दोनों पक्षों को प्रक्रिया के नियमों की पुष्टि करनी होगी।',
    bn: 'ভাগ করা কথোপকথন শুরু হওয়ার আগে, উভয় পক্ষকে প্রক্রিয়ার নিয়মগুলি নিশ্চিত করতে হবে।',
    ja: '共有の会話を始める前に、両者がプロセスルールを確認する必要があります。',
    ko: '공유 대화를 시작하기 전에 양측 모두 프로세스 규칙을 확인해야 합니다.',
    zh: '在共享对话开始之前，双方必须确认流程规则。',
    id: 'Sebelum percakapan bersama dimulai, kedua belah pihak harus mengonfirmasi aturan proses.',
    fa: 'قبل از شروع مکالمه مشترک، هر دو طرف باید قوانین فرآیند را تأیید کنند.',
    ur: 'مشترکہ بات چیت شروع ہونے سے پہلے، دونوں فریقوں کو عمل کے قواعد کی تصدیق کرنی ہوگی۔',
    nl: 'Voordat het gezamenlijke gesprek begint, moeten beide partijen de procesregels bevestigen.',
    da: 'Før den fælles samtale begynder, skal begge parter bekræfte procesreglerne.',
    pl: 'Przed rozpoczęciem wspólnej rozmowy obie strony muszą potwierdzić zasady procesu.',
    uk: 'Перед початком спільної розмови обидві сторони повинні підтвердити правила процесу.',
  },
  turn_in_progress: {
    de: 'Der Mediator antwortet gerade. Einen Moment bitte.',
    en: 'The mediator is responding. One moment please.',
    el: 'Ο διαμεσολαβητής απαντά αυτή τη στιγμή. Περίμενε λίγο.',
    sq: 'Ndërmjetësi po përgjigjet tani. Të lutem prit një moment.',
    ro: 'Mediatorul răspunde chiar acum. Te rog așteaptă puțin.',
    bg: 'Посредникът отговаря в момента. Моля, изчакай за момент.',
    es: 'El mediador está respondiendo. Un momento, por favor.',
    fr: "Le médiateur est en train de répondre. Un instant, s'il vous plaît.",
    it: 'Il mediatore sta rispondendo. Un momento, per favore.',
    ru: 'Медиатор отвечает. Одну минуту, пожалуйста.',
    pt: 'O mediador está respondendo. Um momento, por favor.',
    tr: 'Arabulucu yanıt veriyor. Bir an lütfen.',
    ar: 'الوسيط يرد حالياً. لحظة من فضلك.',
    he: 'המגשר מגיב כעת. רגע בבקשה.',
    hi: 'मध्यस्थ जवाब दे रहा है। कृपया एक क्षण प्रतीक्षा करें।',
    bn: 'মধ্যস্থতাকারী উত্তর দিচ্ছেন। এক মুহূর্ত অপেক্ষা করুন।',
    ja: 'メディエーターが応答中です。少々お待ちください。',
    ko: '중재자가 응답 중입니다. 잠시만 기다려 주세요.',
    zh: '调解员正在回复中，请稍候。',
    id: 'Mediator sedang merespons. Mohon tunggu sebentar.',
    fa: 'میانجی در حال پاسخ دادن است. لطفاً یک لحظه صبر کنید.',
    ur: 'ثالث جواب دے رہا ہے۔ براہ کرم ایک لمحہ انتظار کریں۔',
    nl: 'De mediator reageert. Een ogenblik geduld.',
    da: 'Mediatoren svarer. Et øjeblik, venligst.',
    pl: 'Mediator odpowiada. Proszę o chwilę cierpliwości.',
    uk: 'Медіатор відповідає. Зачекайте, будь ласка.',
  },
};

/**
 * Get a localized control message. Falls back to EN for unknown languages.
 */
export function getControlMessage(key: ControlMessageKey, language: SupportedLanguage | string): string {
  const langMessages = MESSAGES[key];
  return langMessages[language as SupportedLanguage] ?? langMessages.en;
}

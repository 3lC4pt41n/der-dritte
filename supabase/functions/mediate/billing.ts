import { jsonResponse } from '../_shared/cors.ts';
import type { EdgeSupabaseClient, SupportedLanguage } from './types.ts';

const NO_CREDITS_MESSAGES: Record<SupportedLanguage, string> = {
  de: 'Du hast kein Nachrichtenguthaben mehr.',
  en: 'You have no message credits left.',
  el: 'Δεν σου έχουν απομείνει μονάδες μηνυμάτων.',
  sq: 'Nuk të kanë mbetur më kredi mesazhesh.',
  ro: 'Nu mai ai credite pentru mesaje.',
  bg: 'Нямаш останали кредити за съобщения.',
  es: 'No te quedan mensajes.',
  fr: "Tu n'as plus de credits de message.",
  it: 'Non hai piu crediti messaggio.',
  ru: 'У тебя не осталось сообщений.',
  pt: 'Ja nao tens creditos de mensagem.',
  tr: 'Artik hic mesaj kredin kalmadi.',
  ar: 'لم يعد لديك أي رصيد رسائل.',
  he: 'לא נשארו לך קרדיטים להודעות.',
  hi: 'आपके पास अब कोई संदेश क्रेडिट नहीं बचा है।',
  bn: 'আপনার আর কোনো মেসেজ ক্রেডিট বাকি নেই।',
  ja: 'メッセージクレジットが残っていません。',
  ko: '남아 있는 메시지 크레딧이 없습니다.',
  zh: '你已经没有剩余消息额度了。',
  id: 'Kredit pesanmu sudah habis.',
  fa: 'دیگر هیچ اعتبار پیامی برایت باقی نمانده است.',
  ur: 'آپ کے پاس اب کوئی پیغام کریڈٹ باقی نہیں رہا۔',
  nl: 'Je hebt geen berichtcredits meer.',
  da: 'Du har ikke flere beskedkreditter.',
  pl: 'Nie masz już żadnych kredytów wiadomości.',
  uk: 'У тебе більше не залишилося кредитів на повідомлення.',
};

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42703' || `${error.message ?? ''}`.toLowerCase().includes('column');
}

export async function hasUnlimitedAccess(userClient: EdgeSupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await userClient.from('user_tokens').select('has_unlimited_access').eq('user_id', userId).maybeSingle();

  if (error) {
    if (isMissingColumnError(error)) {
      return false;
    }
    throw error;
  }

  return (data as { has_unlimited_access?: boolean | null } | null)?.has_unlimited_access === true;
}

interface EnsureMediationCreditParams {
  req: Request;
  userClient: EdgeSupabaseClient;
  userId: string;
  language: SupportedLanguage;
}

export async function ensureMediationCredit(params: EnsureMediationCreditParams): Promise<Response | null> {
  const { req, userClient, userId, language } = params;

  if (await hasUnlimitedAccess(userClient, userId)) {
    return null;
  }

  const { data, error } = await userClient.rpc('consume_message_credit', {
    p_user_id: userId,
  });

  if (error) {
    throw error;
  }

  if (data === true) {
    return null;
  }

  return jsonResponse(
    req,
    {
      error: NO_CREDITS_MESSAGES[language],
      code: 'no_tokens',
    },
    402,
  );
}

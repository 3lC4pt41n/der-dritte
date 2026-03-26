// ============================================================
// DER DRITTE – Barrier Acknowledgement Messages
// ============================================================
// Instant, static ACK messages sent when only one participant
// has responded in the shared thread. No LLM call needed.
// ============================================================

import type { EdgeSupabaseClient, SupportedLanguage } from './types.ts';

/**
 * Static barrier ACK messages per language.
 * Kept short and warm — the user should feel heard,
 * but understand we're waiting for the other side.
 */
const BARRIER_ACK_MESSAGES: Record<string, string> = {
  de: 'Danke, das ist angekommen. Sobald die andere Seite auch geantwortet hat, fasse ich zusammen.',
  en: "Thanks, I've got it. Once the other side has responded too, I'll bring it together.",
  el: 'Ευχαριστώ, το έλαβα. Μόλις απαντήσει και η άλλη πλευρά, θα το συνθέσω.',
  sq: 'Faleminderit, e mora. Sapo të përgjigjet edhe pala tjetër, do ta përmbledh.',
  ro: 'Mulțumesc, am primit. De îndată ce răspunde și cealaltă parte, voi face o sinteză.',
  bg: 'Благодаря, получих го. Щом и другата страна отговори, ще направя обобщение.',
  es: 'Gracias, lo tengo. En cuanto la otra parte también haya respondido, haré una síntesis.',
  fr: "Merci, c'est noté. Dès que l'autre côté aura aussi répondu, je ferai la synthèse.",
  it: "Grazie, ho capito. Non appena anche l'altra parte avrà risposto, farò una sintesi.",
  ru: 'Спасибо, принял. Как только другая сторона тоже ответит, я подведу итог.',
  pt: 'Obrigado, recebi. Assim que o outro lado também tiver respondido, farei uma síntese.',
  tr: 'Teşekkürler, aldım. Diğer taraf da cevap verdiğinde bir özet yapacağım.',
  ar: 'شكراً، وصلني. بمجرد أن يرد الطرف الآخر أيضاً، سأقوم بالتلخيص.',
  he: 'תודה, קיבלתי. ברגע שגם הצד השני יגיב, אסכם.',
  hi: 'धन्यवाद, मुझे मिल गया। जब दूसरी तरफ से भी जवाब आएगा, तो मैं सारांश दूंगा।',
  bn: 'ধন্যবাদ, পেয়েছি। অন্য পক্ষও উত্তর দিলে আমি সারসংক্ষেপ করব।',
  ja: 'ありがとう、受け取りました。相手側も返答したら、まとめます。',
  ko: '감사합니다, 받았습니다. 상대방도 답변하면 정리하겠습니다.',
  zh: '谢谢，收到了。等另一方也回复后，我会做个总结。',
  id: 'Terima kasih, sudah diterima. Setelah pihak lain juga merespons, saya akan merangkum.',
  fa: 'ممنون، دریافت شد. به محض اینکه طرف دیگر هم پاسخ دهد، جمع‌بندی می‌کنم.',
  ur: 'شکریہ، موصول ہو گیا۔ جب دوسری طرف بھی جواب دے گی، تو میں خلاصہ کروں گا۔',
  nl: 'Bedankt, ik heb het. Zodra de andere kant ook heeft gereageerd, breng ik het samen.',
  da: 'Tak, jeg har det. Så snart den anden side også har svaret, samler jeg op.',
  pl: 'Dziękuję, mam to. Gdy druga strona również odpowie, podsumuję.',
  uk: 'Дякую, прийнято. Як тільки інша сторона також відповість, я підведу підсумок.',
};

/**
 * Persists a barrier ACK message in the shared thread, idempotently.
 * These are marked with `phase: 'barrier_ack'` so they can be
 * filtered out of the conversation context sent to the LLM.
 *
 * Before inserting a new ACK, check if the most recent message in the
 * thread is already a barrier_ack from the mediator. If so, skip the insert
 * to prevent ACK spam.
 *
 * @returns The ACK message content (for the HTTP response)
 */
export async function persistBarrierAck(adminClient: EdgeSupabaseClient, threadId: string, language: SupportedLanguage): Promise<string> {
  const content = BARRIER_ACK_MESSAGES[language] ?? BARRIER_ACK_MESSAGES.en;

  // Check if the most recent message in the thread is already a barrier_ack
  const { data: recentMessages } = await adminClient
    .from('messages')
    .select('metadata, sender_type')
    .eq('thread_id', threadId)
    .eq('sender_type', 'mediator')
    .order('created_at', { ascending: false })
    .limit(1);

  const mostRecentMessage = recentMessages?.[0];
  const isLastMessageBarrierAck = mostRecentMessage && (mostRecentMessage.metadata as Record<string, unknown>)?.phase === 'barrier_ack';

  // Only insert if the last message is not already a barrier_ack
  if (!isLastMessageBarrierAck) {
    await adminClient.from('messages').insert({
      thread_id: threadId,
      sender_type: 'mediator',
      content,
      metadata: {
        mode: 'SHARED_BRIDGE',
        phase: 'barrier_ack',
      },
    });
  }

  return content;
}

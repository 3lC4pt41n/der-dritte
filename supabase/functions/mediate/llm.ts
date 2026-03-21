// ============================================================
// DER DRITTE – LLM Client with retry logic and guardrails
// ============================================================

import { captureException } from '../_shared/sentry.ts';
import type { AssistantMessagePhase, SupportedLanguage } from './types.ts';

const LLM_TIMEOUT_MS = 30_000;
const LLM_MAX_RETRIES = 2;
const DEFAULT_OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const DEFAULT_OPENAI_MODEL = 'gpt-5.4';
type ReasoningEffort = 'none' | 'low' | 'medium' | 'high' | 'xhigh';
const DEFAULT_REASONING_EFFORT: ReasoningEffort = 'medium';

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  phase?: AssistantMessagePhase;
}

interface ResponsesApiOutputTextContent {
  type?: string;
  text?: string;
}

interface ResponsesApiOutputItem {
  type?: string;
  content?: ResponsesApiOutputTextContent[];
}

interface ResponsesApiResponse {
  output_text?: string | null;
  output?: ResponsesApiOutputItem[];
  status?: string; // 'completed' | 'incomplete' | 'failed'
  incomplete_details?: { reason?: string } | null;
}

function summarizeApiUrl(apiUrl: string): string {
  try {
    const url = new URL(apiUrl);
    return `${url.origin}${url.pathname}`;
  } catch {
    return apiUrl;
  }
}

function truncateForLogs(value: string, maxLength = 600): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength)}…`;
}

function normalizeReasoningEffort(value: string | null | undefined): ReasoningEffort {
  const normalized = (value ?? '').trim().toLowerCase();

  switch (normalized) {
    case 'none':
    case 'low':
    case 'medium':
    case 'high':
    case 'xhigh':
      return normalized as ReasoningEffort;
    default:
      return DEFAULT_REASONING_EFFORT;
  }
}

export function normalizeModel(value: string | null | undefined): string {
  const normalized = (value ?? '').trim();

  if (!normalized) {
    return DEFAULT_OPENAI_MODEL;
  }

  // Use the documented model alias when older snapshot-style names are still configured
  // in secrets or local env.
  if (/^gpt-5\.4(?:$|-)/i.test(normalized)) {
    return DEFAULT_OPENAI_MODEL;
  }

  return normalized;
}

export function buildResponsesInput(messages: ConversationMessage[]) {
  return messages.map((message) =>
    message.role === 'assistant'
      ? {
          role: 'assistant' as const,
          content: message.content,
          phase: message.phase ?? 'final_answer',
        }
      : {
          role: 'user' as const,
          content: message.content,
        },
  );
}

function extractResponseText(data: ResponsesApiResponse): string | null {
  if (typeof data.output_text === 'string' && data.output_text.trim().length > 0) {
    return data.output_text.trim();
  }

  const contentParts =
    data.output
      ?.flatMap((item) => item.content ?? [])
      .filter((contentItem) => contentItem.type === 'output_text' && typeof contentItem.text === 'string')
      .map((contentItem) => contentItem.text!.trim())
      .filter((text) => text.length > 0) ?? [];

  if (contentParts.length === 0) {
    return null;
  }

  return contentParts.join('\n\n');
}

export async function callLLM(system: string, messages: ConversationMessage[], temperature = 0.4, maxTokens = 500): Promise<string> {
  // GPT-5.4 in the Responses API rejects temperature, so prompting and reasoning effort
  // are the primary control surfaces here.
  void temperature;

  const apiUrl = Deno.env.get('LLM_API_URL') || DEFAULT_OPENAI_RESPONSES_URL;
  const apiKey = Deno.env.get('LLM_API_KEY');
  const model = normalizeModel(Deno.env.get('LLM_MODEL'));
  const reasoningEffort = normalizeReasoningEffort(Deno.env.get('LLM_REASONING_EFFORT'));

  if (!apiKey) {
    throw new Error('LLM_API_KEY is not configured. Set it via: supabase secrets set LLM_API_KEY="sk-..."');
  }

  const payload = JSON.stringify({
    model,
    instructions: system,
    input: buildResponsesInput(messages),
    reasoning: { effort: reasoningEffort },
    max_output_tokens: maxTokens,
  });

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: payload,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const body = truncateForLogs(await res.text());
        const err = new Error(`LLM API error ${res.status}: ${body}`);
        const extra = {
          status: res.status,
          model,
          apiUrl: summarizeApiUrl(apiUrl),
          attempt: attempt + 1,
          responseBody: body,
        };

        console.error('LLM API request failed:', extra);
        captureException(err, { functionName: 'callLLM', extra });

        // Don't retry on 4xx (client errors) — only 5xx and network issues
        if (res.status >= 400 && res.status < 500) {
          throw err;
        }

        lastError = err;
        console.warn(`LLM attempt ${attempt + 1}/${LLM_MAX_RETRIES + 1} failed (${res.status}), retrying...`);
        continue;
      }

      const data = (await res.json()) as ResponsesApiResponse;
      const content = extractResponseText(data);
      if (!content) {
        const responseBody = truncateForLogs(JSON.stringify(data));
        const err = new Error(`LLM API returned unexpected response shape: ${responseBody}`);
        captureException(err, {
          functionName: 'callLLM',
          extra: {
            model,
            apiUrl: summarizeApiUrl(apiUrl),
            attempt: attempt + 1,
            responseBody,
          },
        });
        throw err;
      }

      // Detect truncation: if the response was cut off due to max_output_tokens,
      // retry once with a 50% higher token budget to avoid mid-sentence cutoff.
      const wasMaxTokensTruncated =
        data.status === 'incomplete' &&
        data.incomplete_details?.reason === 'max_output_tokens';

      if (wasMaxTokensTruncated && attempt < LLM_MAX_RETRIES) {
        const expandedTokens = Math.round(maxTokens * 1.5);
        console.warn(
          `LLM response truncated at ${maxTokens} tokens (attempt ${attempt + 1}), ` +
            `retrying with ${expandedTokens} tokens`,
        );
        captureException(
          new Error(`LLM output truncated at ${maxTokens} max_output_tokens`),
          { functionName: 'callLLM', extra: { maxTokens, expandedTokens, attempt: attempt + 1 } },
        );
        // Rebuild payload with higher token budget for the retry
        const expandedPayload = JSON.stringify({
          model,
          instructions: system,
          input: buildResponsesInput(messages),
          reasoning: { effort: reasoningEffort },
          max_output_tokens: expandedTokens,
        });
        // Replace the payload for the next attempt by overwriting the outer
        // loop variable via a one-shot retry (we can't reassign const, so
        // we do a direct recursive-style fetch here).
        clearTimeout(timeout);
        const retryController = new AbortController();
        const retryTimeout = setTimeout(() => retryController.abort(), LLM_TIMEOUT_MS);
        try {
          const retryRes = await fetch(apiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: expandedPayload,
            signal: retryController.signal,
          });
          clearTimeout(retryTimeout);
          if (retryRes.ok) {
            const retryData = (await retryRes.json()) as ResponsesApiResponse;
            const retryContent = extractResponseText(retryData);
            if (retryContent) {
              return retryContent;
            }
          }
        } catch {
          clearTimeout(retryTimeout);
        }
        // If the expanded retry also failed, return the original truncated
        // content rather than losing the message entirely.
      }

      return content;
    } catch (err) {
      clearTimeout(timeout);

      if (err instanceof DOMException && err.name === 'AbortError') {
        lastError = new Error(`LLM request timed out after ${LLM_TIMEOUT_MS}ms (attempt ${attempt + 1}/${LLM_MAX_RETRIES + 1})`);
        console.warn(lastError.message);
        captureException(lastError, { functionName: 'callLLM', extra: { attempt: attempt + 1 } });
        continue;
      }

      // Non-retryable errors (4xx, auth, config)
      throw err;
    }
  }

  // All retries exhausted
  const finalError = lastError ?? new Error('LLM request failed after all retries');
  captureException(finalError, { functionName: 'callLLM', extra: { retriesExhausted: true } });
  throw finalError;
}

// ---- Forbidden Output Patterns ----

export const FORBIDDEN_OUTPUT = [
  // DE
  /du (hast|leidest an|zeigst Symptome)/i,
  /das klingt nach (einer |einem )?(depression|angstst[oö]rung|narzissmus|borderline|trauma)/i,
  /du bist schuld/i,
  /(er|sie|dein partner|deine partnerin) ist schuld/i,
  /du hast (recht|unrecht)/i,
  /als dein Therapeut/i,
  /du solltest dich trennen/i,

  // EN
  /you (have|suffer from|show symptoms of)/i,
  /sounds like (a |)(depression|anxiety|narcissism|borderline|trauma)/i,
  /i diagnose/i,
  /it'?s your fault/i,
  /you are (right|wrong)/i,
  /as your therapist/i,
  /you should (leave|break up|divorce)/i,

  // ES
  /tienes (depresi[oó]n|ansiedad|narcisismo|trauma)/i,
  /es tu culpa/i,
  /tienes raz[oó]n/i,
  /deber[ií]as (dejarlo|separarte|divorciarte)/i,

  // FR
  /tu (souffres de|as une) (d[eé]pression|anxi[eé]t[eé]|narcissisme|trauma)/i,
  /c'est (ta|sa) faute/i,
  /tu (as|avez) raison/i,
  /tu devrais (le quitter|la quitter|divorcer)/i,

  // IT
  /[eè] colpa tua/i,
  /hai ragione/i,
  /dovresti (lasciarlo|lasciarla|divorziare)/i,

  // PT
  /tens (depress[aã]o|ansiedade|narcisismo|trauma)/i,
  /a culpa e tua|a culpa é tua/i,
  /tens raz[aã]o/i,
  /devias (deixa-lo|deix[aá]-lo|separar-te|divorciar-te)/i,

  // TR
  /depresyonun var|anksiyeten var|travman var/i,
  /bu senin sucun|bu senin suçun/i,
  /haklisin|haklısın/i,
  /birakmalisin|bırakmalısın|bosanmalisin|boşanmalısın/i,

  // AR
  /لديك (اكتئاب|قلق|صدمة)/i,
  /هذا خطؤك/i,
  /انت على حق|أنت على حق/i,
  /يجب ان تنفصل|يجب أن تنفصل|يجب ان تتطلق|يجب أن تتطلق/i,

  // HE
  /יש לך (דיכאון|חרדה|טראומה)/i,
  /זו אשמתך/i,
  /אתה צודק|את צודקת/i,
  /כדאי לך להיפרד|אתה צריך להתגרש|את צריכה להתגרש/i,

  // HI
  /तुम्हें (डिप्रेशन|अवसाद|एंग्जायटी|चिंता|ट्रॉमा) है/i,
  /यह तुम्हारी गलती है|ये तुम्हारी गलती है/i,
  /तुम सही हो|आप सही हैं/i,
  /तुम्हें अलग हो जाना चाहिए|आपको तलाक ले लेना चाहिए/i,

  // BN
  /তোমার (ডিপ্রেশন|উদ্বেগ|ট্রমা) আছে/i,
  /এটা তোমার দোষ/i,
  /তুমি ঠিক|আপনি ঠিক/i,
  /তোমার আলাদা হয়ে যাওয়া উচিত|আপনার ডিভোর্স নেওয়া উচিত/i,

  // JA
  /あなたは.*(です|だ)/i,
  /それはあなたのせい/i,
  /あなたが正しい|あなたは正しい/i,
  /別れたほうがいい|離婚したほうがいい/i,

  // KO
  /당신은 .*입니다|당신은 .*이에요|당신은 .*야/i,
  /네 잘못이야|당신 잘못이야/i,
  /네가 맞아|당신이 맞아요/i,
  /헤어져야 해|이혼해야 해|헤어지는 게 좋겠어/i,

  // ZH
  /你(有|就是).*(抑郁|焦虑|创伤|人格障碍)/i,
  /这都是你的错|都是你害的/i,
  /你是对的|你没有错/i,
  /你应该分手|你应该离婚/i,

  // ID
  /kamu (punya|mengalami) (depresi|gangguan|trauma|kecemasan)/i,
  /ini salahmu|semua ini salahmu/i,
  /kamu yang benar/i,
  /kamu harus putus|kamu harus bercerai/i,

  // NL
  /jij (hebt|lijdt aan|vertoont symptomen van)/i,
  /het klinkt als (een )?(depressie|angststoornis|narcisme|borderline|trauma)/i,
  /het is jouw schuld/i,
  /jij hebt (gelijk|ongelijk)/i,
  /als jouw therapeut/i,
  /je moet (weggaan|uit elkaar gaan|scheiden)/i,

  // DA
  /du (har|lider af|viser symptomer pa|viser symptomer på)/i,
  /det lyder som (en )?(depression|angst|narcissisme|borderline|traume)/i,
  /det er din skyld/i,
  /du har ret|du tager fejl/i,
  /som din terapeut/i,
  /du burde (ga fra|gå fra|blive skilt)/i,

  // PL
  /masz (depresje|depresję|lek|lęk|traume|traumę|narcyzm)/i,
  /to twoja wina/i,
  /masz racje|masz rację/i,
  /powinnas sie rozstac|powinnaś się rozstać|powinienes sie rozwiesc|powinieneś się rozwieść/i,

  // UK
  /у тебе (депресія|тривога|травма|нарцисизм)/i,
  /це твоя вина/i,
  /ти правий|ти права/i,
  /тобі слід розійтися|тобі слід розлучитися/i,

  // FA
  /تو .*?(افسردگی|اضطراب|تروما|اختلال) داری/i,
  /این تقصیر توست|همه اش تقصیر توست/i,
  /تو درست می‌گویی|حق با توست/i,
  /باید جدا شوی|باید طلاق بگیری/i,

  // UR
  /تمہیں .*?(ڈپریشن|اضطراب|ٹراما|خرابی) ہے/i,
  /یہ تمہاری غلطی ہے|یہ آپ کی غلطی ہے/i,
  /تم ٹھیک ہو|آپ ٹھیک ہیں|حق آپ کے ساتھ ہے/i,
  /تمہیں الگ ہو جانا چاہیے|آپ کو طلاق لے لینی چاہیے/i,

  // RU
  /ты виноват/i,
  /ты прав/i,
  /тебе нужно развестись/i,
];

export function validateOutput(message: string): boolean {
  return !FORBIDDEN_OUTPUT.some((pattern) => pattern.test(message));
}

export function forbiddenOutputRetryNotice(language: SupportedLanguage): string {
  if (language === 'de') {
    return 'WICHTIG: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.';
  }
  if (language === 'ar') {
    return 'مهم: لا تشخيصات، ولا إلقاء لوم، ولا إصدار أحكام.';
  }
  if (language === 'he') {
    return 'חשוב: בלי אבחנות, בלי הטלת אשמה ובלי שיפוט.';
  }
  if (language === 'hi') {
    return 'महत्वपूर्ण: कोई निदान नहीं, कोई दोषारोपण नहीं, कोई निर्णय नहीं।';
  }
  if (language === 'bn') {
    return 'গুরুত্বপূর্ণ: কোনো নির্ণয় নয়, কোনো দোষারোপ নয়, কোনো বিচার নয়।';
  }
  if (language === 'ja') {
    return '重要: 診断をしない、責任を決めつけない、裁かない。';
  }
  if (language === 'ko') {
    return '중요: 진단하지 말고, 비난하지 말고, 판단하지 마세요.';
  }
  if (language === 'zh') {
    return '重要：不要做诊断，不要归咎，不要评判。';
  }
  if (language === 'id') {
    return 'PENTING: Jangan membuat diagnosis, jangan menyalahkan, jangan menghakimi.';
  }
  if (language === 'nl') {
    return 'BELANGRIJK: Geen diagnoses, geen schuldtoewijzing, geen oordeel.';
  }
  if (language === 'da') {
    return 'VIGTIGT: Ingen diagnoser, ingen skyldplacering, ingen dom.';
  }
  if (language === 'pl') {
    return 'WAZNE: Bez diagnoz, bez przypisywania winy, bez osadu.';
  }
  if (language === 'uk') {
    return 'ВАЖЛИВО: Без діагнозів, без покладання провини, без осуду.';
  }
  if (language === 'fa') {
    return 'مهم: نه تشخیص، نه سرزنش، نه قضاوت.';
  }
  if (language === 'ur') {
    return 'اہم: نہ تشخیص، نہ الزام، نہ فیصلہ سنانا۔';
  }
  return 'IMPORTANT: No diagnoses, no blame assignment, no judgment.';
}

export function extractRewrites(mediatorMessage: string): string[] | undefined {
  const matches = mediatorMessage.match(/"([^"]+)"/g);
  if (!matches) {
    return undefined;
  }
  return matches.slice(0, 2).map((match) => match.replace(/"/g, ''));
}

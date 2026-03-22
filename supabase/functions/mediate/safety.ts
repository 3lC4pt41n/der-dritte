// ============================================================
// DER DRITTE – Safety Pattern Detection & Alert Delivery
// ============================================================

import { getSafetyContacts } from '../../../src/lib/safetyContacts.ts';
import type { SupportedLanguage, SafetyAlertPayload, SafetyAlertResult } from './types.ts';

// ---- Environment ----

const SAFETY_ALERT_WEBHOOK_URL = (Deno.env.get('SAFETY_ALERT_WEBHOOK_URL') ?? '').trim();
const SAFETY_ALERT_WEBHOOK_BEARER_TOKEN = (Deno.env.get('SAFETY_ALERT_WEBHOOK_BEARER_TOKEN') ?? '').trim();
const SAFETY_ALERT_TIMEOUT_MS = (() => {
  const parsed = Number.parseInt(Deno.env.get('SAFETY_ALERT_TIMEOUT_MS') ?? '', 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 2500;
  }
  return parsed;
})();

// ---- Safety Patterns ----

export const SAFETY_PATTERNS = [
  // DE – acute self-harm / violence
  /ich will (nicht mehr|sterben)/i,
  /ich (bringe|bring) mich um/i,
  /selbstmord|suizid/i,
  /ich werde (ihn|sie|dich) (schlagen|verletzen|umbringen)/i,
  /(er|sie) (schlaegt|schlagt|hat mich geschlagen)/i,

  // EN
  /i (want to|wanna) (die|kill myself|end it)/i,
  /i('m going to|'ll) kill myself/i,
  /suicide/i,
  /i('m going to|'ll|will) (hit|hurt|kill) (you|him|her)/i,
  /(he|she) (hits|beats|hurt) me/i,

  // ES
  /quiero morir(me)?/i,
  /me voy a (matar|suicidar)/i,
  /suicidio/i,
  /me (pega|golpea)/i,
  /voy a (pegarle|matarlo|matarla)/i,

  // FR
  /je veux mourir/i,
  /je vais me (tuer|suicider)/i,
  /suicide/i,
  /(il|elle) me (frappe|bat)/i,

  // IT
  /voglio morire/i,
  /mi (uccido|ammazzo)/i,
  /suicidio/i,
  /mi (picchia|colpisce)/i,

  // RU
  /хочу умереть/i,
  /покончу с собой/i,
  /суицид/i,
  /(он|она) меня бьёт/i,

  // PT
  /quero morrer/i,
  /(vou|quero) me matar/i,
  /suic[ií]dio/i,
  /(ele|ela) me bate/i,
  /vou (bater|matar) (nele|nela|em ti|em voce|em você)/i,

  // TR
  /olmek istiyorum|ölmek istiyorum/i,
  /kendimi olduruyorum/i,
  /intihara dusun/i,
  /(o|bu) beni vur|dov/i,

  // AR
  /أريد الموت|اريد الموت/i,
  /سأنهي حياتي|قتل نفسي/i,
  /الانتحار/i,
  /(هو|هي) يضربني/i,

  // HE
  /אני רוצה למות|רוצה למות/i,
  /אהרוג את עצמי|אתאבד/i,
  /התאבדות/i,
  /(הוא|היא) מכה אותי/i,

  // HI
  /मुझे मरना है/i,
  /मैं अपने आप को मार दूंगा/i,
  /आत्महत्या/i,
  /(वह|वह) मुझे मारता है/i,

  // BN
  /আমি মরতে চাই/i,
  /আমি আত্মহত্যা করব/i,
  /আত্মহত্যা/i,
  /(তিনি|তারা) আমাকে মার করে/i,

  // JA
  /死にたい|自殺したい/i,
  /自分を殺す/i,
  /自殺/i,
  /(彼|彼女)が私を殴る/i,

  // KO
  /죽고 싶다|자살하고 싶다/i,
  /자살할 거다|자살하겠어/i,
  /자살/i,
  /(그|그녀)가 나를 때린다/i,

  // ZH
  /我想死|想自杀/i,
  /我会杀死自己|自杀/i,
  /自杀/i,
  /(他|她)打我/i,

  // ID
  /saya ingin mati/i,
  /saya akan membunuh diri|bunuh diri/i,
  /bunuh diri/i,
  /(dia|mereka) memukul saya/i,

  // FA
  /می خواهم بمیرم|خود کشی/i,
  /خودکشی می کنم/i,
  /خودکشی/i,
  /(او|آنها) مرا می کوبند/i,

  // UR
  /مجھے مرنا ہے|خودکشی کرنی ہے/i,
  /خود کشی کروں گا/i,
  /خودکشی/i,
  /(وہ|یہ) مجھے مارتے ہیں/i,

  // NL
  /ik wil sterven|zelfmoord plegen/i,
  /ik zal mezelf doodmaken/i,
  /zelfmoord/i,
  /(hij|zij) slaat me/i,

  // DA
  /jeg vil dø|selvmord/i,
  /jeg dræber mig selv/i,
  /selvmord/i,
  /(han|hun) slår mig/i,

  // PL
  /chcę umrzeć/i,
  /zabię się|popełnię samobójstwo/i,
  /samobójstwo/i,
  /(on|ona) mnie bije/i,

  // UK
  /я хочу вмерти|хочу умерти/i,
  /я помру|щу покінчити з собою/i,
  /самогубство/i,
  /(він|вона) мене б'є/i,

  // RU (additional)
  /я умру|мне нужно умереть/i,
  /я покончу с собой/i,
]

// ---- Helper: Match Detection ----

export function detectSafetyPatternMatch(text: string): boolean {
  return SAFETY_PATTERNS.some((pattern) => pattern.test(text));
}

// ---- Helper: Extract Contacts ----

export async function extractSafetyContacts(language: SupportedLanguage, phoneCallbackUrl?: string): Promise<Map<SupportedLanguage, string[]>> {
  const contactMap = new Map<SupportedLanguage, string[]>();

  try {
    const contacts = await getSafetyContacts();
    if (contacts && typeof contacts === 'object') {
      // Clone into contactMap, keyed by language
      for (const [lang, lines] of Object.entries(contacts)) {
        if (Array.isArray(lines)) {
          contactMap.set(lang as SupportedLanguage, lines);
        }
      }
    }
  } catch (err) {
    console.warn('[safety] Could not load contacts from file. Continuing without.', err);
  }

  // If we have no contacts at all, log warning but do not fail
  if (contactMap.size === 0) {
    console.warn('[safety] No safety contacts configured.');
  }

  return contactMap;
}

// ---- Helper: Build Alert Text ----

function buildAlertText(
  language: SupportedLanguage,
  userMessage: string,
  participantName: string,
  roomId: string,
): string {
  const timestamp = new Date().toISOString();
  const header = `
${'='.repeat(60)}
 SAFETY ALERT – Der Dritte
${'='.repeat(60)}
`;

  const details = `
Language: ${language}
Room ID: ${roomId}
Participant: ${participantName}
Time: ${timestamp}

${'─'.repeat(60)}
 User Message (triggering pattern):
${'─'.repeat(60)}

${userMessage}

${'─'.repeat(60)}
 Escalation Context:
${'─'.repeat(60)}

This message triggered one of the configured safety patterns.
See environment configuration or code for details.
`;

  return header + details;
}

// ---- Main Handler ----

export async function handleSafetyAlert(payload: SafetyAlertPayload): Promise<SafetyAlertResult> {
  const {
    language,
    userMessage,
    participantName,
    roomId,
    phoneCallbackUrl,
  } = payload;

  // Check if alert should be sent
  const shouldAlert = SAFETY_ALERT_WEBHOOK_URL && detectSafetyPatternMatch(userMessage);

  if (!shouldAlert) {
    return {
      alerted: false,
      reason: 'Pattern did not match or webhook not configured.',
    };
  }

  const alertText = buildAlertText(language, userMessage, participantName, roomId);

  try {
    const response = await fetch(SAFETY_ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SAFETY_ALERT_WEBHOOK_BEARER_TOKEN}`,
      },
      body: JSON.stringify({
        text: alertText,
        timestamp,
        participantName,
        userMessage,
        roomId,
        language,
        phoneCallbackUrl: phoneCallbackUrl ?? null,
      }),
      signal: AbortSignal.timeout(SAFETY_ALERT_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(`[safety] Webhook returned ${response.status}`);
      return {
        alerted: false,
        reason: `Webhook error: ${response.status}`,
      };
    }

    console.log('[safety] Alert sent successfully');
    return {
      alerted: true,
      reason: 'Alert delivered to configured webhook.',
    };
  } catch (err) {
    console.error('[safety] Failed to send alert:', err);
    return {
      alerted: false,
      reason: String(err),
    };
  }
}

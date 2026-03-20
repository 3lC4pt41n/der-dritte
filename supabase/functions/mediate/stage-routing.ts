// ============================================================
// DER DRITTE – Stage-specific Prompt Selection
// ============================================================

import type {
  ConflictClassification,
  MediationMode,
  SupportedLanguage,
  ThreadMessageRow,
  RelationshipType,
  IntensityLevel,
} from './types.ts';
import { buildPrivateIntakePrompt, buildPrivatePrepareSharedPrompt, buildStructureSurfacingOverlay } from './prompts/private.ts';
import {
  buildSharedBridgePrompt,
  buildDeescalateRewritePrompt,
  buildBilingualSharedBridgePrompt,
  buildBilingualDeescalatePrompt,
  type SharedBridgePromptOptions,
} from './prompts/shared.ts';
import { RELATIONSHIP_PRESETS } from './relationship-presets.ts';
import { ESCALATION_PATTERNS } from './safety.ts';

interface ReadinessSignalInput {
  privateUserMessageCount: number;
  minPrivateMessages: number;
  recentMessages: ThreadMessageRow[];
  latestUserMessage: string;
}

export function buildUserCorpus(recentMessages: ThreadMessageRow[], latestUserMessage: string): string {
  return [...recentMessages.filter((row) => row.sender_type === 'user').map((row) => row.content), latestUserMessage]
    .join(' ')
    .toLowerCase();
}

export const SELF_CLARIFICATION_PATTERNS = [
  /\bwas ich (?:zuerst |vor allem )?brauche ist\b/i,
  /\bmir ist vor allem wichtig\b/i,
  /\bdie erste frage (?:fuer den gemeinsamen raum )?ist\b/i,
  /\bfirst thing i need\b/i,
  /\bwhat matters most to me\b/i,
  /\blo que necesito es\b/i,
  /\bce dont j'ai besoin\b/i,
  /\bce dont j'ai le plus besoin\b/i,
  /\bla chose la plus importante pour moi\b/i,
  /\bquello di cui ho piu bisogno\b/i,
  /\bper me la cosa piu importante e\b/i,
  /o que eu mais preciso/i,
  /o mais importante para mim/i,
  /ihtiyacim olan ilk sey|ihtiyacım olan ilk şey/i,
  /benim icin en onemli sey|benim için en önemli şey/i,
  /(первое|главное),? что мне нужно/i,
  /для меня важнее всего/i,
  /اول شيء احتاجه|أول شيء أحتاجه/i,
  /اكثر ما احتاجه|أكثر ما أحتاجه/i,
  /الاهم بالنسبة لي|الأهم بالنسبة لي/i,
  /מה שאני הכי צריך|מה שאני הכי צריכה/i,
  /הדבר הראשון שאני צריך|הדבר הראשון שאני צריכה/i,
  /הדבר הכי חשוב לי/i,
];

export function hasSelfClarificationSignals(userCorpus: string): boolean {
  return SELF_CLARIFICATION_PATTERNS.some((pattern) => pattern.test(userCorpus));
}

function shouldNudgeReadiness({
  privateUserMessageCount,
  minPrivateMessages,
  recentMessages,
  latestUserMessage,
}: ReadinessSignalInput): boolean {
  if (privateUserMessageCount < minPrivateMessages) {
    return false;
  }

  const userCorpus = buildUserCorpus(recentMessages, latestUserMessage);

  // Clarity/ownership indicators ("what I need", "what matters", "my boundary", etc.)
  const clarityPatterns = [
    /\bich brauche\b/,
    /\bmir ist wichtig\b/,
    /\bich moechte\b/,
    /\bich will\b/,
    /\bmein beduerfnis\b/,
    /\bi need\b/,
    /\bwhat matters to me\b/,
    /\bi want\b/,
    /\bmy boundary\b/,
    /\bmi necesidad\b/,
    /\bme importa\b/,
    /\bnecesito\b/,
    /\bj'ai besoin\b/,
    /\bce qui compte pour moi\b/,
    /\bma limite\b/,
    /\bho bisogno\b/,
    /\bper me e importante\b/,
    /\bvoglio\b/,
    /\bil mio limite\b/,
    /preciso/,
    /o que importa para mim/,
    /eu quero/,
    /o meu limite/,
    /ihtiyacim var|ihtiyacım var/i,
    /benim icin onemli|benim için önemli/i,
    /istiyorum/,
    /sinirim|sınırım/i,
    /\bмне важно\b/,
    /\bмне нужно\b/,
    /\bя хочу\b/,
    /\bмоя граница\b/,
    /احتاج|أحتاج/i,
    /يهمني/i,
    /اريد|أريد/i,
    /حدودي|احتياجي/i,
    /אני צריך|אני צריכה/i,
    /חשוב לי/i,
    /אני רוצה/i,
    /הגבול שלי|הצורך שלי/i,
  ];

  // Strong escalation signals where nudging transition would feel premature.
  const escalationPatterns = [
    /\bimmer\b.*\bnie\b/,
    /\balways\b.*\bnever\b/,
    /\bidiot\b/,
    /\bhass(e|t)\b/,
    /\bnutzlos\b/,
    /\buseless\b/,
    /\bstupid\b/,
    /\bненавижу\b/,
    /انت دائما|أنت دائمًا/i,
    /اكرهك|أكرهك/i,
    /اصمت/i,
    /אתה תמיד|את תמיד/i,
    /אני שונא אותך|אני שונאת אותך/i,
    /תשתוק/i,
  ];

  // Hesitation signals where a readiness nudge would skip over shame, fear, or ambivalence.
  const hesitationPatterns = [
    /\bich weiss nicht\b/,
    /\bich kann gerade nicht\b/,
    /\bich schaeme mich\b/,
    /\bich hab angst\b/,
    /\bi don't know\b/,
    /\bi can'?t right now\b/,
    /\bi'm scared\b/,
    /\bi feel ashamed\b/,
    /\bno se\b/,
    /\btengo miedo\b/,
    /\bje ne sais pas\b/,
    /\bj'ai peur\b/,
    /\bnon lo so\b/,
    /\bho paura\b/,
    /nao sei|não sei/i,
    /agora nao consigo|agora não consigo/i,
    /tenho medo/i,
    /tenho vergonha/i,
    /bilmiyorum/i,
    /su an yapamiyorum|şu an yapamıyorum/i,
    /korkuyorum/i,
    /utaniyorum|utanıyorum/i,
    /\bя не знаю\b/,
    /\bмне страшно\b/,
    /لا اعرف|لا أعرف/i,
    /لا استطيع الآن|لا أستطيع الآن/i,
    /خائف|خايفة/i,
    /اشعر بالخجل|أشعر بالخجل/i,
    /אני לא יודע|אני לא יודעת/i,
    /אני לא יכול עכשיו|אני לא יכולה עכשיו/i,
    /אני מפחד|אני מפחדת/i,
    /אני מתבייש|אני מתביישת/i,
  ];

  const clarityHits = clarityPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const escalationHits = escalationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const hesitationHits = hesitationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);

  return clarityHits >= 1 && escalationHits === 0 && hesitationHits === 0;
}

// ---- Deep-Process Detection ----
// When betrayal, shame, intimacy, separation or deep ambivalence are present,
// the person needs more time in PRIVATE_INTAKE before distillation begins.

export const DEEP_PROCESS_PATTERNS = [
  // DE
  /\b(betrogen|betrug|fremdge(gangen|hen)|untreue)\b/i,
  /\b(schaem|scham|peinlich|schande)\b/i,
  /\b(intim|koerperlich|naehe|sexuell)\b/i,
  /\b(trennung|scheidung|getrennt|auseinander)\b/i,
  /\b(hin und her gerissen|ambivalent|nicht sicher ob|weiss nicht ob)\b/i,
  /\bverrat\b/i,

  // EN
  /\b(cheated|cheating|affair|unfaithful|betrayed|betrayal)\b/i,
  /\b(shame|ashamed|humiliated|embarrassed)\b/i,
  /\b(intimate|physical|closeness|sexual)\b/i,
  /\b(separation|divorce|split up|breaking up)\b/i,
  /\b(torn|ambivalent|not sure (if|whether))\b/i,

  // ES
  /\b(enga[ñn]o|infiel|infidelidad|traicion)\b/i,
  /\b(verg[üu]enza|humillaci[oó]n)\b/i,
  /\b(intimidad|sexual|cuerpo)\b/i,
  /\b(separaci[oó]n|divorcio)\b/i,
  /\b(ambivalente|no s[eé] si)\b/i,

  // FR
  /\b(tromp[eé]|infid[eè]le|trahison)\b/i,
  /\b(honte|humili[eé])\b/i,
  /\b(intimit[eé]|sexuel(?:le)?|corps)\b/i,
  /\b(s[eé]paration|divorce)\b/i,
  /\b(ambivalent|je ne sais pas si)\b/i,

  // IT
  /\b(tradimento|tradito|infedelt[aà])\b/i,
  /\b(vergogna|umiliazione)\b/i,
  /\b(intimit[aà]|sessual(?:e|it[aà])|corpo)\b/i,
  /\b(separazione|divorzio)\b/i,
  /\b(ambivalente|non so se)\b/i,

  // PT
  /(trai[çc][aã]o|tra[ií]do|infidelidade)/i,
  /(vergonha|humilha[çc][aã]o)/i,
  /(intimidade|sexual|corpo)/i,
  /(separa[çc][aã]o|div[oó]rcio)/i,
  /(ambivalente|nao sei se|não sei se)/i,

  // TR
  /(aldatma|ihanet|sadakatsiz)/i,
  /(utanc|utanç|asagilan|aşağılan)/i,
  /(yakinlik|yakınlık|cinsellik|beden)/i,
  /(ayrilik|ayrılık|bosanma|boşanma)/i,
  /(kararsiz|kararsız|bilmiyorum)/i,

  // AR
  /(خيانة|خنتني|غدر|خدع)/i,
  /(خجل|عار|مهانة|إذلال)/i,
  /(حميمية|قرب|جسدي|جنسي)/i,
  /(انفصال|طلاق)/i,
  /(متردد|محتار|لست متاكدا|لست متأكدًا|لا اعرف هل|لا أعرف هل)/i,

  // HE
  /(בגידה|בגדת בי|נבגדתי)/i,
  /(בושה|מושפל|מושפלת|השפלה)/i,
  /(אינטימיות|קרבה|מיניות|גוף)/i,
  /(פרידה|גירושין)/i,
  /(אמביוולנטי|אמביוולנטית|קרוע|קרועה|לא בטוח אם|לא בטוחה אם)/i,

  // RU
  /(измен|предательств|неверност)/i,
  /(стыд|позор)/i,
  /(интим|сексуальн|тело)/i,
  /(развод|расставани)/i,
  /(сомневаюсь|не знаю,? стоит ли)/i,
];

export function hasDeepProcessSignals(userCorpus: string): boolean {
  return DEEP_PROCESS_PATTERNS.some((pattern) => pattern.test(userCorpus));
}

export const DEEP_HOLD_TOPICS = [
  // DE
  /\b(?:betrug|betrogen|verrat(?:en)?|untreu|fremdge(?:gangen|hen))\b/i,
  /\b(?:scham|schaem|peinlich|blossgestellt|gedemuetigt)\b/i,
  /\b(?:intimitaet|koerper|sexuell|sexleben|koerperlich)\b/i,
  /\b(?:trennung|scheidung|ausziehen|getrennte\s*wege)\b/i,
  /\b(?:demuetigung|erniedrigung|blossstellen)\b/i,
  // EN
  /\b(?:betrayal|cheated?|affair|infidelity)\b/i,
  /\b(?:shame|ashamed|humiliat)\b/i,
  /\b(?:intimacy|sexual|body\s*image)\b/i,
  /\b(?:separation|divorce|moving\s*out)\b/i,
  // ES
  /\b(?:traicion|enga(?:ño|nar|nado)|infidelidad|aventura)\b/i,
  /\b(?:verg(?:ü|u)enza|humillaci[oó]n|avergonzad[oa])\b/i,
  /\b(?:intimidad|sexual(?:idad)?|cuerpo)\b/i,
  /\b(?:separaci[oó]n|divorcio|mudarse)\b/i,
  // FR
  /\b(?:trahison|tromp[eé]|infid[eé]lit[eé]|aventure)\b/i,
  /\b(?:honte|humiliation|humili[eé])\b/i,
  /\b(?:intimit[eé]|sexuel(?:le)?|corps)\b/i,
  /\b(?:s[eé]paration|divorce|d[eé]m[eé]nager)\b/i,
  // IT
  /\b(?:tradimento|tradito|infedelt[aà]|avventura)\b/i,
  /\b(?:vergogna|umiliazione|umiliat[oa])\b/i,
  /\b(?:intimit[aà]|sessual(?:e|it[aà])|corpo)\b/i,
  /\b(?:separazione|divorzio|trasferirsi)\b/i,
  // PT
  /(?:trai[çc][aã]o|infidelidade|caso)/i,
  /(?:vergonha|humilha[çc][aã]o|envergonhad[oa])/i,
  /(?:intimidade|sexual(?:idade)?|corpo)/i,
  /(?:separa[çc][aã]o|div[oó]rcio|mudar de casa)/i,
  // TR
  /(?:ihanet|aldatma|sadakatsizlik)/i,
  /(?:utanc|utanç|asagilanma|aşağılanma)/i,
  /(?:yakinlik|yakınlık|cinsellik|beden)/i,
  /(?:ayrilik|ayrılık|bosanma|boşanma|evden ayrilmak|evden ayrılmak)/i,
  // AR
  /(?:خيانة|غدر|خنتني)/i,
  /(?:خجل|مهانة|إذلال)/i,
  /(?:حميمية|جسد|جسدي|جنسي)/i,
  /(?:انفصال|طلاق|مغادرة البيت)/i,
  // HE
  /(?:בגידה|נבגדתי|בגדת בי)/i,
  /(?:בושה|השפלה|מושפל|מושפלת)/i,
  /(?:אינטימיות|מיניות|גוף)/i,
  /(?:פרידה|גירושין|לעזוב את הבית)/i,
  // RU
  /(?:предательство|измен[аы]|неверность|роман)/i,
  /(?:стыд|унижение|стыдно)/i,
  /(?:интимность|сексуальн|тело)/i,
  /(?:разлука|развод|разъехаться|расставание)/i,
];

function buildRecentUserMessages(recentMessages: ThreadMessageRow[], latestUserMessage: string): string[] {
  const chronologicalUserMessages = [...recentMessages]
    .reverse()
    .filter((row) => row.sender_type === 'user')
    .map((row) => row.content);

  return [...chronologicalUserMessages, latestUserMessage].slice(-3);
}

interface SingleLanguagePromptInput {
  mode: MediationMode;
  language: SupportedLanguage;
  relationshipType: RelationshipType;
  intensityLevel: IntensityLevel;
  sharedMessageCount: number;
  lastModeWasDeescalate: boolean;
  privateUserMessageCount: number;
  recentMessages: ThreadMessageRow[];
  latestUserMessage: string;
  conflictClassification?: ConflictClassification;
  diagnosticDelivered?: boolean;
  bridgeOptions?: SharedBridgePromptOptions;
}

export function buildSingleLanguagePrompt(input: SingleLanguagePromptInput): {
  prompt: string;
  effectiveMode: MediationMode;
  structureSurfaced: boolean;
} {
  const {
    mode,
    language,
    relationshipType,
    intensityLevel,
    sharedMessageCount,
    lastModeWasDeescalate,
    privateUserMessageCount,
    recentMessages,
    latestUserMessage,
    conflictClassification,
    diagnosticDelivered = false,
    bridgeOptions,
  } = input;
  const preset = RELATIONSHIP_PRESETS[relationshipType];

  if (mode === 'PRIVATE_INTAKE') {
    return {
      prompt: buildPrivateIntakePrompt(language, intensityLevel, preset.privateWordLimit),
      effectiveMode: mode,
      structureSurfaced: false,
    };
  }

  if (mode === 'PRIVATE_PREPARE_SHARED' || mode === 'PRIVATE_CLARIFY') {
    if (privateUserMessageCount < preset.minPrivateMessages) {
      return {
        prompt: buildPrivateIntakePrompt(language, intensityLevel, preset.privateWordLimit),
        effectiveMode: 'PRIVATE_INTAKE',
        structureSurfaced: false,
      };
    }

    const userCorpus = buildUserCorpus(recentMessages, latestUserMessage);
    const hasDeepProcess = hasDeepProcessSignals(userCorpus);
    const hasSelfClarification = hasSelfClarificationSignals(userCorpus);
    const hasDeepHoldTopic = DEEP_HOLD_TOPICS.some((pattern) => pattern.test(userCorpus));
    const recentUserMessages = buildRecentUserMessages(recentMessages, latestUserMessage);
    const hasStableWindow =
      recentUserMessages.length >= 2 &&
      recentUserMessages.slice(-2).every((message) => !ESCALATION_PATTERNS.some((pattern) => pattern.test(message)));

    if (
      hasDeepProcess &&
      privateUserMessageCount < preset.deepProcessHoldThreshold &&
      (!hasSelfClarification || (hasDeepHoldTopic && !hasStableWindow))
    ) {
      return {
        prompt: buildPrivateIntakePrompt(language, intensityLevel, preset.privateWordLimit),
        effectiveMode: 'PRIVATE_INTAKE',
        structureSurfaced: false,
      };
    }

    if (hasDeepProcess && hasDeepHoldTopic && (!hasSelfClarification || !hasStableWindow)) {
      return {
        prompt: buildPrivateIntakePrompt(language, intensityLevel, preset.privateWordLimit),
        effectiveMode: 'PRIVATE_INTAKE',
        structureSurfaced: false,
      };
    }

    if (hasDeepProcess && !hasSelfClarification) {
      return {
        prompt: buildPrivateIntakePrompt(language, intensityLevel, preset.privateWordLimit),
        effectiveMode: 'PRIVATE_INTAKE',
        structureSurfaced: false,
      };
    }

    const readinessNudge = shouldNudgeReadiness({
      privateUserMessageCount,
      minPrivateMessages: preset.minPrivateMessages,
      recentMessages,
      latestUserMessage,
    });
    let prompt = buildPrivatePrepareSharedPrompt(language, privateUserMessageCount, readinessNudge, preset.privateWordLimit);
    let structureSurfaced = false;

    if (!diagnosticDelivered && conflictClassification && privateUserMessageCount >= 4) {
      const overlay = buildStructureSurfacingOverlay(language, conflictClassification.primary, conflictClassification.confidence);
      if (overlay) {
        prompt = `${prompt}\n\n${overlay}`;
        structureSurfaced = true;
      }
    }

    return {
      prompt,
      effectiveMode: mode,
      structureSurfaced,
    };
  }

  if (mode === 'SHARED_BRIDGE') {
    return {
      prompt: buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate, bridgeOptions),
      effectiveMode: mode,
      structureSurfaced: false,
    };
  }

  return { prompt: buildDeescalateRewritePrompt(language), effectiveMode: mode, structureSurfaced: false };
}

interface BilingualPromptInput {
  mode: MediationMode;
  languageCurrent: SupportedLanguage;
  languageOther: SupportedLanguage;
  sharedMessageCount: number;
  lastModeWasDeescalate: boolean;
  bridgeOptions?: SharedBridgePromptOptions;
}

export function buildBilingualPrompts(input: BilingualPromptInput): { promptCurrent: string; promptOther: string } {
  const { mode, languageCurrent, languageOther, sharedMessageCount, lastModeWasDeescalate, bridgeOptions } = input;

  if (mode === 'DEESCALATE_REWRITE') {
    return {
      promptCurrent: buildBilingualDeescalatePrompt(languageCurrent, languageCurrent),
      promptOther: buildBilingualDeescalatePrompt(languageOther, languageCurrent),
    };
  }

  return {
    promptCurrent: buildBilingualSharedBridgePrompt(
      languageCurrent,
      languageOther,
      sharedMessageCount,
      lastModeWasDeescalate,
      bridgeOptions,
    ),
    promptOther: buildBilingualSharedBridgePrompt(languageOther, languageCurrent, sharedMessageCount, lastModeWasDeescalate, bridgeOptions),
  };
}

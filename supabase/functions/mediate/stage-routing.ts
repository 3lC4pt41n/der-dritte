// ============================================================
// DER DRITTE – Stage-specific Prompt Selection
// ============================================================

import type {
  ConflictClassification,
  MediationMode,
  MemoryContext,
  SupportedLanguage,
  ThreadMessageRow,
  RelationshipType,
  IntensityLevel,
} from './types.ts';
import { buildPrivateIntakePrompt, buildPrivatePrepareSharedPrompt, buildStructureSurfacingOverlay } from './prompts/private.ts';
import { buildMemoryOverlay } from './prompts/memory.ts';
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
  /\bdie erste frage (?:f[uü]r den gemeinsamen raum )?ist\b/i,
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
  /मुझे सबसे ज़्यादा ज़रूरत|मेरे लिए सबसे ज़रूरी|पहली बात जो मुझे चाहिए/i,
  /আমার এখন সবচেয়ে দরকার|আমার কাছে সবচেয়ে গুরুত্বপূর্ণ|প্রথম যে জিনিসটা আমার দরকার/i,
  /いちばん必要なのは|私にとって大事なのは|最初に必要なのは/i,
  /지금 가장 필요한 건|내게 가장 중요한 건|먼저 필요한 건/i,
  /对我来说最重要的是|我最需要的是|首先我需要的是/i,
  /yang paling aku butuhkan|yang paling penting bagiku|hal pertama yang kubutuhkan/i,
  /wat ik het meest nodig heb|voor mij is het belangrijkste|het eerste wat ik nodig heb/i,
  /det jeg har mest brug for|det vigtigste for mig er|det første jeg har brug for/i,
  /najbardziej potrzebuje|najbardziej potrzebuję|najwazniejsze dla mnie jest|najważniejsze dla mnie jest|pierwsza rzecz ktorej potrzebuje|pierwsza rzecz której potrzebuję/i,
  /найбільше мені потрібно|для мене найважливіше|перше що мені потрібно/i,
  /بیشتر از همه به این نیاز دارم|برای من مهم.?ترین چیز این است|اولین چیزی که لازم دارم/i,
  /مجھے سب سے زیادہ یہ چاہیے|میرے لیے سب سے اہم یہ ہے|پہلی چیز جو مجھے چاہیے/i,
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
    /\bich m[oö]chte\b/,
    /\bich will\b/,
    /\bmein bed[uü]rfnis\b/,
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
    /मुझे चाहिए|मुझे ज़रूरत है/i,
    /मेरे लिए ज़रूरी|मेरे लिए महत्वपूर्ण/i,
    /मैं चाहता हूँ|मैं चाहती हूँ/i,
    /मेरी सीमा|मेरी ज़रूरत/i,
    /আমার দরকার|আমার প্রয়োজন/i,
    /আমার জন্য গুরুত্বপূর্ণ/i,
    /আমি চাই/i,
    /আমার সীমা|আমার চাহিদা/i,
    /必要です|必要なのは|大事なのは/i,
    /私は望んでいる|私はしたい/i,
    /私の境界|私の限界/i,
    /필요해요|필요합니다|중요한 건/i,
    /원해요|원합니다/i,
    /내 경계|내 한계/i,
    /我需要|对我很重要|我想要|我的界限|我的需求/i,
    /aku butuh|yang penting bagiku|aku ingin|batasanku|kebutuhanku/i,
    /ik heb nodig|voor mij is belangrijk|ik wil|mijn grens|mijn behoefte/i,
    /jeg har brug for|det er vigtigt for mig|jeg vil|min grænse|mit behov/i,
    /potrzebuje|potrzebuję|to dla mnie wazne|to dla mnie ważne|chce|chcę|moja granica|moja potrzeba/i,
    /мені потрібно|для мене важливо|я хочу|моя межа|моя потреба/i,
    /من نیاز دارم|برای من مهم است|من می.?خواهم|مرز من|نیاز من/i,
    /مجھے ضرورت ہے|میرے لیے اہم ہے|میں چاہتا ہوں|میں چاہتی ہوں|میری حد|میری ضرورت/i,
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
    /तुम हमेशा|आप हमेशा/i,
    /मैं तुमसे नफरत करता हूँ|मैं तुमसे नफरत करती हूँ/i,
    /चुप रहो|चुप रहिए/i,
    /তুমি সব সময়|আপনি সব সময়/i,
    /আমি তোমাকে ঘৃণা করি/i,
    /চুপ করো|চুপ করুন/i,
    /大嫌い|黙れ/i,
    /あなたはいつも/i,
    /너무 싫어|닥쳐/i,
    /너는 맨날|당신은 맨날/i,
    /我恨你|闭嘴/i,
    /你总是|你从来都不/i,
    /aku benci kamu|diam|tutup mulut/i,
    /kamu selalu|kamu nggak pernah|kamu tidak pernah/i,
    /jij bent altijd|jij doet nooit|ik haat je|hou je mond|sukkel|idioot/i,
    /du er altid|du gør aldrig|jeg hader dig|hold kæft|idiot/i,
    /ty zawsze|ty nigdy|nienawidze cie|nienawidzę cię|zamknij sie|zamknij się|idiota/i,
    /ти завжди|ти ніколи|я тебе ненавиджу|замовкни|ідіот/i,
    /ازت متنفرم|خفه شو|ساکت شو/i,
    /تو همیشه|تو هیچ.?وقت/i,
    /مجھے تم سے نفرت ہے|چپ رہو|خاموش ہو جاؤ/i,
    /تم ہمیشہ|آپ ہمیشہ|تم کبھی بھی نہیں/i,
  ];

  // Hesitation signals where à readiness nudge would skip over shame, fear, or ambivalence.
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
    /मुझे नहीं पता/i,
    /मैं अभी नहीं कर सकता|मैं अभी नहीं कर सकती/i,
    /मुझे डर लग रहा है/i,
    /मुझे शर्म आ रही है/i,
    /আমি জানি না/i,
    /আমি এখন পারছি না/i,
    /আমি ভয় পাচ্ছি/i,
    /আমার লজ্জা লাগছে/i,
    /わからない|今は無理/i,
    /怖い|恥ずかしい/i,
    /잘 모르겠어|지금은 못 하겠어/i,
    /무서워|창피해/i,
    /我不知道|我现在做不到/i,
    /我害怕|我觉得羞愧/i,
    /aku tidak tahu|aku nggak bisa sekarang|aku tidak bisa sekarang/i,
    /aku takut|aku malu/i,
    /ik weet het niet|ik kan nu niet|ik ben bang|ik schaam me/i,
    /jeg ved det ikke|jeg kan ikke lige nu|jeg er bange|jeg skammer mig/i,
    /nie wiem|nie moge teraz|nie mogę teraz|boje sie|boję się|wstydze sie|wstydzę się/i,
    /я не знаю|я зараз не можу|мені страшно|мені соромно/i,
    /نمی.?دانم|الان نمی.?توانم/i,
    /می.?ترسم|خجالت می.?کشم/i,
    /مجھے نہیں معلوم|میں ابھی نہیں کر سکتا|میں ابھی نہیں کر سکتی/i,
    /مجھے ڈر لگ رہا ہے|مجھے شرمندگی ہو رہی ہے/i,
  ];

  const clarityHits = clarityPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const escalationHits = escalationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const hesitationHits = hesitationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);

  return clarityHits >= 1 && escalationHits === 0 && hesitationHits === 0;
}

// ---- Deep-Process Detection ----
// When betrayal, shame, intimacy, séparation or deep ambivalence are present,
// the person needs more time in PRIVATE_INTAKE before distillation begins.

export const DEEP_PROCESS_PATTERNS = [
  // DE
  /\b(betrogen|betrug|fremdge(gangen|hen)|untreue)\b/i,
  /\b(schaem|scham|peinlich|schande)\b/i,
  /\b(intim|koerperlich|naehe|sexuell)\b/i,
  /\b(trennung|scheidung|gêtrennt|auseinander)\b/i,
  /\b(hin und her gerissen|ambivalent|nicht sicher ob|weiss nicht ob)\b/i,
  /\bverrat\b/i,

  // EN
  /\b(cheated|cheating|affair|unfaithful|betrayed|betrayal)\b/i,
  /\b(shame|ashamed|humiliated|embarrassed)\b/i,
  /\b(intimate|physical|closeness|sexual)\b/i,
  /\b(séparation|divorce|split up|breaking up)\b/i,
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

  // HI
  /(धोखा|बेवफाई|विश्वासघात)/i,
  /(शर्म|अपमान|बेइज्जती)/i,
  /(अंतरंग|शारीरिक|यौन)/i,
  /(अलगाव|तलाक)/i,
  /(दुविधा|पक्का नहीं|निश्चित नहीं)/i,

  // BN
  /(প্রতারণা|বিশ্বাসঘাতকতা|অবিশ্বস্ততা)/i,
  /(লজ্জা|অপমান|হেয়)/i,
  /(ঘনিষ্ঠতা|শারীরিক|যৌন)/i,
  /(বিচ্ছেদ|ডিভোর্স)/i,
  /(দ্বিধা|নিশ্চিত নই)/i,

  // JA
  /(裏切り|浮気|不倫)/i,
  /(恥|屈辱|侮辱)/i,
  /(親密|身体的|性的)/i,
  /(別居|離婚|別れ)/i,
  /(迷っている|はっきりしない)/i,

  // KO
  /(배신|외도|불륜)/i,
  /(수치심|모욕|창피)/i,
  /(친밀|신체적|성적)/i,
  /(이별|이혼|별거)/i,
  /(망설여져|확신이 없어)/i,

  // ZH
  /(背叛|出轨|不忠)/i,
  /(羞耻|羞辱|丢脸)/i,
  /(亲密|身体|性)/i,
  /(分开|离婚|分居)/i,
  /(犹豫|拿不准|不确定)/i,

  // ID
  /(pengkhianatan|selingkuh|tidak setia)/i,
  /(malu|terhina|dipermalukan)/i,
  /(intim|fisik|seksual)/i,
  /(berpisah|perceraian|cerai)/i,
  /(bimbang|ragu|tidak yakin)/i,

  // NL
  /(bedrog|vreemdgegaan|ontrouw|verraad)/i,
  /(schaamte|vernedering|beschaamd)/i,
  /(intimiteit|lichamelijk|seksueel)/i,
  /(scheiding|uit elkaar|breuk)/i,
  /(twijfel|ambivalent|ik weet niet of)/i,

  // DA
  /(utroskab|svigt|bedrag|forradt)/i,
  /(skam|ydmygelse|flov)/i,
  /(intimitet|kropslig|seksuel)/i,
  /(skilsmisse|brud|gå fra hinanden)/i,
  /(ambivalent|i tvivl|jeg ved ikke om)/i,

  // PL
  /(zdrada|niewiernosc|niewierność|oszustwo)/i,
  /(wstyd|upokorzenie|zawstydzenie)/i,
  /(intymnosc|intymność|seksualn|cialo|ciało)/i,
  /(rozstanie|rozwod|rozwód)/i,
  /(mam watpliwosci|mam wątpliwości|nie wiem czy)/i,

  // UK
  /(зрада|невірність|обман)/i,
  /(сором|приниження)/i,
  /(інтимн|сексуальн|тіло)/i,
  /(розрив|розлучення)/i,
  /(вагаюся|не знаю чи|не впевнений чи|не впевнена чи)/i,

  // FA
  /(خیانت|رابطه پنهانی|بی.?وفایی)/i,
  /(شرم|تحقیر|خجالت)/i,
  /(صمیمیت|جسمی|جنسی)/i,
  /(جدایی|طلاق|جدا زندگی کردن)/i,
  /(دو دل|مردد|مطمئن نیستم)/i,

  // UR
  /(دھوکا|بے وفائی|خیانت)/i,
  /(شرم|ذلت|رسوائی)/i,
  /(قربت|جسمانی|جنسی)/i,
  /(علیحدگی|طلاق)/i,
  /(تذبذب|یقین نہیں|پکا نہیں)/i,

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
  /\b(?:scham|sch[aä]m|peinlich|blo(?:ss|ß)gestellt|gedem[uü]tigt)\b/i,
  /\b(?:intimit[aä]t|k[oö]rper|sexuell|sexleben|k[oö]rperlich)\b/i,
  /\b(?:trennung|scheidung|ausziehen|getrennte\s*wege)\b/i,
  /\b(?:dem[uü]tigung|erniedrigung|blo(?:ss|ß)stellen)\b/i,
  // EN
  /\b(?:betrayal|cheated?|affair|infidelity)\b/i,
  /\b(?:shame|ashamed|humiliat)\b/i,
  /\b(?:intimacy|sexual|body\s*image)\b/i,
  /\b(?:séparation|divorce|moving\s*out)\b/i,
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
  // HI
  /(?:धोखा|बेवफाई|विश्वासघात)/i,
  /(?:शर्म|अपमान|बेइज्जती)/i,
  /(?:अंतरंग|यौन|शरीर)/i,
  /(?:अलगाव|तलाक|घर छोड़ना)/i,
  // BN
  /(?:প্রতারণা|বিশ্বাসঘাতকতা)/i,
  /(?:লজ্জা|অপমান|হেয়)/i,
  /(?:ঘনিষ্ঠতা|যৌনতা|শরীর)/i,
  /(?:বিচ্ছেদ|ডিভোর্স|বাড়ি ছেড়ে যাওয়া)/i,
  // JA
  /(?:裏切り|浮気|不倫)/i,
  /(?:恥|屈辱|侮辱)/i,
  /(?:親密さ|性的|身体)/i,
  /(?:別れ|離婚|家を出る)/i,
  // KO
  /(?:배신|외도|불륜)/i,
  /(?:수치심|모욕|창피)/i,
  /(?:친밀감|성적|몸)/i,
  /(?:이별|이혼|집을 나가다)/i,
  // ZH
  /(?:背叛|出轨|不忠)/i,
  /(?:羞耻|羞辱|难堪|丢脸)/i,
  /(?:亲密|性|身体)/i,
  /(?:分开|离婚|搬出去|分居)/i,
  // ID
  /(?:pengkhianatan|selingkuh|tidak setia)/i,
  /(?:malu|terhina|dipermalukan)/i,
  /(?:intim|seksual|tubuh)/i,
  /(?:berpisah|perceraian|cerai|pindah rumah)/i,
  // PL
  /(?:zdrada|niewiernosc|niewierność|romans)/i,
  /(?:wstyd|upokorzenie|zawstydzenie)/i,
  /(?:intymnosc|intymność|seksualn|cialo|ciało)/i,
  /(?:rozstanie|rozwod|rozwód|wyprowadzka)/i,
  // UK
  /(?:зрада|невірність|роман)/i,
  /(?:сором|приниження)/i,
  /(?:інтимн|сексуальн|тіло)/i,
  /(?:розрив|розлучення|виїхати з дому)/i,
  // FA
  /(?:خیانت|بی.?وفایی|رابطه پنهانی)/i,
  /(?:شرم|تحقیر|خجالت)/i,
  /(?:صمیمیت|جنسی|بدن)/i,
  /(?:جدایی|طلاق|ترک خانه)/i,
  // UR
  /(?:دھوکا|خیانت|بے وفائی)/i,
  /(?:شرم|ذلت|رسوائی)/i,
  /(?:قربت|جنسی|جسم)/i,
  /(?:علیحدگی|طلاق|گھر چھوڑنا)/i,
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
  memoryContext?: MemoryContext | null;
}

export function buildSingleLanguagePrompt(input: SingleLanguagePromptInput): {
  prompt: string;
  effectiveMode: MediationMode;
  structureSurfaced: boolean;
} {
  // R6: Build memory overlay — appended to the final prompt below
  const memoryOverlay = buildMemoryOverlay(input.language, input.memoryContext ?? null);

  const result = buildSingleLanguagePromptCore(input);

  // R6: Append memory overlay to the assembled prompt (outside sealed prompt blocks)
  if (memoryOverlay) {
    return { ...result, prompt: result.prompt + memoryOverlay };
  }
  return result;
}

function buildSingleLanguagePromptCore(input: SingleLanguagePromptInput): {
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
      prompt: buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate, {
        ...(bridgeOptions ?? {}),
        relationshipType,
      }),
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
  relationshipType: RelationshipType;
  sharedMessageCount: number;
  lastModeWasDeescalate: boolean;
  bridgeOptions?: SharedBridgePromptOptions;
}

export function buildBilingualPrompts(input: BilingualPromptInput): { promptCurrent: string; promptOther: string } {
  const { mode, languageCurrent, languageOther, relationshipType, sharedMessageCount, lastModeWasDeescalate, bridgeOptions } = input;

  if (mode === 'DEESCALATE_REWRITE') {
    return {
      promptCurrent: buildBilingualDeescalatePrompt(languageCurrent, languageCurrent),
      promptOther: buildBilingualDeescalatePrompt(languageOther, languageCurrent),
    };
  }

  return {
    promptCurrent: buildBilingualSharedBridgePrompt(languageCurrent, languageOther, sharedMessageCount, lastModeWasDeescalate, {
      ...(bridgeOptions ?? {}),
      relationshipType,
    }),
    promptOther: buildBilingualSharedBridgePrompt(languageOther, languageCurrent, sharedMessageCount, lastModeWasDeescalate, {
      ...(bridgeOptions ?? {}),
      relationshipType,
    }),
  };
}

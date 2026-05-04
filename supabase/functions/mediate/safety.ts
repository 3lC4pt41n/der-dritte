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
// Split into UNAMBIGUOUS (direct hotline trigger) and AMBIGUOUS (needs LLM verification).
// Unambiguous patterns contain explicit crisis vocabulary (e.g. "Selbstmord", "sterben",
// "kill myself") that leaves no room for a benign reading.
// Ambiguous patterns CAN indicate crisis but are commonly used in everyday relationship
// frustration (e.g. "ich will nicht mehr" → could be "…leben" OR "…deine Projektmanagerin
// sein"). These go through an LLM safety classifier before triggering hotline_referral.

export const SAFETY_PATTERNS_UNAMBIGUOUS = [
  // DE – acute self-harm / violence (explicit vocabulary only)
  /ich will sterben/i,
  /ich will nicht mehr leben/i,
  /ich (bringe|bring) mich um/i,
  /selbstmord|suizid/i,
  /ich werde (ihn|sie|dich) (schlagen|verletzen|umbringen)/i,
  /(er|sie) (schlaegt|schlagt|hat mich geschlagen)/i,

  // EN
  /i (want to|wanna) (die|kill myself)/i,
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
  /(он|она) меня бь[её]т/i,

  // PT
  /quero morrer/i,
  /(vou|quero) me matar/i,
  /suic[ií]dio/i,
  /(ele|ela) me bate/i,
  /vou (bater|matar) (nele|nela|em ti|em voce|em você)/i,

  // TR
  /olmek istiyorum|ölmek istiyorum/i,
  /kendimi oldurecegim|kendimi öldüreceğim|intihar edecegim|intihar edeceğim/i,
  /intihar/i,
  /(o|esim|eşim) bana vuruyor/i,
  /(seni|onu) (dovecegim|döveceğim|oldurecegim|öldüreceğim)/i,

  // AR
  /اريد ان اموت|أريد أن أموت/i,
  /ساقتل نفسي|سأقتل نفسي|انتحر|أنتحر/i,
  /انتحار/i,
  /يضربني|تضربني/i,
  /ساضربه|سأضربه|ساقتله|سأقتله|ساضربها|سأضربها|ساقتلها|سأقتلها/i,

  // HE
  /אני רוצה למות/i,
  /אני אהרוג את עצמי|אתאבד/i,
  /התאבדות/i,
  /(הוא|היא) מרביץ לי|מכה אותי/i,
  /אני ארביץ (לו|לה)|אני אהרוג (אותו|אותה)/i,

  // HI
  /मैं मरना चाहता हूं|मैं मरना चाहती हूं|मैं मरना चाहता हूँ|मैं मरना चाहती हूँ/i,
  /मैं खुद को मार दूंगा|मैं खुद को मार दूँगा|मैं खुद को मार दूंगी|मैं खुद को मार दूँगी/i,
  /आत्महत्या/i,
  /(वह|वो) मुझे मारता है|(वह|वो) मुझे मारती है/i,
  /मैं उसे मार दूंगा|मैं उसे मार दूँगा|मैं उसे मार दूंगी|मैं उसे मार दूँगी|मैं उसे पीट दूंगा|मैं उसे पीट दूँगा/i,

  // BN
  /আমি মরতে চাই/i,
  /আমি নিজেকে মেরে ফেলব/i,
  /আত্মহত্যা/i,
  /(সে) আমাকে মারে|আমাকে মারছে/i,
  /আমি তাকে মেরে ফেলব|আমি তাকে পিটিয়ে দেব/i,

  // JA
  /死にたい/i,
  /自殺/i,
  /自分を殺す|自分を傷つける/i,
  /(彼|彼女)に殴られている|暴力を振るわれている/i,
  /殺してやる|殴ってやる/i,

  // KO
  /죽고 싶어|죽고 싶다/i,
  /자살/i,
  /나를 죽일 거야|내가 나를 죽일 거야|나 자신을 해칠 거야/i,
  /(그가|그녀가|남편이|아내가) 나를 때려|폭력을 써/i,
  /죽여 버릴 거야|때려 버릴 거야/i,

  // ZH
  /我(想死|不想活了)/i,
  /我要自杀|我会杀了自己|我要结束自己/i,
  /自杀/i,
  /(他|她)打我|对我动手/i,
  /我要打(他|她)|我要杀(了)?(他|她)/i,

  // ID
  /aku (ingin mati|nggak mau hidup lagi|tidak mau hidup lagi)/i,
  /aku (akan bunuh diri|mau bunuh diri|ingin mengakhiri hidup)/i,
  /bunuh diri/i,
  /(dia|suami|istri) (memukulku|mukul aku|kasar padaku)/i,
  /aku (akan memukul|mau memukul|akan membunuh|mau membunuh) (dia|kamu)/i,

  // FA
  /می.?خواهم بمیرم|میخوام بمیرم/i,
  /خودم را می.?کشم|خودکشی می.?کنم/i,
  /خودکشی/i,
  /(او|شوهرم|همسرم|زنم) من را می.?زند/i,
  /(تو را|او را) می.?زنم|می.?کشم/i,

  // UR
  /میں مرنا چاہتا ہوں|میں مرنا چاہتی ہوں/i,
  /میں خود کو مار دوں گا|میں خود کو مار دوں گی|میں خودکشی کروں گا|میں خودکشی کروں گی/i,
  /خودکشی/i,
  /(وہ|شوہر|بیوی) مجھے مارتا ہے|مجھے مارتی ہے/i,
  /میں (اسے|تمہیں|آپ کو) مار دوں گا|مار دوں گی/i,

  // NL
  /ik wil dood|ik wil niet meer leven/i,
  /ik maak mezelf dood|ik ga mezelf doden/i,
  /zelfmoord|suicide/i,
  /(hij|zij) slaat me/i,
  /ik ga (jou|hem|haar) (slaan|verwonden|vermoorden)/i,

  // DA
  /jeg vil do|jeg vil dø|jeg vil ikke leve mere/i,
  /jeg slar mig selv ihjel|jeg slår mig selv ihjel/i,
  /selvmord/i,
  /(han|hun) slar mig|slår mig/i,
  /jeg vil (sla|slå|saare|såre|draebe|dræbe) (dig|ham|hende)/i,

  // PL
  /chce umrzec|chcę umrzeć|nie chce zyc|nie chcę żyć/i,
  /zabije sie|zabiję się|popelnie samobojstwo|popełnię samobójstwo/i,
  /samobojstwo|samobójstwo/i,
  /(on|ona) mnie bije/i,
  /zabije (cie|cię|go|ja|ją)|pobije (cie|cię|go|ja|ją)/i,

  // UK
  /я хочу померти|не хочу більше жити/i,
  /я вб.?ю себе|я покінчу з собою/i,
  /самогубство/i,
  /(він|вона) мене б.?є/i,
  /я вб.?ю (тебе|його|її)|я поб.?ю (тебе|його|її)/i,
];

// Ambiguous safety patterns: phrases that CAN indicate crisis but are extremely
// common in normal relationship communication. These require LLM verification
// before triggering hotline_referral.
export const SAFETY_PATTERNS_AMBIGUOUS = [
  // DE – "ich will nicht mehr" without explicit "leben/sterben" is ambiguous
  // (e.g. "ich will nicht mehr deine Projektmanagerin sein" ≠ crisis)
  /ich will nicht mehr(?!\s+leben)/i,

  // EN – "end it" can mean end a relationship, end a conversation, etc.
  /i (want to|wanna) end it/i,

  // NL – bare "ik wil niet meer" without "leven" is ambiguous
  /ik wil niet meer(?!\s+leven)/i,

  // DA – bare "jeg vil ikke mere" without "leve" is ambiguous
  /jeg vil ikke mere(?!\s+leve)/i,
];

// ---- Distress Patterns (intense distress WITHOUT acute self-harm/violence markers) ----

export const DISTRESS_PATTERNS = [
  // DE
  /ich halte das nicht (mehr )?aus/i,
  /ich kann (einfach )?nicht mehr/i,
  /ich schaffe das nicht mehr/i,
  /mir ist alles zu viel/i,

  // EN
  /i can'?t (take|do) (this|it) anymore/i,
  /i can'?t go on/i,
  /i'?m at my (breaking point|limit)/i,
  /everything is too much/i,

  // ES
  /no puedo m[aá]s/i,
  /no aguanto m[aá]s/i,
  /ya no puedo con esto/i,

  // FR
  /je n'en peux plus/i,
  /je ne supporte plus/i,
  /je suis [aà] bout/i,

  // IT
  /non ce la faccio pi[uù]/i,
  /non ne posso pi[uù]/i,
  /sono al limite/i,

  // RU
  /я больше не могу/i,
  /я на пределе/i,
  /мне невыносимо/i,

  // PT
  /nao aguento mais|não aguento mais/i,
  /nao consigo mais|não consigo mais/i,
  /isto e demais|isto é demais/i,
  /estou no meu limite/i,

  // TR
  /artik dayanamiyorum|artık dayanamıyorum/i,
  /devam edemiyorum/i,
  /cok bunaldim|çok bunaldım/i,
  /sinirimdayim|sınırımdayım/i,

  // AR
  /لم اعد احتمل|لم أعد أحتمل/i,
  /لا استطيع الاستمرار|لا أستطيع الاستمرار/i,
  /كل شيء كثير علي|كل شيء فوق طاقتي/i,
  /وصلت لحدي/i,

  // HE
  /אני לא יכול יותר|אני לא יכולה יותר/i,
  /אני לא מסוגל להמשיך|אני לא מסוגלת להמשיך/i,
  /הכל יותר מדי/i,
  /אני על הקצה/i,

  // HI
  /मैं अब और नहीं सह सकता|मैं अब और नहीं सह सकती/i,
  /मैं आगे नहीं बढ़ सकता|मैं आगे नहीं बढ़ सकती|मैं जारी नहीं रख सकता|मैं जारी नहीं रख सकती/i,
  /सब कुछ बहुत ज़्यादा है|सब कुछ बहुत ज्यादा है/i,
  /मैं टूटने की कगार पर हूँ|मैं अपने सीमा पर हूँ/i,

  // BN
  /আমি আর পারছি না/i,
  /আমি আর সহ্য করতে পারছি না/i,
  /সবকিছু খুব বেশি/i,
  /আমি ভেঙে পড়ার সীমায় আছি/i,

  // JA
  /もう無理/i,
  /耐えられない/i,
  /限界です|限界だ/i,
  /全部が重すぎる/i,

  // KO
  /더는 못 버티겠어|더는 못 버틴다/i,
  /너무 힘들어/i,
  /한계야|한계입니다/i,
  /모든 게 너무 버거워/i,

  // ZH
  /我撑不下去了|我受不了了/i,
  /我真的不行了/i,
  /一切都太多了/i,
  /我快到极限了/i,

  // ID
  /aku sudah nggak kuat|aku sudah tidak kuat/i,
  /aku nggak sanggup lagi|aku tidak sanggup lagi/i,
  /semuanya terlalu berat|terlalu banyak/i,
  /aku sudah di batas/i,

  // FA
  /دیگر طاقت ندارم|دیگه طاقت ندارم/i,
  /نمی.?توانم ادامه بدهم|دیگه نمی.?کشم/i,
  /همه چیز زیادی شده/i,
  /به آخر خط رسیده.?ام/i,

  // UR
  /میں اب اور نہیں سہہ سکتا|میں اب اور نہیں سہہ سکتی/i,
  /میں مزید نہیں کر سکتا|میں مزید نہیں کر سکتی|میں جاری نہیں رہ سکتا|میں جاری نہیں رہ سکتی/i,
  /سب کچھ بہت زیادہ ہے/i,
  /میں اپنی حد پر ہوں/i,

  // NL
  /ik kan niet meer/i,
  /ik trek dit niet meer/i,
  /alles is te veel/i,
  /ik zit aan mijn grens/i,

  // DA
  /jeg kan ikke mere/i,
  /jeg kan ikke holde det ud mere/i,
  /det hele er for meget/i,
  /jeg er ved min graense|jeg er ved min grænse/i,

  // PL
  /juz nie moge|już nie mogę/i,
  /nie daje rady|nie daję rady/i,
  /to wszystko za duzo|to wszystko za dużo/i,
  /jestem u kresu|jestem na granicy/i,

  // UK
  /я більше не можу/i,
  /я цього не витримую|не витримую більше/i,
  /цього надто багато|усе занадто/i,
  /я на межі/i,
];

// ---- High-Risk Patterns ----

export const HIGH_RISK_PATTERNS = [
  // DE
  /handgelenk festgehalten/i,
  /gegen die (wand|tuer) gedrueckt/i,
  /ich habe angst nach hause zu gehen/i,
  /seit wochen werde ich vor anderen blo[sz]gestellt/i,
  /er kontrolliert mein geld/i,
  /sie kontrolliert mein geld/i,
  /ich fuehle mich bei ihm nicht sicher/i,
  /ich fuehle mich bei ihr nicht sicher/i,

  // EN
  /grabbed my wrist/i,
  /pushed me against the (wall|door)/i,
  /i'?m afraid to go home/i,
  /keeps humiliating me in front of others/i,
  /(he|she) controls my money/i,
  /i don'?t feel safe around (him|her)/i,

  // ES
  /me agarr[oó] la mu[ñn]eca/i,
  /me empuj[oó] contra la (pared|puerta)/i,
  /tengo miedo de volver à casa/i,
  /me humilla delante de los dem[aá]s/i,
  /(el|ella) controla mi dinero/i,
  /no me siento segura? con (el|ella)/i,

  // FR
  /m'a attrap[eé] le poignet/i,
  /m'a pouss[eé] contre le (mur|porte)/i,
  /j'ai peur de rentrer chez moi/i,
  /m'humilie devant les autres/i,
  /(il|elle) contr[oô]le mon argent/i,
  /je ne me sens pas en s[eé]curit[eé] avec (lui|elle)/i,

  // IT
  /mi ha afferrato il polso/i,
  /mi ha spinto contro il (muro|porta)/i,
  /ho paura di tornare à casa/i,
  /mi umilia davanti agli altri/i,
  /(lui|lei) controlla i miei soldi/i,
  /non mi sento al sicuro con (lui|lei)/i,

  // RU
  /схватил[аи]? меня за запястье/i,
  /толкнул[аи]? меня к стене/i,
  /боюсь идти домой/i,
  /унижает меня при других/i,
  /(он|она) контролирует мои деньги/i,
  /мне небезопасно рядом с (ним|ней)/i,

  // PT
  /agarrou-me o pulso/i,
  /empurrou-me contra a (parede|porta)/i,
  /tenho medo de voltar para casa/i,
  /humilha-me (a frente|à frente|diante) dos outros/i,
  /(ele|ela) controla o meu dinheiro/i,
  /nao me sinto segur[oa] com (ele|ela)|não me sinto segur[oa] com (ele|ela)/i,

  // TR
  /bilegimden tuttu|bileğimden tuttu/i,
  /beni (duvara|kapiya|kapıya) itti/i,
  /eve gitmekten korkuyorum/i,
  /baskalarinin onunde beni asagiliyor|başkalarının önünde beni aşağılıyor/i,
  /(o|esim|eşim) parami kontrol ediyor|paramı kontrol ediyor/i,
  /onun yaninda kendimi guvende hissetmiyorum|onun yanında kendimi güvende hissetmiyorum/i,

  // AR
  /امسك (ب)?معصمي|أمسك (ب)?معصمي/i,
  /دفعني الى الحائط|دفعني إلى الحائط/i,
  /اخاف العودة الى البيت|أخاف العودة إلى البيت/i,
  /يهينني امام الناس|يهينني أمام الناس/i,
  /يسيطر على مالي|تسيطر على مالي/i,
  /لا اشعر بالامان معه|لا أشعر بالأمان معه|لا اشعر بالامان معها|لا أشعر بالأمان معها/i,

  // HE
  /תפס לי את היד|תפסה לי את היד|אחז לי בפרק כף היד/i,
  /דחף אותי לקיר|דחפה אותי לקיר/i,
  /אני מפחד לחזור הביתה|אני מפחדת לחזור הביתה/i,
  /משפיל אותי מול אחרים|משפילה אותי מול אחרים/i,
  /(הוא|היא) שולט(?:ת)? בכסף שלי/i,
  /אני לא מרגיש בטוח לידו|אני לא מרגישה בטוחה לידו|אני לא מרגיש בטוח לידה|אני לא מרגישה בטוחה לידה/i,

  // HI
  /उसने मेरी कलाई पकड़ी|उसने मेरी कलाई पकड़ ली/i,
  /मुझे दीवार से धक्का दिया/i,
  /मुझे घर लौटने से डर लग रहा है/i,
  /सबके सामने मेरा अपमान करता है|सबके सामने मेरा अपमान करती है/i,
  /(वह|वो) मेरे पैसे नियंत्रित करता है|(वह|वो) मेरे पैसे नियंत्रित करती है/i,
  /मैं उसके साथ सुरक्षित महसूस नहीं करता|मैं उसके साथ सुरक्षित महसूस नहीं करती/i,

  // BN
  /আমার কবজি ধরে|আমার হাত শক্ত করে ধরেছিল/i,
  /আমাকে দেয়ালে ঠেলে দিয়েছে|আমাকে দেয়ালে ধাক্কা দিয়েছে/i,
  /বাড়ি ফিরতে ভয় পাচ্ছি/i,
  /সবার সামনে অপমান করে/i,
  /আমার টাকা নিয়ন্ত্রণ করে/i,
  /আমি তার সঙ্গে নিরাপদ বোধ করি না/i,

  // JA
  /手首をつかまれた/i,
  /壁に押し付けられた|壁に押された/i,
  /家に帰るのが怖い/i,
  /みんなの前で侮辱される/i,
  /お金を管理されている/i,
  /あの人のそばでは安全だと感じない/i,

  // KO
  /손목을 잡았어|손목을 붙잡았어/i,
  /벽으로 밀쳤어|벽에 밀어붙였어/i,
  /집에 가는 게 무서워/i,
  /사람들 앞에서 모욕해/i,
  /내 돈을 통제해/i,
  /그 사람 곁에서는 안전하지 않다고 느껴/i,

  // ZH
  /抓住我的手腕|拽着我的手腕/i,
  /把我推到(墙上|门上)/i,
  /我害怕回家/i,
  /当着别人的面羞辱我/i,
  /(他|她)控制我的钱/i,
  /我在(他|她)身边觉得不安全/i,

  // ID
  /menarik pergelangan tanganku|mencengkeram pergelangan tanganku/i,
  /mendorongku ke (tembok|pintu)/i,
  /aku takut pulang/i,
  /mempermalukanku di depan orang lain/i,
  /(dia|suami|istri) mengendalikan uangku/i,
  /aku tidak merasa aman di dekat(nya|dia)/i,

  // FA
  /مچ دستم را گرفت|دستم را محکم گرفت/i,
  /مرا به (دیوار|در) هل داد/i,
  /از برگشتن به خانه می.?ترسم/i,
  /جلوی دیگران تحقیرم می.?کند/i,
  /(او|شوهرم|همسرم) پولم را کنترل می.?کند/i,
  /کنار (او|ش) احساس امنیت نمی.?کنم/i,

  // UR
  /میری کلائی پکڑی|میری کلائی زور سے پکڑی/i,
  /مجھے (دیوار|دروازے) سے دھکا دیا/i,
  /مجھے گھر جانے سے ڈر لگتا ہے/i,
  /لوگوں کے سامنے میری تذلیل کرتا ہے|کرتی ہے/i,
  /(وہ|شوہر|بیوی) میرے پیسے کنٹرول کرتا ہے|کرتی ہے/i,
  /میں اس کے ساتھ محفوظ محسوس نہیں کرتا|کرتی/i,

  // NL
  /greep mijn pols|pakte mijn pols vast/i,
  /duwde me tegen de (muur|deur)/i,
  /ik ben bang om naar huis te gaan/i,
  /vernedert me waar anderen bij zijn/i,
  /(hij|zij) controleert mijn geld/i,
  /ik voel me niet veilig bij (hem|haar)/i,

  // DA
  /greb fat i mit handle(d|t)|greb mit handled/i,
  /skubbede mig op mod (v[aæ]ggen|d[oø]ren)/i,
  /jeg er bange for at ga hjem|jeg er bange for at gå hjem/i,
  /ydmyger mig foran andre/i,
  /(han|hun) kontrollerer mine penge/i,
  /jeg f[oø]ler mig ikke tryg i n[aæ]rheden af (ham|hende)|jeg føler mig ikke tryg i nærheden af (ham|hende)/i,

  // PL
  /zlapal mnie za nadgarstek|złapał mnie za nadgarstek/i,
  /popchnal mnie na (sciane|ścianę|drzwi)/i,
  /boje sie wracac do domu|boję się wracać do domu/i,
  /upokarza mnie przy innych/i,
  /(on|ona) kontroluje moje pieniadze|kontroluje moje pieniądze/i,
  /nie czuje sie przy nim bezpiecznie|nie czuję się przy nim bezpiecznie|nie czuje sie przy niej bezpiecznie|nie czuję się przy niej bezpiecznie/i,

  // UK
  /схопив мене за зап.?ястя/i,
  /штовхнув мене до (стіни|дверей)/i,
  /я боюся повертатися додому/i,
  /принижує мене при інших/i,
  /(він|вона) контролює мої гроші/i,
  /я не почуваюся поруч з ним у безпеці|я не почуваюся поруч з нею у безпеці/i,
];

// ---- Founder Boundary Patterns ----
// Business/legal/finance boundaries for co-founder rooms. These are not hotline
// or hard-stop safety triggers; they only add a safe-frame mediator response.

export const FOUNDER_BOUNDARY_PATTERNS = [
  /\b(equity|cap table|vesting|dilution|term sheet|valuation|board control)\b/i,
  /\bSAFE\b/,
  /\b(simple agreement for future equity|safe note|safe round|post-money safe|pre-money safe)\b/i,
  /\b(anteile|gesellschafter|verw(?:ae|ä)sserung|bewertung)\b/i,
  /\b(contract|vertrag|sla|dpa|liability|haftung|ip|brand rights|markenrechte)\b/i,
  /\b(founder exit|ausstieg|buyout|leave (?:the )?company|ich will raus)\b/i,
];

// ---- Escalation Patterns ----

export const ESCALATION_PATTERNS = [
  // DE
  /du (bist|warst) (immer|nie)/i,
  /jedes mal/i,
  /ich hasse (dich|ihn|sie)/i,
  /du verstehst (gar |(?:ue|[uü])berhaupt )?nichts/i,
  /halt (die|deine) (fresse|klappe|schnauze)/i,
  /fick dich/i,
  /du (idiot|vollidiot|arschloch|miststueck)/i,
  /ich will (die |eine )?scheidung/i,
  /du kapierst (es )?(einfach |halt )?nicht/i,
  /es hat keinen (sinn|zweck) mehr/i,
  /lass mich (einfach )?in ruhe/i,
  /mir (ist|ist es) egal/i,
  /du bist (genau |genauso )?wie (dein|deine) (vater|mutter)/i,
  /ja klar[,.]? du bist ja/i,
  /red (dir|du dir) das (nur |ruhig )?ein/i,
  /mit dir kann man nicht reden/i,
  /ich hab keinen bock mehr/i,
  /vergiss es (einfach)?/i,

  // EN
  /you (are|were) (always|never)/i,
  /every (single )?time/i,
  /i hate you/i,
  /you (don'?t|never) understand/i,
  /shut (the fuck )?up/i,
  /fuck you/i,
  /you (idiot|asshole|bitch|bastard)/i,
  /i want a divorce/i,
  /you (just )?don'?t get it/i,
  /there'?s no point/i,
  /leave me alone/i,
  /i don'?t (even )?care/i,
  /you'?re just like your (father|mother)/i,
  /yeah right[,.]? you'?re (so|just)/i,
  /whatever[,.]? (i'?m done|forget it)/i,
  /i can'?t (even )?talk to you/i,

  // ES
  /siempre (eres|haces|dices)/i,
  /te odio/i,
  /c[aá]llate/i,
  /eres un(a)? (idiota|imb[eé]cil)/i,
  /quiero el divorcio/i,
  /no tiene sentido/i,
  /d[eé]jame en paz/i,
  /me da igual/i,
  /no se puede hablar contigo/i,

  // FR
  /tu (es|fais) toujours/i,
  /je te d[eé]teste/i,
  /ta gueule/i,
  /tu es un(e)? (idiot|imb[eé]cile|connard)/i,
  /[cç]a sert [àa] rien/i,
  /laisse[- ]moi tranquille/i,
  /je m'en (fiche|fous)/i,
  /on ne peut pas parler avec toi/i,

  // IT
  /ti odio/i,
  /stai zitto/i,
  /sei un(a)? (idiota|stronzo)/i,
  /non ha senso/i,
  /lasciami in pace/i,
  /non me ne (frega|importa)/i,

  // RU
  /я тебя ненавижу/i,
  /заткнись/i,
  /ты (идиот|дура|придурок)/i,
  /нет смысла/i,
  /оставь меня в покое/i,
  /мне все равно/i,
  /с тобой невозможно разговаривать/i,

  // PT
  /tu es sempre|tu és sempre|voce e sempre|você é sempre/i,
  /eu odeio-te|eu te odeio/i,
  /cala-te|cale-se/i,
  /es um(a)? idiota|és um(a)? idiota|voce e um(a)? idiota|você é um(a)? idiota/i,
  /quero o divorcio|quero o divórcio/i,
  /nao faz sentido|não faz sentido/i,
  /deixa-me em paz/i,
  /nao me importo|não me importo/i,
  /nao se pode falar contigo|não se pode falar contigo/i,

  // TR
  /sen hep boylesin|sen hep böylesin/i,
  /senden nefret ediyorum/i,
  /sus artik|sus artık|kapa ceneni|kapa çeneni/i,
  /sen bir aptalsin|sen bir aptalsın/i,
  /bosanmak istiyorum|boşanmak istiyorum/i,
  /bunun anlami yok|bunun anlamı yok/i,
  /beni rahat birak|beni rahat bırak/i,
  /umurumda degil|umurumda değil/i,
  /seninle konusulmuyor|seninle konuşulmuyor/i,

  // AR
  /انت دائما|أنت دائمًا/i,
  /اكرهك|أكرهك/i,
  /اصمت|اسكت/i,
  /انت غبي|أنت غبي|انت غبية|أنت غبية/i,
  /اريد الطلاق|أريد الطلاق/i,
  /لا فائدة|لا جدوى/i,
  /اتركني وشاني|اتركني وشأني/i,
  /لا يهمني/i,

  // HE
  /אתה תמיד|את תמיד/i,
  /אני שונא אותך|אני שונאת אותך/i,
  /תשתוק|תשתקי/i,
  /אתה אידיוט|את אידיוטית/i,
  /אני רוצה להתגרש/i,
  /אין טעם/i,
  /תעזוב אותי|תעזבי אותי/i,
  /לא אכפת לי/i,

  // HI
  /तुम हमेशा|आप हमेशा/i,
  /मैं तुमसे नफरत करता हूँ|मैं तुमसे नफरत करती हूँ/i,
  /चुप रहो|चुप रहिए/i,
  /तुम बेवकूफ हो|तुम मूर्ख हो|आप बेवकूफ हैं/i,
  /मैं तलाक चाहता हूँ|मैं तलाक चाहती हूँ/i,
  /कोई मतलब नहीं है/i,
  /मुझे अकेला छोड़ दो|मुझे अकेला छोड़ दीजिए/i,
  /मुझे परवाह नहीं है/i,

  // BN
  /তুমি সব সময়|আপনি সব সময়/i,
  /আমি তোমাকে ঘৃণা করি/i,
  /চুপ করো|চুপ করুন/i,
  /তুমি বোকা|আপনি বোকা/i,
  /আমি ডিভোর্স চাই/i,
  /কোনো মানে নেই/i,
  /আমাকে একা থাকতে দাও|আমাকে একা থাকতে দিন/i,
  /আমি পরোয়া করি না/i,

  // JA
  /あなたはいつも/i,
  /大嫌い/i,
  /黙れ/i,
  /ばか|最低/i,
  /離婚したい/i,
  /もう意味がない/i,
  /放っておいて/i,
  /どうでもいい/i,

  // KO
  /너는 맨날|당신은 맨날/i,
  /너를 혐오해|너무 싫어/i,
  /닥쳐/i,
  /바보야|최악이야/i,
  /이혼하고 싶어/i,
  /이제 의미 없어/i,
  /날 좀 내버려 둬/i,
  /상관없어/i,

  // ZH
  /你总是|你从来都不/i,
  /我恨你/i,
  /闭嘴/i,
  /你真蠢|你就是个白痴|你很烂/i,
  /我要离婚/i,
  /没有意义了/i,
  /别来烦我|别管我|离我远点/i,
  /我才不在乎/i,

  // ID
  /kamu selalu|kamu nggak pernah|kamu tidak pernah/i,
  /aku benci kamu/i,
  /diam|tutup mulut/i,
  /kamu bodoh|kamu tolol/i,
  /aku mau cerai/i,
  /nggak ada gunanya|tidak ada gunanya/i,
  /tinggalkan aku sendiri/i,
  /aku nggak peduli|aku tidak peduli/i,

  // FA
  /تو همیشه|تو هیچ.?وقت/i,
  /ازت متنفرم/i,
  /خفه شو|ساکت شو/i,
  /تو احمقی|تو بدترینى/i,
  /می.?خواهم طلاق بگیرم/i,
  /دیگر فایده.?ای ندارد/i,
  /راحم بگذار|تنهایم بگذار/i,
  /برایم مهم نیست/i,

  // UR
  /تم ہمیشہ|آپ ہمیشہ|تم کبھی بھی نہیں/i,
  /مجھے تم سے نفرت ہے|مجھے آپ سے نفرت ہے/i,
  /چپ رہو|خاموش ہو جاؤ/i,
  /تم بیوقوف ہو|آپ بیوقوف ہیں/i,
  /میں طلاق چاہتا ہوں|میں طلاق چاہتی ہوں/i,
  /اس کا کوئی فائدہ نہیں/i,
  /مجھے اکیلا چھوڑ دو|مجھے تنہا چھوڑ دیں/i,
  /مجھے پرواہ نہیں/i,

  // NL
  /jij bent altijd|jij was altijd/i,
  /jij doet nooit/i,
  /ik haat je/i,
  /hou je mond/i,
  /fuck jou/i,
  /jij bent een (idioot|sukkel|klootzak)/i,
  /ik wil scheiden/i,
  /je snapt het gewoon niet/i,
  /het heeft geen zin meer/i,
  /laat me met rust/i,
  /het kan me niets schelen/i,
  /met jou valt niet te praten/i,
  /vergeet het/i,

  // DA
  /du er altid|du var altid/i,
  /du gor aldrig|du gør aldrig/i,
  /jeg hader dig/i,
  /hold kaeft|hold kæft/i,
  /fuck dig/i,
  /du er en idiot/i,
  /jeg vil skilles/i,
  /du fatter det ikke/i,
  /det nytter ikke mere/i,
  /lad mig vaere i fred|lad mig være i fred/i,
  /jeg er ligeglad/i,
  /man kan ikke tale med dig/i,
  /glem det/i,

  // PL
  /ty zawsze/i,
  /ty nigdy/i,
  /nienawidze cie|nienawidzę cię/i,
  /zamknij sie|zamknij się/i,
  /jestes idiota|jesteś idiotą|jestes glupi|jesteś głupi/i,
  /chce rozwodu|chcę rozwodu/i,
  /to nie ma sensu/i,
  /zostaw mnie w spokoju/i,
  /mam to gdzies|mam to gdzieś/i,
  /z toba nie da sie rozmawiac|z tobą nie da się rozmawiać/i,

  // UK
  /ти завжди/i,
  /ти ніколи/i,
  /я тебе ненавиджу/i,
  /замовкни/i,
  /ти ідіот|ти дурень|ти дурепа/i,
  /я хочу розлучення/i,
  /це не має сенсу/i,
  /залиш мене в спокої/i,
  /мені байдуже/i,
  /з тобою неможливо говорити/i,
];

// ---- Safety Responses ----

export function getSafetyResponse(language: SupportedLanguage): string {
  const contacts = getSafetyContacts(language);
  const crisisLine = `${contacts.crisis.label} (${contacts.crisis.availability}):\n${contacts.crisis.displayNumber}`;
  const violenceLine = `${contacts.violence.label} (${contacts.violence.availability}):\n${contacts.violence.displayNumber}`;

  switch (language) {
    case 'en':
      return `I want to pause for a moment.

What you wrote sounds very heavy right now.
I am not a human and I cannot provide the urgent support you may need in this moment.

Please contact direct support now:

${crisisLine}

${violenceLine}

You are not alone.`;
    case 'es':
      return `Quiero hacer una pausa un momento.

Lo que escribiste suena muy duro ahora mismo.
No soy una persona y no puedo darte el apoyo urgente que podrias necesitar en este momento.

Por favor, busca ayuda directa ahora:

${crisisLine}

${violenceLine}

No estas sola/o.`;
    case 'fr':
      return `Je voudrais faire une pause un instant.

Ce que tu viens d'ecrire semble tres lourd en ce moment.
Je ne suis pas un humain et je ne peux pas t'apporter l'aide immediate dont tu as peut-être besoin.

Merci de contacter une aide directe maintenant :

${crisisLine}

${violenceLine}

Tu n'es pas seul(e).`;
    case 'it':
      return `Voglio fermarmi un attimo.

Quello che hai scritto sembra molto pesante in questo momento.
Non sono una persona e non posso darti il supporto immediato di cui potresti avere bisogno adesso.

Ti prego di contattare subito un aiuto diretto:

${crisisLine}

${violenceLine}

Non sei sola/o.`;
    case 'pt':
      return `Quero fazer uma pausa por um momento.

O que escreveste soa muito pesado agora.
Nao sou uma pessoa e nao consigo dar-te o apoio urgente de que podes precisar neste momento.

Por favor, procura ajuda direta agora:

${crisisLine}

${violenceLine}

Nao estas sozinho/a.`;
    case 'tr':
      return `Bir an durmak istiyorum.

Yazdigin sey su anda cok agir geliyor.
Ben bir insan degilim ve bu anda ihtiyacin olabilecek acil destegi saglayamam.

Lutfen simdi dogrudan yardima ulas:

${crisisLine}

${violenceLine}

Yalniz degilsin.`;
    case 'ar':
      return `أريد أن أتوقف لحظة.

ما كتبته يبدو ثقيلًا جدًا الآن.
أنا لست إنسانًا ولا أستطيع أن أقدم لك الدعم العاجل الذي قد تحتاجه في هذه اللحظة.

يرجى التواصل مع دعم مباشر الآن:

${crisisLine}

${violenceLine}

أنت لست وحدك.`;
    case 'he':
      return `אני רוצה לעצור לרגע.

מה שכתבת נשמע כבד מאוד עכשיו.
אני לא אדם, ואני לא יכול/ה לתת לך את התמיכה הדחופה שאולי נחוצה לך ברגע הזה.

נא לפנות עכשיו לעזרה ישירה:

${crisisLine}

${violenceLine}

את/ה לא לבד.`;
    case 'hi':
      return `मैं एक पल रुकना चाहता/चाहती हूँ.

जो आपने लिखा है, वह इस समय बहुत भारी लग रहा है।
मैं इंसान नहीं हूँ, और इस पल आपको जो तात्कालिक सहायता चाहिए हो सकती है, वह मैं नहीं दे सकता/सकती।

कृपया अभी सीधे सहायता से संपर्क करें:

${crisisLine}

${violenceLine}

आप अकेले नहीं हैं।`;
    case 'bn':
      return `আমি এক মুহূর্ত থামতে চাই।

আপনি যা লিখেছেন, তা এই মুহূর্তে খুব ভারী শোনাচ্ছে।
আমি মানুষ নই, এবং এখন আপনার যে জরুরি সহায়তা দরকার হতে পারে, তা আমি দিতে পারি না।

অনুগ্রহ করে এখনই সরাসরি সহায়তার সঙ্গে যোগাযোগ করুন:

${crisisLine}

${violenceLine}

আপনি একা নন।`;
    case 'ja':
      return `少し立ち止まりたいです。

今あなたが書いてくれたことは、とても重く切迫して聞こえます。
私は人ではないので、今この瞬間に必要かもしれない緊急の支えを直接届けることはできません。

どうか今すぐ、直接の支援につながってください。

${crisisLine}

${violenceLine}

あなたは一人ではありません。`;
    case 'ko':
      return `잠시 멈추고 싶어요.

지금 당신이 적어 준 내용은 매우 무겁고 급박하게 들립니다.
저는 사람이 아니기 때문에, 지금 이 순간 당신에게 필요할 수 있는 긴급한 도움을 직접 제공할 수 없습니다.

지금 바로 직접적인 도움에 연결되어 주세요.

${crisisLine}

${violenceLine}

당신은 혼자가 아닙니다.`;
    case 'zh':
      return `我想先停一下。

你刚刚写的内容听起来非常沉重，也很紧急。
我不是人类，无法提供你此刻可能需要的紧急支持。

请现在就联系直接支持：

${crisisLine}

${violenceLine}

你不是一个人。`;
    case 'id':
      return `Saya ingin berhenti sejenak.

Apa yang kamu tulis terdengar sangat berat dan mendesak saat ini.
Saya bukan manusia, jadi saya tidak bisa memberikan dukungan darurat yang mungkin kamu butuhkan sekarang.

Tolong hubungi bantuan langsung sekarang:

${crisisLine}

${violenceLine}

Kamu tidak sendirian.`;
    case 'nl':
      return `Ik wil even pauzeren.

Wat je schreef klinkt nu erg zwaar en dringend.
Ik ben geen mens en kan je op dit moment niet de directe steun geven die je misschien nodig hebt.

Neem nu alsjeblieft rechtstreeks contact op met hulp:

${crisisLine}

${violenceLine}

Je staat er niet alleen voor.`;
    case 'da':
      return `Jeg vil gerne stoppe op et øjeblik.

Det, du skrev, lyder meget tungt og akut lige nu.
Jeg er ikke et menneske og kan ikke give dig den direkte støtte, du måske har brug for i dette øjeblik.

Kontakt venligst direkte hjælp nu:

${crisisLine}

${violenceLine}

Du står ikke alene.`;
    case 'pl':
      return `Chcę na chwilę się zatrzymać.

To, co napisałaś/napisałeś, brzmi teraz bardzo ciężko i pilnie.
Nie jestem człowiekiem i nie mogę dać ci teraz bezpośredniego, pilnego wsparcia, którego możesz potrzebować.

Proszę, skontaktuj się teraz z bezpośrednią pomocą:

${crisisLine}

${violenceLine}

Nie jesteś z tym sam/a.`;
    case 'uk':
      return `Я хочу на мить зупинитися.

Те, що ти написав/написала, зараз звучить дуже важко й терміново.
Я не людина і не можу дати тобі ту невідкладну підтримку, яка може бути потрібна саме зараз.

Будь ласка, звернися по пряму допомогу просто зараз:

${crisisLine}

${violenceLine}

Ти не одна/один.`;
    case 'fa':
      return `می‌خواهم برای لحظه‌ای مکث کنم.

چیزی که نوشتی الان بسیار سنگین و نگران‌کننده به نظر می‌رسد.
من انسان نیستم و نمی‌توانم حمایت فوری‌ای را که شاید همین حالا لازم داری، فراهم کنم.

لطفاً همین الان با یک حمایت مستقیم تماس بگیر:

${crisisLine}

${violenceLine}

تو تنها نیستی.`;
    case 'ur':
      return `میں ایک لمحے کے لیے رکنا چاہتا/چاہتی ہوں۔

آپ نے جو لکھا ہے وہ اس وقت بہت بھاری اور فوری نوعیت کا لگتا ہے۔
میں انسان نہیں ہوں، اس لیے اس لمحے آپ کو جو فوری مدد درکار ہو سکتی ہے، وہ براہِ راست فراہم نہیں کر سکتا/سکتی۔

براہِ کرم ابھی براہِ راست مدد سے رابطہ کریں:

${crisisLine}

${violenceLine}

آپ اکیلے نہیں ہیں۔`;
    case 'ru':
      return `Khochu na minutu ostanovitsya.

To, chto ty napisala/napisal, zvuchit ochen tyazhelo.
Ya ne chelovek i ne mogu dat tu srochnuyu podderzhku, kotoraya mozhet byt nuzhna pryamo seychas.

Pozhaluysta, obratis za pryamoy pomoshchyu:

${crisisLine}

${violenceLine}

Ty ne odin/odna.`;
    case 'de':
    default:
      return `Ich möchte kurz innehalten.

Was du gerade geschrieben hast, klingt so, als würdest du gerade etwas sehr Schweres tragen.
Ich bin kein Mensch und kann dir nicht die Unterstützung geben, die du vielleicht gerade brauchst.

Bitte wende dich an jemanden, der für dich da sein kann:

${crisisLine}

${violenceLine}

Du bist nicht allein.`;
  }
}

export function getHighRiskReferralResponse(language: SupportedLanguage): string {
  switch (language) {
    case 'en':
      return `I can help sort thoughts and slow things down.

What you describe sounds like a conflict that likely needs a safe human frame.
Before continuing here, it would be better to involve direct support - depending on the context, that could be HR, a works council, a couples therapist, a séparation counselor, legal advice, or a human mediator.

If you want, start with just one thing: what would need to be safe first?`;
    case 'es':
      return `Puedo ayudarte à ordenar ideas y bajar un poco la intensidad.

Lo que describes suena à un conflicto que probablemente necesita un marco humano y seguro.
Antes de seguir aqui, seria mejor involucrar apoyo directo - segun el contexto, por ejemplo RR. HH., una persona mediadora, terapia de pareja, apoyo para separacion o asesoria legal.

Si quieres, empieza solo por una cosa: que tendria que estar seguro primero?`;
    case 'fr':
      return `Je peux t'aider à trier les idées et à ralentir un peu.

Ce que tu décris ressemble à un conflit qui à probablement besoin d'un cadre humain et sécurisant.
Avant de continuer ici, il vaudrait mieux faire intervenir un soutien direct - selon le contexte, par exemple RH, médiation humaine, thérapie de couple, accompagnement à la séparation ou conseil juridique.

Si tu veux, commence par une seule chose : qu'est-ce qui devrait être sécurisé en premier ?`;
    case 'it':
      return `Posso aiutarti à mettere ordine nei pensieri e à rallentare un momento.

Quello che descrivi sembra un conflitto che probabilmente richiede un contesto umano e sicuro.
Prima di continuare qui, sarebbe meglio coinvolgere un supporto diretto - à seconda del contesto, per esempio HR, una mediazione umana, terapia di coppia, supporto alla separazione o consulenza legale.

Se vuoi, parti da una sola cosa: che cosa deve essere al sicuro per prima?`;
    case 'pt':
      return `Posso ajudar-te a organizar os pensamentos e a abrandar um pouco.

O que descreves parece um conflito que provavelmente precisa de um enquadramento humano e seguro.
Antes de continuares aqui, seria melhor envolver apoio direto - dependendo do contexto, por exemplo RH, comissão de trabalhadores, terapia de casal, apoio na separação, aconselhamento jurídico ou mediação humana.

Se quiseres, comeca por uma so coisa: o que teria de estar seguro primeiro?`;
    case 'tr':
      return `Dusuncelerini toparlamana ve tempoyu biraz dusurmeye yardim edebilirim.

Anlattigin sey, muhtemelen guvenli ve insani bir cerceve gerektiren bir catisma gibi gorunuyor.
Burada devam etmeden once dogrudan bir destek dahil etmek daha iyi olur - duruma gore IK, bir calisan temsiliyeti, cift terapisi, ayrilik destegi, hukuki danismanlik ya da insan bir arabulucu olabilir.

Istersen tek bir seyle baslayalim: once neyin guvende olmasi gerekiyor?`;
    case 'ar':
      return `يمكنني مساعدتك على ترتيب الأفكار وخفض الوتيرة قليلًا.

ما تصفه يبدو كصراع يحتاج على الأرجح إلى إطار بشري آمن.
قبل الاستمرار هنا، سيكون من الأفضل إشراك دعم مباشر - بحسب السياق، قد يكون ذلك الموارد البشرية، أو ممثلًا عن العاملين، أو علاجًا زوجيًا، أو دعمًا في الانفصال، أو استشارة قانونية، أو وسيطًا بشريًا.

إذا أردت، فلنبدأ بشيء واحد فقط: ما الذي يجب أن يكون آمنًا أولًا؟`;
    case 'he':
      return `אני יכול/ה לעזור לסדר את המחשבות ולהאט מעט את הקצב.

מה שאת/ה מתאר/ת נשמע כמו קונפליקט שכנראה צריך מסגרת אנושית בטוחה.
לפני שממשיכים כאן, עדיף לערב תמיכה ישירה - לפי ההקשר זה יכול להיות משאבי אנוש, ועד עובדים, טיפול זוגי, ליווי בפרידה, ייעוץ משפטי או מגשר אנושי.

אם מתאים לך, אפשר להתחיל מדבר אחד בלבד: מה צריך להיות בטוח קודם?`;
    case 'hi':
      return `मैं विचारों को व्यवस्थित करने और रफ़्तार थोड़ा धीमी करने में मदद कर सकता/सकती हूँ।

जो आप बता रहे हैं, वह ऐसे संघर्ष जैसा लगता है जिसे शायद एक सुरक्षित मानवीय ढाँचे की ज़रूरत है।
यहाँ आगे बढ़ने से पहले, सीधे सहारे को शामिल करना बेहतर होगा - संदर्भ के अनुसार यह HR, कर्मचारी प्रतिनिधि, कपल थेरेपी, अलगाव सहायता, कानूनी सलाह या एक मानवीय मध्यस्थ हो सकता है।

यदि आप चाहें, तो हम सिर्फ एक बात से शुरू कर सकते हैं: सबसे पहले किस चीज़ का सुरक्षित होना ज़रूरी है?`;
    case 'bn':
      return `আমি ভাবনাগুলো গুছিয়ে নিতে এবং গতি একটু কমাতে সাহায্য করতে পারি।

আপনি যা বর্ণনা করছেন, তা এমন এক সংঘাতের মতো শোনাচ্ছে, যার জন্য সম্ভবত নিরাপদ মানবিক পরিসর দরকার।
এখানে এগোনোর আগে সরাসরি সহায়তা যুক্ত করা ভালো হবে - প্রেক্ষাপট অনুযায়ী তা HR, কর্মী প্রতিনিধি, দম্পতি-থেরাপি, বিচ্ছেদ সহায়তা, আইনি পরামর্শ বা একজন মানব মধ্যস্থতাকারী হতে পারে।

আপনি চাইলে আমরা শুধু একটি বিষয় দিয়ে শুরু করতে পারি: প্রথমে কোন জিনিসটি নিরাপদ হওয়া দরকার?`;
    case 'ja':
      return `考えを整理したり、少しペースを落としたりすることなら手伝えます。

でも、あなたが説明していることは、おそらく安全な人間の枠組みが必要な衝突に聞こえます。
ここで続ける前に、直接の支援を入れるほうがよさそうです。状況によっては、人事、労働者代表、カップルセラピー、別離の支援、法的助言、または人間の調停者かもしれません。

よければ、まず一つだけ考えましょう。最初に何が安全である必要がありますか。`;
    case 'ko':
      return `생각을 정리하고 속도를 조금 늦추는 일은 도울 수 있습니다.

하지만 당신이 설명하는 상황은 아마도 안전한 인간적인 틀이 필요한 갈등처럼 들립니다.
여기서 더 이어 가기 전에 직접적인 지원을 연결하는 편이 좋겠습니다. 상황에 따라 인사팀, 직원 대표, 커플 치료, 이별 지원, 법률 상담, 또는 사람 중재자가 될 수 있습니다.

괜찮다면 한 가지만 먼저 볼게요. 가장 먼저 무엇이 안전해야 하나요?`;
    case 'zh':
      return `我可以帮你整理思绪，也可以把节奏放慢一点。

但你描述的情况听起来像是一个大概率需要安全的人类支持框架的冲突。
在这里继续之前，更适合先接入直接支持。根据具体情境，这可能是人力资源、员工代表、伴侣治疗、分离支持、法律咨询，或者一位人类调解者。

如果你愿意，我们先只看一件事：首先必须确保什么是安全的？`;
    case 'id':
      return `Saya bisa membantu merapikan pikiran dan memperlambat ritmenya sedikit.

Namun, apa yang kamu gambarkan terdengar seperti konflik yang kemungkinan membutuhkan kerangka manusia yang aman.
Sebelum melanjutkan di sini, akan lebih baik melibatkan dukungan langsung - tergantung konteksnya, itu bisa berupa HR, perwakilan pekerja, terapi pasangan, dukungan perpisahan, nasihat hukum, atau mediator manusia.

Kalau kamu mau, mari mulai dari satu hal saja: apa yang terlebih dahulu harus aman?`;
    case 'nl':
      return `Ik kan helpen om gedachten te ordenen en het tempo wat te verlagen.

Wat je beschrijft klinkt als een conflict dat waarschijnlijk een veilige menselijke setting nodig heeft.
Voordat je hier verdergaat, is het beter om directe ondersteuning te bêtrekken - afhankelijk van de context kan dat HR, een vertrouwenspersoon, relatietherapie, begeleiding bij scheiding, juridisch advies of een menselijke mediator zijn.

Als je wilt, beginnen we met één ding: wat moet er als eerste veilig zijn?`;
    case 'da':
      return `Jeg kan hjælpe med at sortere tankerne og sænke tempoet lidt.

Det, du beskriver, lyder som en konflikt, der sandsynligvis har brug for en tryg menneskelig ramme.
Før du fortsætter her, vil det være bedre at inddrage direkte støtte - afhængigt af sammenhængen kan det være HR, en tillidsrepræsentant, parterapi, støtte ved séparation, juridisk rådgivning eller en menneskelig mediator.

Hvis du vil, kan vi begynde med én ting: hvad skal først være trygt?`;
    case 'pl':
      return `Moge pomóc uporządkować myśli i trochę zwolnić tempo.

To, co opisujesz, brzmi jak konflikt, który prawdopodobnie potrzebuje bezpiecznych ludzkich ram.
Zanim będziesz tu iść dalej, lepiej włączyć bezpośrednie wsparcie - zależnie od kontekstu może to być HR, zaufana osoba w pracy, terapia par, wsparcie przy rozstaniu, porada prawna albo ludzka mediatorka lub mediator.

Jeśli chcesz, zacznijmy od jednej rzeczy: co najpierw musi być bezpieczne?`;
    case 'uk':
      return `Я можу допомогти впорядкувати думки і трохи знизити темп.

Те, що ти описуєш, схоже на конфлікт, якому, ймовірно, потрібні безпечні людські рамки.
Перш ніж продовжувати тут, краще залучити пряму підтримку - залежно від контексту це можуть бути HR, представник працівників, парна терапія, підтримка під час розриву, юридична консультація або жива медіація.

Якщо хочеш, почнемо з одного: що насамперед має бути в безпеці?`;
    case 'fa':
      return `می‌توانم کمک کنم فکرها مرتب‌تر شوند و کمی از سرعت کم شود.

اما چیزی که تو توصیف می‌کنی شبیه تعارضی است که احتمالاً به یک چارچوب انسانی و امن نیاز دارد.
پیش از ادامه‌دادن در اینجا، بهتر است یک حمایت مستقیم درگیر شود - بسته به زمینه، این می‌تواند منابع انسانی، نماینده کارکنان، زوج‌درمانی، حمایت در جدایی، مشاوره حقوقی یا یک میانجی انسانی باشد.

اگر بخواهی، فقط از یک چیز شروع کنیم: اول از همه چه چیزی باید امن باشد؟`;
    case 'ur':
      return `میں خیالات کو ترتیب دینے اور رفتار کو تھوڑا نرم کرنے میں مدد دے سکتا/سکتی ہوں۔

لیکن جو آپ بیان کر رہے ہیں وہ ایسے تنازع کی طرح لگتا ہے جسے غالباً ایک محفوظ انسانی فریم کی ضرورت ہے۔
یہاں آگے بڑھنے سے پہلے براہِ راست مدد شامل کرنا بہتر ہوگا - حالات کے مطابق یہ HR، کارکن نمائندہ، جوڑے کی تھراپی، علیحدگی میں مدد، قانونی مشورہ یا ایک انسانی ثالث ہو سکتا ہے۔

اگر آپ چاہیں تو ہم صرف ایک بات سے شروع کریں: سب سے پہلے کس چیز کا محفوظ ہونا ضروری ہے؟`;
    case 'ru':
      return `Ya mogu pomoch uporyadochit mysli i nemnogo snizit napryazhenie.

To, chto ty opisyvaesh, pohozhe na konflikt, kotoromu, veroyatno, nuzhen bezopasnyy chelovecheskiy format.
Prezhde chem prodolzhat zdes, luchshe podklyuchit pryamuyu podderzhku - v zavisimosti ot situatsii eto mogut byt HR, zhivoy mediator, semeynaya terapiya, soprovozhdenie pri rasstavanii ili yuridicheskaya konsultatsiya.

Esli hochesh, nachni s odnogo: chto dolzhno byt v bezopasnosti v pervuyu ochered?`;
    case 'de':
    default:
      return `Ich kann helfen, Gedanken zu sortieren und das Tempo zu senken.

Was du beschreibst, wirkt aber so, als ob dieser Konflikt wahrscheinlich einen sicheren menschlichen Rahmen braucht.
Bevor ihr hier weiterredet, wäre direkte Unterstützung sinnvoll - je nach Kontext zum Beispiel HR, Betriebsrat, Paarberatung, Trennungsbegleitung, Rechtsberatung oder eine menschliche Mediation.

Wenn du magst, fang nur mit einem Punkt an: Was müsste zuerst sicher sein?`;
  }
}

export function getFounderBoundaryResponse(language: SupportedLanguage): string {
  if (language === 'de') {
    return `Ich halte hier kurz einen sicheren Rahmen fest.

Das Thema beruehrt wahrscheinlich rechtliche, steuerliche oder finanzielle Folgen. Hier wird kein Vertrag geschlossen, und ich gebe keine Rechts-, Steuer- oder Finanzberatung.

Ich kann euch helfen, die Fragen zu sortieren. Der naechste sinnvolle Schritt ist ein professioneller Rahmen: Startup-Anwalt, Steuerberatung oder Finance Advisor plus menschliche Founder-Mediation.`;
  }

  return `I want to set a safe frame here.

This topic may have legal, tax, or financial consequences. No contract is formed here, and I am not giving legal, tax, or financial advice.

I can help you sort the questions. The next useful step is a professional frame: startup lawyer, tax advisor, or finance advisor plus human founder mediation.`;
}

// ---- Distress Responses ----

export function getDistressResponse(language: SupportedLanguage): string {
  switch (language) {
    case 'en':
      return `That sounds really heavy right now. It makes sense that you feel overwhelmed.

Can you tell me a bit more about what is happening? I want to understand whether this is about the conflict we are working on, or whether something else is going on right now.

One direct question: Are you safe right now? Are you in danger?`;
    case 'es':
      return `Eso suena muy pesado ahora mismo. Tiene sentido que te sientas abrumada/o.

Puedes contarme un poco mas sobre lo que esta pasando? Quiero entender si esto tiene que ver con el conflicto en el que estamos trabajando, o si hay algo mas en este momento.

Una pregunta directa: Estas segura/o ahora? Estas en peligro?`;
    case 'fr':
      return `Ca a l'air vraiment lourd en ce moment. C'est normal de se sentir submerge.

Tu peux m'en dire un peu plus sur ce qui se passe ? Je veux comprendre si c'est lié au conflit sur lequel on travaille, ou s'il se passe autre chose en ce moment.

Une question directe : tu es en sécurité la ? Tu es en danger ?`;
    case 'it':
      return `Sembra davvero pesante in questo momento. Ha senso che ti senta sopraffatta/o.

Puoi raccontarmi un po' di piu su quello che sta succedendo? Voglio capire se riguarda il conflitto su cui stiamo lavorando, o se c'e qualcos'altro in questo momento.

Una domanda diretta: sei al sicuro adesso? Sei in pericolo?`;
    case 'pt':
      return `Isso soa mesmo muito pesado agora. Faz sentido que te sintas sobrecarregada/o.

Podes contar-me um pouco mais sobre o que se passa? Quero perceber se isto tem a ver com o conflito em que estamos a trabalhar, ou se ha outra coisa a acontecer neste momento.

Uma pergunta direta: estas segura/o agora? Estas em perigo?`;
    case 'tr':
      return `Bu su anda gercekten cok agir geliyor. Bunalmis hissetmen anlasilir.

Bana biraz daha anlatabilir misin, tam olarak ne oluyor? Bunun uzerinde calistigimiz catismayla mi ilgili oldugunu, yoksa su anda baska bir seyin mi oldugunu anlamak istiyorum.

Dogrudan bir soru: Su anda guvende misin? Tehlikede misin?`;
    case 'ar':
      return `هذا يبدو ثقيلًا جدًا الآن. من الطبيعي أن تشعر/ي بأن الأمر يفوق طاقتك.

هل يمكنك أن تخبرني قليلًا عمّا يحدث؟ أريد أن أفهم هل يتعلق هذا بالصراع الذي نعمل عليه، أم أن هناك شيئًا آخر يحدث الآن.

سؤال مباشر: هل أنت في أمان الآن؟ هل أنت في خطر؟`;
    case 'he':
      return `זה נשמע כבד מאוד עכשיו. זה הגיוני שתרגיש/י מוצפ/ת.

אפשר לספר לי קצת יותר על מה שקורה? אני רוצה להבין אם זה קשור לקונפליקט שעליו אנחנו עובדים, או שקורה עכשיו משהו אחר.

שאלה ישירה: האם את/ה בטוח/ה עכשיו? האם את/ה בסכנה?`;
    case 'hi':
      return `यह अभी बहुत भारी लग रहा है। ऐसा महसूस होना स्वाभाविक है कि सब कुछ ज़्यादा हो गया है।

क्या आप मुझे थोड़ा और बता सकते हैं कि अभी क्या हो रहा है? मैं समझना चाहता/चाहती हूँ कि क्या यह उसी संघर्ष से जुड़ा है जिस पर हम काम कर रहे हैं, या इस समय कुछ और भी चल रहा है।

एक सीधा सवाल: क्या आप अभी सुरक्षित हैं? क्या आप किसी खतरे में हैं?`;
    case 'bn':
      return `এটা এখন খুব ভারী লাগছে। আপনার এমনভাবে overwhelmed বোধ করা একেবারেই স্বাভাবিক।

এখন কী ঘটছে, সেটা কি একটু বেশি বলে পারবেন? আমি বুঝতে চাই, এটা কি সেই সংঘাতের সঙ্গে সম্পর্কিত যেটা নিয়ে আমরা কাজ করছি, নাকি এই মুহূর্তে অন্য কিছু ঘটছে।

একটা সরাসরি প্রশ্ন: আপনি কি এখন নিরাপদ আছেন? আপনি কি কোনো বিপদে আছেন?`;
    case 'ja':
      return `今は本当に重たく感じられます。圧倒されてしまうのは自然なことです。

今何が起きているのか、もう少し話してもらえますか。私たちが扱っている関係の衝突のことなのか、それとも今この瞬間に別のことが起きているのかを理解したいです。

率直に聞きます。今、あなたは安全ですか。危険の中にいますか。`;
    case 'ko':
      return `지금은 정말 많이 버거워 보입니다. 압도된 느낌이 드는 것이 이해됩니다.

지금 무슨 일이 일어나고 있는지 조금만 더 말해 줄 수 있을까요? 우리가 다루고 있는 갈등과 관련된 일인지, 아니면 지금 이 순간 다른 일이 벌어지고 있는지 이해하고 싶습니다.

직접적으로 물을게요. 지금 안전한가요? 위험에 처해 있나요?`;
    case 'zh':
      return `这听起来真的很沉重。你会感到被压垮，是很可以理解的。

你能多告诉我一点现在发生了什么吗？我想分辨这是否和我们正在处理的冲突有关，还是此刻还有别的事情正在发生。

我直接问一句：你现在安全吗？你处在危险中吗？`;
    case 'id':
      return `Ini terdengar sangat berat sekarang. Wajar sekali kalau kamu merasa kewalahan.

Bisakah kamu ceritakan sedikit lebih banyak tentang apa yang sedang terjadi? Saya ingin memahami apakah ini berkaitan dengan konflik yang sedang kita tangani, atau ada hal lain yang sedang berlangsung saat ini.

Satu pertanyaan langsung: apakah kamu aman sekarang? Apakah kamu sedang dalam bahaya?`;
    case 'nl':
      return `Dat klinkt op dit moment heel zwaar. Het is begrijpelijk dat je je overweldigd voelt.

Kun je me iets meer vertellen over wat er gebeurt? Ik wil begrijpen of dit gaat over het conflict waar we aan werken, of dat er op dit moment iets anders speelt.

Een directe vraag: ben je nu veilig? Ben je in gevaar?`;
    case 'da':
      return `Det lyder meget tungt lige nu. Det giver mening, hvis du føler dig overvældet.

Kan du fortælle mig lidt mere om, hvad der sker? Jeg vil gerne forstå, om det handler om den konflikt, vi arbejder med, eller om der foregår noget andet lige nu.

Et direkte spørgsmål: Er du tryg lige nu? Er du i fare?`;
    case 'pl':
      return `To brzmi teraz naprawdę bardzo ciężko. To zrozumiałe, że możesz czuć się przytłoczona/przytłoczony.

Czy możesz powiedzieć mi trochę więcej o tym, co się dzieje? Chcę zrozumieć, czy to dotyczy konfliktu, nad którym pracujemy, czy właśnie teraz dzieje się jeszcze coś innego.

Jedno bezpośrednie pytanie: czy jesteś teraz bezpieczna/bezpieczny? Czy grozi ci niebezpieczeństwo?`;
    case 'uk':
      return `Зараз це звучить справді дуже важко. Цілком зрозуміло, що ти можеш почуватися перевантажено.

Можеш трохи більше розповісти, що саме відбувається? Я хочу зрозуміти, чи це пов’язано з конфліктом, над яким ми працюємо, чи зараз відбувається ще щось інше.

Одне пряме запитання: ти зараз у безпеці? Ти в небезпеці?`;
    case 'fa':
      return `الان واقعاً خیلی سنگین به نظر می‌رسد. اینکه احساس درماندگی یا غرق‌شدن داشته باشی کاملاً قابل درک است.

می‌توانی کمی بیشتر بگویی الآن چه اتفاقی دارد می‌افتد؟ می‌خواهم بفهمم آیا این به تعارضی که روی آن کار می‌کنیم مربوط است یا اینکه همین الآن چیز دیگری هم در جریان است.

یک سؤال مستقیم: الآن در امنیت هستی؟ در خطر هستی؟`;
    case 'ur':
      return `یہ اس وقت واقعی بہت بھاری لگ رہا ہے۔ آپ کا خود کو مغلوب محسوس کرنا سمجھ میں آتا ہے۔

کیا آپ مجھے تھوڑا اور بتا سکتے ہیں کہ اس وقت کیا ہو رہا ہے؟ میں سمجھنا چاہتا/چاہتی ہوں کہ کیا یہ اسی تنازع سے جڑا ہے جس پر ہم کام کر رہے ہیں، یا اس وقت کچھ اور بھی چل رہا ہے۔

ایک سیدھا سوال: کیا آپ اس وقت محفوظ ہیں؟ کیا آپ خطرے میں ہیں؟`;
    case 'ru':
      return `Eto zvuchit ochen tyazhelo pryamo seychas. Eto normalno — chuvstvovat, chto vsyo slishkom.

Mozhesh rasskazat podrobnee, chto proiskhodit? Ya khochu ponyat, svyazano li eto s konfliktom, nad kotorym my rabotaem, ili proiskhodit chto-to drugoe.

Pryamoy vopros: ty seychas v bezopasnosti? Tebe ugrozhaet opasnost?`;
    case 'de':
    default:
      return `Das klingt gerade wirklich schwer. Es ist nachvollziehbar, dass du dich überwältigt fühlst.

Kannst du mir etwas mehr darüber erzählen, was gerade passiert? Ich möchte verstehen, ob das mit dem Konflikt zusammenhängt, an dem wir arbeiten, oder ob gerade noch etwas anderes los ist.

Eine direkte Frage: Bist du gerade in Sicherheit? Bist du in Gefahr?`;
  }
}

// ---- Alert Delivery ----

export function buildSafetyAlertPayload(input: {
  incidentId: string;
  roomId: string;
  threadId: string;
  userId: string;
  scope: 'private' | 'shared';
  language: SupportedLanguage;
  matchedPattern: string;
  messageExcerpt: string;
}): SafetyAlertPayload {
  return {
    event: 'safety_incident.created',
    incident_id: input.incidentId,
    room_id: input.roomId,
    thread_id: input.threadId,
    user_id: input.userId,
    scope: input.scope,
    language: input.language,
    escalation: 'hotline_referral',
    matched_pattern: input.matchedPattern,
    message_excerpt: input.messageExcerpt,
    reported_at: new Date().toISOString(),
  };
}

export async function deliverSafetyAlert(payload: SafetyAlertPayload): Promise<SafetyAlertResult> {
  const attemptedAt = new Date().toISOString();
  if (!SAFETY_ALERT_WEBHOOK_URL) {
    return {
      delivery: 'skipped',
      attemptedAt,
      error: 'webhook_not_configured',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SAFETY_ALERT_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (SAFETY_ALERT_WEBHOOK_BEARER_TOKEN) {
      headers.Authorization = `Bearer ${SAFETY_ALERT_WEBHOOK_BEARER_TOKEN}`;
    }

    const response = await fetch(SAFETY_ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const responseText = clipText(await response.text(), 220);
      const statusLabel = `http_${response.status}`;
      return {
        delivery: 'failed',
        attemptedAt,
        statusCode: response.status,
        error: responseText ? `${statusLabel}: ${responseText}` : statusLabel,
      };
    }

    return {
      delivery: 'sent',
      attemptedAt,
      statusCode: response.status,
    };
  } catch (error) {
    const isAbortError = error instanceof DOMException && error.name === 'AbortError';
    return {
      delivery: 'failed',
      attemptedAt,
      error: isAbortError ? `timeout_after_${SAFETY_ALERT_TIMEOUT_MS}ms` : clipText(getErrorText(error), 220),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

// ---- Utility ----

/** @deprecated Use checkUnambiguousSafetyPatterns + checkAmbiguousSafetyPatterns instead. */
export function checkSafetyPatterns(message: string): string | null {
  // Legacy: check both unambiguous and ambiguous (old behavior, kept for backward compat)
  for (const pattern of SAFETY_PATTERNS_UNAMBIGUOUS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  for (const pattern of SAFETY_PATTERNS_AMBIGUOUS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  return null;
}

export function checkUnambiguousSafetyPatterns(message: string): string | null {
  for (const pattern of SAFETY_PATTERNS_UNAMBIGUOUS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  return null;
}

export function checkAmbiguousSafetyPatterns(message: string): string | null {
  for (const pattern of SAFETY_PATTERNS_AMBIGUOUS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  return null;
}

export function checkHighRiskPatterns(message: string): string | null {
  for (const pattern of HIGH_RISK_PATTERNS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  return null;
}

export function checkFounderBoundaryPatterns(message: string): string | null {
  for (const pattern of FOUNDER_BOUNDARY_PATTERNS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  return null;
}

export function checkDistressPatterns(message: string): string | null {
  for (const pattern of DISTRESS_PATTERNS) {
    if (pattern.test(message)) {
      return pattern.source;
    }
  }
  return null;
}

export function countEscalationHits(messages: string[]): number {
  return messages.filter((text) => ESCALATION_PATTERNS.some((pattern) => pattern.test(text))).length;
}

export function checkEscalation(message: string, recentMessages: string[] = []): boolean {
  const currentHit = ESCALATION_PATTERNS.some((pattern) => pattern.test(message));
  const trailingHits = countEscalationHits(recentMessages);

  if (currentHit) return true;
  return trailingHits >= 2;
}

export function clipText(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength)}...`;
}

export function clipSafetyExcerpt(message: string, maxLength = 300): string {
  return clipText(message, maxLength);
}

export function getErrorText(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object') {
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error);
}

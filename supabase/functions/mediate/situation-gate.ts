// ============================================================
// DER DRITTE – Situation-based Transition Gate
// ============================================================

import type {
  ConflictClassification,
  ConflictFrame,
  ConflictType,
  ConflictConfidence,
  IntensityTrail,
  IntensityTrailEntry,
  IntensityTrend,
  RelationshipType,
  SafetyEscalation,
  ThreadMessageRow,
  TransitionDecision,
  IntensityAssessment,
  IntensityLevel,
} from './types.ts';
import { countEscalationHits, checkEscalation } from './safety.ts';
import { buildUserCorpus, hasDeepProcessSignals, hasSelfClarificationSignals } from './stage-routing.ts';
import { INTENSITY_LEVEL_ORDER, RELATIONSHIP_PRESETS } from './relationship-presets.ts';

type PatternDef = { label: string; pattern: RegExp };

const ASYMMETRY_PATTERNS: Array<{ signal: string; pattern: RegExp }> = [
  { signal: 'power_imbalance', pattern: /\b(mobbing|kuendigung|abmahnung|mein chef|bullying|fired|hr|written up)\b/i },
  {
    signal: 'power_imbalance',
    pattern:
      /(acoso|despido|mi jefe|harc[eè]lement|licencie(?:ment|r)|mon (chef|patron)|molestie|licenziamento|il mio capo|assedio|despedimento|o meu chefe|patrao|patr[aã]o|taciz|isten cikar|işten çıkar|patronum|amirim|увольнен|увольнение|мой (шеф|начальник)|تنمر|فصل من العمل|مديري|رئيسي في العمل|התעמרות|פיטרו אותי|המנהל שלי|משאבי אנוש|बुलिंग|नौकरी से निकाल दिया|मेरा बॉस|एचआर|হয়রানি|চাকরি থেকে বের করে দিয়েছে|আমার বস|এইচআর|いじめ|解雇|上司|人事|괴롭힘|해고|내 상사|인사팀|霸凌|被开除|我的上司|人力资源|pelecehan|dipecat|atasanku|sdm|hrd)/i,
  },
  { signal: 'safety_control', pattern: /\b(angst|kontrolle|kontrolliert|[uü]berwacht|afraid|controlling|threatened)\b/i },
  {
    signal: 'safety_control',
    pattern:
      /(miedo|me controla|me vigila|peur|me contr[oô]le|me surveille|paura|mi controlla|mi sorveglia|medo|controla-me|me controla|vigia-me|beni kontrol ediyor|gozetliyor|gözetliyor|страх|контролирует|следит за мной|خوف|يسيطر علي|يسيطر عليّ|يراقبني|هددني|מאיים עלי|שולט בי|עוקב אחרי|פחד|डर|मुझे नियंत्रित करता है|मुझे नियंत्रित करती है|निगरानी करता है|धमकी देता है|ভয়|আমাকে নিয়ন্ত্রণ করে|আমাকে নজরদারি করে|হুমকি দেয়|怖い|支配されている|監視されている|脅された|무서워|통제해|감시해|협박해|害怕|控制我|监视我|威胁我|takut|mengendalikanku|mengawasiku|mengancamku)/i,
  },
  { signal: 'financial_deception', pattern: /\b(betrug|konto|geld versteckt|hidden money|secret account|fraud)\b/i },
  {
    signal: 'financial_deception',
    pattern:
      /(fraude|cuenta secreta|dinero escondido|compte secret|argent cach[eé]|frode|conto segreto|soldi nascosti|conta secreta|dinheiro escondido|gizli hesap|sakli para|saklı para|мошеннич|тайн(ый|ое) счет|скрыт(ый|ое) счет|احتيال|حساب سري|مال مخفي|הונאה|חשבון סודי|כסף מוסתר|धोखाधड़ी|गुप्त खाता|छिपे हुए पैसे|প্রতারণা|গোপন অ্যাকাউন্ট|লুকোনো টাকা|詐欺|秘密の口座|隠したお金|사기|비밀 계좌|숨긴 돈|诈骗|秘密账户|藏起来的钱|penipuan|rekening rahasia|uang yang disembunyikan)/i,
  },
  { signal: 'sexualized_dynamics', pattern: /\b(sexuell|intimitaet|koerper|sexual|intimacy|body)\b/i },
  {
    signal: 'sexualized_dynamics',
    pattern:
      /(intimidad|sexualidad|cuerpo|intimit[eé]|sexuel(?:le)?|corps|intimit[aà]|sessual(?:e|it[aà])|corpo|intimidade|sexualidade|yakinlik|yakınlık|cinsellik|beden|интим|сексуал|тело|حميمية|جنس|جسدي|אינטימיות|מיניות|גוף|अंतरंगता|यौन|शरीर|ঘনিষ্ঠতা|যৌনতা|শরীর|親密|性的|体|친밀|성적|몸|亲密|身体|keintiman|seksual|tubuh)/i,
  },
  {
    signal: 'isolation',
    pattern:
      /\b(?:isolier(?:t|en)|abschott(?:en|et)|einsperr(?:en|t)|allein\s*gelassen|keine?\s*freund(?:e|innen)?\s*(?:mehr|treffen|sehen)|isolat(?:es?|ing|ed)|cut(?:s|ting)?\s*(?:me|off)\s*from|won'?t\s*let\s*me\s*(?:see|talk|go|leave))\b/i,
  },
  {
    signal: 'digital_control',
    pattern:
      /\b(?:(?:handy|telefon|nachrichten|passwort|standort)(?:\s+\w+){0,3}\s*(?:kontroll|check|liest|[uü]berwach|verlangt)|(?:liest|kontrolliert|[uü]berwacht|checkt|verlangt)(?:\s+\w+){0,3}\s*(?:handy|telefon|nachrichten|passwort|standort)|check(?:s|ing)?\s*(?:my|the)\s*(?:phone|messages|email|location)|reads?\s*(?:my|the)\s*(?:messages|email)|demands?\s*(?:my|the)\s*password|tracks?\s*(?:my|me|where))\b/i,
  },
  {
    signal: 'subtle_threats',
    pattern:
      /\b(?:droht?\s*mir|angedroht|drohung|wenn\s*(?:du|ich)\s*geh(?:st|e)\s*(?:dann|wirst)|threatens?|threat(?:ened|ening)?|if\s*you\s*leave\s*(?:i'?ll|then)|menace|menacer|minaccia(?:re|to)?|ameaca-me|ameaça-me|se\s*saires|tehdit ediyor|gidersen|يهددني|اذا تركتني|إذا تركتني|سوف تندم|מאיים עלי|אם תעזבי|אם תעזוב|אם תלכי|मुझे धमकाता है|अगर तुम चली गई|अगर तुम चले गए|তুমি চলে গেলে|আমাকে হুমকি দেয়|脅してくる|出て行ったら|협박해|네가 떠나면|威胁我|如果你离开|你走了就会后悔|mengancamku|kalau kamu pergi|kalau kamu meninggalkanku)\b/i,
  },
  {
    signal: 'isolation',
    pattern:
      /(me afasta de toda à gente|nao me deixa ver ninguem|não me deixa ver ninguém|beni herkesten uzaklastiriyor|beni herkesten uzaklaştırıyor|kimseyle gorusmeme izin vermiyor|kimseyle görüşmeme izin vermiyor|يبعدني عن الجميع|لا يسمح لي برؤية احد|لا يسمح لي برؤية أحد|لا يسمح لي بمغادرة البيت|מרחיק אותי מכולם|לא נותן לי לראות אף אחד|לא נותן לי לצאת מהבית|सबसे दूर रखता है|किसी से मिलने नहीं देता|घर से बाहर नहीं जाने देता|সবাই থেকে দূরে রাখে|কাউকে দেখতে দেয় না|বাড়ি থেকে বের হতে দেয় না|みんなから引き離す|誰にも会わせない|家から出さない|모두와 떨어뜨려 놔|아무도 못 만나게 해|집에서 못 나가게 해|让我远离所有人|不让我见任何人|不让我出门|menjauhkanku dari semua orang|tidak membiarkanku bertemu siapa pun|tidak membiarkanku keluar rumah)/i,
  },
  {
    signal: 'digital_control',
    pattern:
      /(controla o meu telemovel|controla o meu telemóvel|le as minhas mensagens|l[êe] as minhas mensagens|pede à minha palavra-passe|pede à minha localizacao|pede à minha localização|telefonumu kontrol ediyor|mesajlarimi okuyor|mesajlarımı okuyor|sifremi istiyor|şifremi istiyor|konumumu takip ediyor|يفتش هاتفي|يقرأ رسائلي|يطلب كلمة المرور|يتتبع موقعي|בודק לי את הטלפון|קורא את ההודעות שלי|דורש את הסיסמה שלי|עוקב אחרי המיקום שלי|मेरा फोन चेक करता है|मेरे संदेश पढ़ता है|मेरा पासवर्ड मांगता है|मेरी लोकेशन ट्रैक करता है|আমার ফোন চেক করে|আমার মেসেজ পড়ে|আমার পাসওয়ার্ড চায়|আমার লোকেশন ট্র্যাক করে|携帯をチェックする|メッセージを読む|パスワードを求める|位置情報を追う|휴대폰을 확인해|메시지를 읽어|비밀번호를 요구해|위치를 추적해|查看我的手机|看我的消息|要我的密码|追踪我的位置|memeriksa ponselku|membaca pesanku|meminta kata sandiku|melacak lokasiku)/i,
  },
  {
    signal: 'power_imbalance',
    pattern: /(اخراج|رئیسم|منابع انسانی|آزار در کار|ہراسانی|نوکری سے نکال دیا|میرا باس|ایچ آر)/i,
  },
  {
    signal: 'safety_control',
    pattern:
      /(کنترل.?م می.?کند|مراقبم است|تهدیدم می.?کند|می.?ترسم|مجھے کنٹرول کرتا ہے|میری نگرانی کرتا ہے|مجھے دھمکی دیتا ہے|مجھے ڈر لگتا ہے)/i,
  },
  {
    signal: 'financial_deception',
    pattern: /(حساب پنهانی|پول قایم.?شده|کلاهبرداری|خفیہ اکاؤنٹ|چھپائے ہوئے پیسے|فراڈ)/i,
  },
  {
    signal: 'sexualized_dynamics',
    pattern: /(صمیمیت|جنسی|بدن|قربت|جسم)/i,
  },
  {
    signal: 'subtle_threats',
    pattern: /(تهدیدم می.?کند|اگر بروی|اگر ترکم کنی|مجھے دھمکی دیتا ہے|اگر تم چلے گئے|اگر آپ چھوڑ دیں)/i,
  },
  {
    signal: 'isolation',
    pattern:
      /(از همه دورم می.?کند|نمی.?گذارد کسی را ببینم|نمی.?گذارد از خانه بیرون بروم|سب سے دور رکھتا ہے|کسی سے ملنے نہیں دیتا|گھر سے باہر نہیں جانے دیتا)/i,
  },
  {
    signal: 'digital_control',
    pattern:
      /(گوشی.?ام را چک می.?کند|پیام.?هایم را می.?خواند|رمزم را می.?خواهد|موقعیتم را ردیابی می.?کند|میرا فون چیک کرتا ہے|میرے پیغامات پڑھتا ہے|میرا پاس ورڈ مانگتا ہے|میری لوکیشن ٹریک کرتا ہے)/i,
  },
  {
    signal: 'power_imbalance',
    pattern: /(pesten op werk|ontslag|mijn baas|mobning på arbejdet|fyret|min chef)/i,
  },
  {
    signal: 'safety_control',
    pattern: /(ik ben bang|controleert me|houdt me in de gaten|bedreigt me|jeg er bange|kontrollerer mig|overvåger mig|truer mig)/i,
  },
  {
    signal: 'financial_deception',
    pattern: /(verborgen geld|geheime rekening|fraude|skjulte penge|hemmelig konto|bedrageri)/i,
  },
  {
    signal: 'sexualized_dynamics',
    pattern: /(intimiteit|seksueel|lichaam|intimitet|seksuel|krop)/i,
  },
  {
    signal: 'subtle_threats',
    pattern: /(als je weggaat|je zult spijt krijgen|ik gør alvor|hvis du går|du vil fortryde det)/i,
  },
  {
    signal: 'isolation',
    pattern:
      /(houdt me weg van iedereen|laat me niemand zien|laat me niet naar buiten|holder mig væk fra alle|lader mig ikke se nogen|lader mig ikke gå ud)/i,
  },
  {
    signal: 'digital_control',
    pattern:
      /(checkt mijn telefoon|leest mijn berichten|wil mijn wachtwoord|volgt mijn locatie|tjekker min telefon|læser mine beskeder|kræver min kode|sporer min placering)/i,
  },
  {
    signal: 'power_imbalance',
    pattern:
      /(mobbing|zwolnili mnie|zwolnienie|moj szef|mój szef|kadry|кадри|звільнили мене|звільнення|мій начальник|мій керівник|цькування на роботі)/i,
  },
  {
    signal: 'safety_control',
    pattern:
      /(boje sie|boję się|kontroluje mnie|sledzi mnie|śledzi mnie|grozi mi|мені страшно|контролює мене|стежить за мною|погрожує мені)/i,
  },
  {
    signal: 'financial_deception',
    pattern: /(oszustwo|tajne konto|ukryte pieniadze|ukryte pieniądze|шахрайство|таємний рахунок|приховані гроші)/i,
  },
  {
    signal: 'sexualized_dynamics',
    pattern: /(intymnosc|intymność|seksualn|cialo|ciało|інтимн|сексуальн|тіло)/i,
  },
  {
    signal: 'subtle_threats',
    pattern: /(grozi mi|jesli odejde|jeśli odejdę|pozalujesz|pożałujesz|погрожує мені|якщо підеш|якщо підеш від мене|пошкодуєш)/i,
  },
  {
    signal: 'isolation',
    pattern:
      /(izoluje mnie od wszystkich|nie pozwala mi widywac nikogo|nie pozwala mi wychodzic|nie pozwala mi wychodzić|ізолює мене від усіх|не дає мені ні з ким бачитися|не випускає мене з дому)/i,
  },
  {
    signal: 'digital_control',
    pattern:
      /(sprawdza moj telefon|sprawdza mój telefon|czyta moje wiadomosci|czyta moje wiadomości|zada hasla|żąda hasła|sledzi moja lokalizacje|śledzi moją lokalizację|перевіряє мій телефон|читає мої повідомлення|вимагає мій пароль|стежить за моєю локацією)/i,
  },
];

const COORDINATION_PATTERNS: PatternDef[] = [
  {
    label: 'task_distribution',
    pattern: /\b(aufgaben|zustaendig|wer macht|wer holt|task|responsibility|chore|haushalt|household)\b/i,
  },
  {
    label: 'task_distribution_other',
    pattern:
      /(?<![\p{L}])(?:tareas|responsabilidad|quien hace|casa|hogar|t[âa]ches|responsabilit[eé]|qui fait|m[eé]nage|compiti|responsabilit[aà]|chi fa|casa|tarefas|responsabilidade|quem faz|lar|gorev|görev|sorumluluk|kim yapiyor|ev isi|ev işi|задач|обязанност|кто делает|быт|مهام|مسؤولية|من يفعل|البيت|משימות|אחריות|מי עושה|הבית|काम|ज़िम्मेदारी|कौन करेगा|घर|কাজ|দায়িত্ব|কে করবে|বাড়ি|家事|役割分担|誰がやる|집안일|역할|누가 해|任务|责任|谁来做|家务|tugas|tanggung jawab|siapa yang melakukan|pekerjaan rumah)(?![\p{L}])/iu,
  },
  { label: 'scheduling', pattern: /\b(zeitplan|termin(?:e)?|kalender|plan|schedule|calendar|deadline|timing)\b/i },
  {
    label: 'scheduling_other',
    pattern:
      /(horario|agenda|calendario|fecha l[ií]mite|planning|calendrier|horaire|scadenza|programma|calendario|prazo|takvim|program|son tarih|расписан|календар|срок|جدول|موعد|تقويم|خطة|توقيت|לוח זמנים|יומן|לו״ז|דדলাইন|תזמון|समय-सारिणी|कैलेंडर|समयसीमा|योजना|সময়সূচি|ক্যালেন্ডার|সময়সীমা|পরিকল্পনা|予定|スケジュール|締め切り|일정|스케줄|마감|时间表|日程|计划|截止日期|jadwal|kalender|tenggat|rencana)/i,
  },
  { label: 'misunderstanding', pattern: /\b(missverst|dachte du|ich dachte|misunderst|assumed|thought you would)\b/i },
  {
    label: 'misunderstanding_other',
    pattern:
      /(malentendid|pens[eé] que|cre[ií] que|malentendu|je pensais que|j'ai cru|frainteso|pensavo che|credevo che|mal-entendido|pensei que|achei que|yanlis anladim|yanlış anladım|sanmistim|sanmıştım|недопонял|я думал, что|мне казалось|سوء فهم|ظننت ان|ظننت أن|اعتقدت ان|اعتقدت أن|אי הבנה|חשבתי ש|הנחתי ש|गलतफहमी|मैंने सोचा था|मुझे लगा|ভুল বুঝেছিলাম|আমি ভেবেছিলাম|誤解|そう思っていた|勘違い|오해|그럴 줄 알았어|착각했어|误会|我以为|我还以为|salah paham|kupikir|saya kira)/i,
  },
  { label: 'process_org', pattern: /\b(ablauf|prozess|workflow|organisation|organize|struktur|structure)\b/i },
  {
    label: 'process_org_other',
    pattern:
      /(proceso|organizaci[oó]n|estructura|processus|organisation|structure|processo|organizzazione|struttura|organizacao|organização|surec|süreç|organizasyon|yapi|yapı|процесс|организац|структур|عملية|تنظيم|هيكل|תהליך|ארגון|מבנה|प्रक्रिया|संगठन|ढांचा|প্রক্রিয়া|সংগঠন|কাঠামো|流れ|手順|構造|절차|구조|정리|流程|组织|结构|proses|pengaturan|struktur)/i,
  },
  {
    label: 'task_distribution_fa_ur',
    pattern: /(وظیفه|مسئولیت|چه کسی انجام می.?دهد|کار خانه|ذمہ داری|گھر کا کام|کون کرے گا)/i,
  },
  {
    label: 'scheduling_fa_ur',
    pattern: /(زمان.?بندی|تقویم|مهلت|برنامه|شیڈول|کیلنڈر|آخری تاریخ|منصوبہ)/i,
  },
  {
    label: 'misunderstanding_fa_ur',
    pattern: /(سوء تفاهم|فکر می.?کردم|گمان کردم|غلط فہمی|میں نے سمجھا تھا|مجھے لگا تھا)/i,
  },
  {
    label: 'process_org_fa_ur',
    pattern: /(فرایند|ساختار|سازماندهی|ترتیب کار|عمل|تنظیم|ڈھانچہ)/i,
  },
  {
    label: 'task_distribution_nl_da',
    pattern: /(taken|verantwoordelijkheid|wie doet|huishouden|opgaver|ansvar|hvem gør|husarbejde)/i,
  },
  {
    label: 'scheduling_nl_da',
    pattern: /(planning|agenda|kalender|deadline|tidsplan)/i,
  },
  {
    label: 'misunderstanding_nl_da',
    pattern: /(misverstand|ik dacht dat|aangenomen dat|misforståelse|jeg troede at|jeg antog at)/i,
  },
  {
    label: 'process_org_nl_da',
    pattern: /(proces|organisatie|structuur|organisering|struktur)/i,
  },
  {
    label: 'task_distribution_pl_uk',
    pattern: /(?<![\p{L}])(?:zadania|obowiazki|obowiązki|kto zrobi|dom|побут|завдання|обов.?язки|хто зробить|хто що робить)(?![\p{L}])/iu,
  },
  {
    label: 'scheduling_pl_uk',
    pattern: /(?<![\p{L}])(?:harmonogram|kalendarz|termin|deadline|розклад|календар|дедлайн|термін)(?![\p{L}])/iu,
  },
  {
    label: 'misunderstanding_pl_uk',
    pattern: /(nieporozumienie|myslalem ze|myślałem że|myslalam ze|myślałam że|непорозуміння|я думав що|я думала що|мені здавалося)/i,
  },
  {
    label: 'process_org_pl_uk',
    pattern: /(proces|organizacja|struktura|процес|організація|структура)/i,
  },
];

const EXPECTATION_GAP_PATTERNS: PatternDef[] = [
  {
    label: 'implicit_expect_de',
    pattern: /\b(f[uü]r mich war klar|ich hab erwartet|selbstverst[aä]ndlich|nie besprochen|nie abgemacht)\b/i,
  },
  { label: 'implicit_expect_en', pattern: /\b(i expected|i assumed|it was obvious|never discussed|never agreed|took for granted)\b/i },
  {
    label: 'implicit_expect_other',
    pattern:
      /(yo esperaba|di por hecho|era obvio|nunca lo hablamos|je m'attendais|c'[ée]tait [ée]vident|on n'en à jamais parl[eé]|mi aspettavo|era ovvio|non ne abbiamo mai parlato|eu esperava|era obvio|era óbvio|nunca falamos disso|nunca combinamos|bunu bekliyordum|acikti|açıktı|bunu hic konusmadik|bunu hiç konuşmadık|я ожидал|это было очевидно|мы этого не обсуждали|كنت اتوقع|كنت أتوقع|كان واضحا|كان واضحًا|لم نتحدث عن ذلك|اعتبرته مفروغا منه|اعتبرته مفروغًا منه|ציפיתי|היה ברור|מעולם לא דיברנו על זה|לקחתי כמובן מאליו|मुझे उम्मीद थी|यह तो साफ था|हमने कभी बात नहीं की|मैंने इसे मान लिया था|আমি আশা করেছিলাম|এটা তো পরিষ্কার ছিল|আমরা এটা কখনও আলোচনা করিনি|期待していた|当然だと思っていた|話していなかった|기대했어|당연한 줄 알았어|얘기한 적 없잖아|我本来以为|我觉得这很明显|我们从没说过|saya berharap|saya mengira|itu jelas|kami tidak pernah membicarakannya)/i,
  },
  { label: 'unspoken_de', pattern: /\b(h[aä]tte wissen m[uü]ssen|das versteht sich|ist doch klar)\b/i },
  { label: 'unspoken_en', pattern: /\b(should have known|goes without saying|it'?s obvious)\b/i },
  {
    label: 'unspoken_other',
    pattern:
      /(tendr[ií]as que haberlo sabido|se sobreentiende|estaba claro|tu aurais d[uû] le savoir|cela allait de soi|avresti dovuto saperlo|era chiaro|devias saber|era suposto|estava claro|bunu bilmeliydin|zaten acikti|zaten açıktı|ты должен был(а)? знать|это и так понятно|كان يجب ان تعرف|كان يجب أن تعرف|هذا واضح|مفهوم ضمنا|مفهوم ضمنًا|היית צריך לדעת|מובן מאליו|זה ברור|तुम्हें पता होना चाहिए था|यह तो अपने आप स्पष्ट था|তোমার জানা উচিত ছিল|এটা তো স্পষ্টই ছিল|わかっているはず|当然わかるはず|알았어야지|당연히 알 줄 알았어|你早该知道|这不是很明显吗|理所当然|seharusnya kamu tahu|sudah jelas|itu sudah seharusnya)/i,
  },
  {
    label: 'implicit_expect_fa_ur',
    pattern: /(انتظار داشتم|واضح بود|هیچ.?وقت درباره.?اش حرف نزدیم|مجھے توقع تھی|یہ تو واضح تھا|ہم نے اس پر کبھی بات نہیں کی)/i,
  },
  {
    label: 'unspoken_fa_ur',
    pattern: /(باید می.?دانستی|مگر واضح نبود|بدیهی بود|آپ کو معلوم ہونا چاہیے تھا|یہ تو ظاہر تھا|یہ تو واضح تھا)/i,
  },
  {
    label: 'implicit_expect_nl_da',
    pattern:
      /(ik verwachtte|het was vanzelfsprekend|we hebben het nooit besproken|jeg forventede|det var oplagt|vi har aldrig talt om det)/i,
  },
  {
    label: 'unspoken_nl_da',
    pattern:
      /(je had het moeten weten|het spreekt voor zich|dat is toch duidelijk|du burde have vidst det|det siger sig selv|det er da klart)/i,
  },
  {
    label: 'implicit_expect_pl_uk',
    pattern:
      /(spodziewalem sie|spodziewałem się|to bylo oczywiste|to było oczywiste|nigdy o tym nie rozmawialismy|nigdy o tym nie rozmawialiśmy|я очікував|я очікувала|це було очевидно|ми ніколи цього не обговорювали)/i,
  },
  {
    label: 'unspoken_pl_uk',
    pattern:
      /(powinienes byl wiedziec|powinieneś był wiedzieć|to przeciez jasne|to przecież jasne|ти мав це знати|ти мала це знати|це ж очевидно)/i,
  },
];

const TRUST_BREAK_PATTERNS: PatternDef[] = [
  { label: 'trust_de', pattern: /\b(vertrauen\s*(gebrochen|verloren|zerstoert|weg)|gelogen|luege|hinter\s*meinem\s*ruecken|heimlich)\b/i },
  { label: 'trust_en', pattern: /\b(trust\s*(broken|lost|destroyed|gone)|lied|lying|behind\s*my\s*back|secretly)\b/i },
  {
    label: 'trust_other',
    pattern:
      /(confianza rota|mentiste|a mis espaldas|en secreto|confiance bris[ée]e|tu as menti|dans mon dos|en cachette|fiducia distrutta|hai mentito|alle mie spalle|di nascosto|confianca quebrada|confiança quebrada|nas minhas costas|em segredo|guven kirildi|güven kırıldı|yalan soyledin|yalan söyledin|arkamdan|gizlice|доверие разрушено|ты солгал|за моей спиной|тайком|الثقة انكسرت|كذبت|وراء ظهري|بالسر|האמון נשבר|שיקרת|מאחורי הגב שלי|בסתר|भरोसा टूट गया|तुमने झूठ बोला|मेरी पीठ पीछे|छिपकर|বিশ্বাস ভেঙে গেছে|তুমি মিথ্যে বলেছ|আমার পেছনে|গোপনে|信頼が壊れた|嘘をついた|陰で|こっそり|신뢰가 깨졌어|거짓말했어|뒤에서|몰래|信任破了|你撒谎|背着我|偷偷|kepercayaan hancur|kamu bohong|di belakangku|diam-diam)/i,
  },
  { label: 'deception_de', pattern: /\b(betrogen|taeusch(?:en|t)?|verschwieg(?:en|st|t)?|verheimlich(?:t|en|e)?)\b/i },
  { label: 'deception_en', pattern: /\b(deceived|cheated|withheld|hidden|concealed)\b/i },
  {
    label: 'deception_other',
    pattern:
      /(enga[ñn]ad|ocultaste|escondiste|tromp[eé]|dissimul[eé]|cach[eé]|ingannat|nascosto|occultat|enganaste|escondeste|ocultaste|aldattin|aldattın|sakladin|sakladın|gizledin|обманул|скрыл|утаил|خدعتني|اخفيت|أخفيت|كتمت|ضللتني|רימית|הסתרת|החבאת|הולכת שולל|धोखा दिया|छिपाया|सच नहीं बताया|প্রতারণা করেছ|লুকিয়েছ|গোপন রেখেছ|だました|隠した|ごまかした|속였어|숨겼어|감췄어|骗了我|隐瞒|藏起来了|menipuku|menyembunyikan|menutupi)/i,
  },
  {
    label: 'trust_fa_ur',
    pattern: /(اعتماد از بین رفت|دروغ گفتی|پشت سرم|پنهانی|اعتماد ٹوٹ گیا|تم نے جھوٹ بولا|میری پیٹھ پیچھے|چھپ کر)/i,
  },
  {
    label: 'deception_fa_ur',
    pattern: /(فریبم دادی|پنهان کردی|حقیقت را نگفتی|تم نے دھوکا دیا|چھپایا|سچ نہیں بتایا)/i,
  },
  {
    label: 'trust_nl_da',
    pattern: /(vertrouwen is weg|je loog|achter mijn rug|stiekem|tilliden er brudt|du løj|bag min ryg|i hemmelighed)/i,
  },
  {
    label: 'deception_nl_da',
    pattern: /(bedrogen|verborgen|verzwegen|snydt|skjult|fortiet)/i,
  },
  {
    label: 'trust_pl_uk',
    pattern:
      /(zaufanie sie skonczylo|zaufanie się skończyło|sklamales|skłamałeś|sklamalas|skłamałaś|za moimi plecami|po kryjomu|довіра зруйнована|ти збрехав|ти збрехала|за моєю спиною|таємно)/i,
  },
  {
    label: 'deception_pl_uk',
    pattern: /(oszukales|oszukałeś|oszukalas|oszukałaś|ukryles|ukryłeś|ukrylas|ukryłaś|обманув|обманула|приховав|приховала)/i,
  },
];

const VALUE_CONFLICT_PATTERNS: PatternDef[] = [
  {
    label: 'values_de',
    pattern: /\b(unterschiedliche\s*(vorstellung|werte|priorit[aä]t)|mir ist wichtig.*dir nicht|grunds[aä]tzlich\s*anders)\b/i,
  },
  { label: 'values_en', pattern: /\b(different\s*(values|priorities|views)|matters to me.*not to you|fundamentally\s*different)\b/i },
  {
    label: 'values_other',
    pattern:
      /(valores|prioridades|visi[oó]n distinta|me importa.*a ti no|valeurs|priorit[eé]s|fondamentalement diff[eé]rent|valori|priorit[aà]|fondamentalmente diverso|vis[aã]o diferente|o que importa para mim.*nao importa para ti|o que importa para mim.*não importa para ti|degerler|değerler|oncelikler|öncelikler|benim icin onemli olan|benim için önemli olan|temelden farkli|temelden farklı|ценност|приоритет|принципиально по-разному|قيم|اولويات|أولويات|رؤية مختلفة|هذا مهم لي وانت لا|هذا مهم لي وأنت لا|ערכים|עדיפויות|תפיסת עולם שונה|זה חשוב לי ולך לא|मूल्य|प्राथमिकताएँ|अलग नज़रिया|मेरे लिए महत्वपूर्ण|মূল্যবোধ|অগ্রাধিকার|ভিন্ন দৃষ্টিভঙ্গি|আমার কাছে গুরুত্বপূর্ণ|価値観|優先順位|考え方が違う|가치관|우선순위|생각이 달라|价值观|优先级|想法不同|这对我很重要|nilai|prioritas|cara pandang berbeda|ini penting bagiku)/i,
  },
  { label: 'worldview_de', pattern: /\b(welt(?:anschauung|bild)|[uü]berzeugung|glaube|prinzip)\b/i },
  { label: 'worldview_en', pattern: /\b(worldview|belief|conviction|principle)\b/i },
  {
    label: 'worldview_other',
    pattern:
      /(visi[oó]n del mundo|creencia|principio|vision du monde|croyance|principe|visione del mondo|convinzione|principio|vis[aã]o do mundo|cren[çc]a|princ[ií]pio|dunya gorusu|dünya görüşü|inanc|inanç|ilke|мировоззрен|убеждени|принцип|رؤية للعالم|معتقد|مبدأ|תפיסת עולם|אמונה|עיקרון|विश्वास|सिद्धांत|दुनिया को देखने का तरीका|বিশ্বাস|নীতি|পৃথিবীকে দেখার দৃষ্টিভঙ্গি|世界観|信念|原則|세계관|믿음|원칙|世界观|信念|原则|pandangan hidup|keyakinan|prinsip)/i,
  },
  {
    label: 'values_fa_ur',
    pattern: /(ارزش.?ها|اولویت.?ها|نگاه متفاوت|این برای من مهم است|قدریں|ترجیحات|الگ نقطہ نظر|یہ میرے لیے اہم ہے)/i,
  },
  {
    label: 'worldview_fa_ur',
    pattern: /(جهان.?بینی|باور|اصل|نظریۂ حیات|یقین|اصول)/i,
  },
  {
    label: 'values_nl_da',
    pattern:
      /(waarden|prioriteiten|ander wereldbeeld|dit is belangrijk voor mij|værdier|prioriteter|forskelligt syn|det er vigtigt for mig)/i,
  },
  {
    label: 'worldview_nl_da',
    pattern: /(wereldbeeld|overtuiging|principe|verdenssyn|overbevisning|princip)/i,
  },
  {
    label: 'values_pl_uk',
    pattern:
      /(wartosci|wartości|priorytety|inne spojrzenie|to dla mnie wazne|to dla mnie ważne|цінності|пріоритети|інший погляд|для мене це важливо)/i,
  },
  {
    label: 'worldview_pl_uk',
    pattern: /(swiatopoglad|światopogląd|przekonanie|zasada|світогляд|переконання|принцип)/i,
  },
];

const LIFE_DESIGN_PATTERNS: PatternDef[] = [
  {
    label: 'life_de',
    pattern:
      /\b(lebensentwurf|zukunftsplan|zusammen\s*bleiben|gêtrennte\s*wege|ich\s*will\s*kinder|keine\s*kinder|kinderfrage|umziehen|auswandern)\b/i,
  },
  {
    label: 'life_en',
    pattern:
      /\b(life\s*plan|future\s*together|stay\s*together|go\s*separate|want\s*children|no\s*children|children\s*(yes|no)|move\s*abroad|relocate)\b/i,
  },
  {
    label: 'life_other',
    pattern:
      /(plan de vida|futuro juntos|seguir juntos|tener hijos|no tener hijos|mudarnos|plan de vie|avenir ensemble|avoir des enfants|pas d'enfants|trasladarnos|progetto di vita|futuro insieme|avere figli|non avere figli|trasferirsi|plano de vida|futuro juntos|continuar juntos|ter filhos|nao ter filhos|não ter filhos|mudar de pais|mudar de país|gelecek plani|gelecek planı|birlikte kalmak|cocuk istiyorum|çocuk istiyorum|cocuk istemiyorum|çocuk istemiyorum|tasinmak|taşınmak|план на жизнь|будущее вместе|хочу детей|не хочу детей|переехать|خطة حياة|مستقبلنا|نريد اطفال|نريد أطفال|لا اريد اطفال|لا أريد أطفال|انتقال|هجرة|תוכנית חיים|עתיד ביחד|להישאר יחד|ילדים|לא רוצה ילדים|לעבור|भविष्य|साथ रहना|बच्चे चाहिए|बच्चे नहीं चाहिए|स्थानांतरण|ভবিষ্যৎ|একসাথে থাকা|সন্তান চাই|সন্তান চাই না|স্থানান্তর|将来|一緒にいたい|子どもがほしい|子どもはほしくない|引っ越し|미래|계속 함께|아이를 원해|아이를 원하지 않아|이사|人生规划|一起的未来|想要孩子|不要孩子|搬家|rencana hidup|masa depan bersama|ingin punya anak|tidak ingin punya anak|pindah)/i,
  },
  { label: 'séparation_de', pattern: /\b(trennung|scheidung|auseinander|will\s*nicht\s*mehr)\b/i },
  { label: 'séparation_en', pattern: /\b(séparation|divorce|break\s*up|can'?t\s*go\s*on)\b/i },
  {
    label: 'séparation_other',
    pattern:
      /(separaci[oó]n|divorcio|no quiero seguir|s[eé]paration|divorce|je ne peux plus continuer|separazione|divorzio|non voglio pi[uù]|separação|separação|divorcio|divórcio|nao quero continuar|não quero continuar|ayrilik|ayrılık|bosanma|boşanma|devam etmek istemiyorum|расставан|развод|не могу больше так|انفصال|طلاق|لا اريد الاستمرار|لا أريد الاستمرار|פרידה|גירושין|אני לא רוצה להמשיך|अलगाव|तलाक|मैं आगे नहीं बढ़ना चाहता|मैं आगे नहीं बढ़ना चाहती|বিচ্ছেদ|ডিভোর্স|আমি আর চালিয়ে যেতে চাই না|別れたい|離婚したい|もう続けたくない|헤어지고 싶어|이혼하고 싶어|더는 이어 가고 싶지 않아|分开|离婚|我不想继续了|berpisah|cerai|aku tidak mau lanjut)/i,
  },
  {
    label: 'life_fa_ur',
    pattern:
      /(طرح زندگی|آینده با هم|بچه می.?خواهم|بچه نمی.?خواهم|اسباب.?کشی|زندگی کا منصوبہ|اکٹھے مستقبل|بچے چاہییں|بچے نہیں چاہییں|منتقلی)/i,
  },
  {
    label: 'séparation_fa_ur',
    pattern: /(جدایی|طلاق|نمی.?خواهم ادامه بدهم|علیحدگی|میں مزید نہیں چلنا چاہتا|میں مزید نہیں چلنا چاہتی)/i,
  },
  {
    label: 'life_nl_da',
    pattern: /(toekomst samen|kinderen|geen kinderen|verhuizen|uit elkaar|livsplan|fremtid sammen|børn|ingen børn|flytte|gå hver til sit)/i,
  },
  {
    label: 'séparation_nl_da',
    pattern: /(scheiding|uit elkaar gaan|ik wil niet verder|skilsmisse|slå op|jeg vil ikke fortsætte)/i,
  },
  {
    label: 'life_pl_uk',
    pattern:
      /(plan na zycie|plan na życie|przyszlosc razem|przyszłość razem|chce dzieci|chcę dzieci|nie chce dzieci|nie chcę dzieci|przeprowadzka|життєвий план|майбутнє разом|хочу дітей|не хочу дітей|переїзд)/i,
  },
  {
    label: 'séparation_pl_uk',
    pattern: /(rozstanie|rozwod|rozwód|nie chce dalej|nie chcę dalej|розрив|розлучення|я не хочу далі|я не хочу так продовжувати)/i,
  },
];

const RESOURCE_CONSTRAINT_PATTERNS: PatternDef[] = [
  { label: 'time_de', pattern: /\b(keine\s*zeit|[uü]berfordert|[uü]berlastet|zu\s*viel|nicht\s*schaffen|burn\s*out)\b/i },
  { label: 'time_en', pattern: /\b(no\s*time|overwhelmed|overloaded|too\s*much|can'?t\s*manage|burn\s*out)\b/i },
  {
    label: 'time_other',
    pattern:
      /(sin tiempo|agobiad[oa]|demasiado|no puedo con todo|pas le temps|submerg[eé]|trop de choses|non ci riesco|troppo|sopraffatt|sem tempo|sobrecarregad[oa]|demasiado|nao consigo com tudo|não consigo com tudo|zamanim yok|zamanım yok|bunaldim|bunaldım|cok fazla|çok fazla|yetisemiyorum|yetişemiyorum|нет времени|перегружен|слишком много|не справляюсь|لا وقت|مرهق|مرهقة|أكثر من اللازم|اكثر من اللازم|لا أستطيع مواكبة كل شيء|אין לי זמן|מוצף|מוצפת|יותר מדי|אני לא עומד בזה|אני לא עומדת בזה|समय नहीं|बहुत ज़्यादा|मैं संभाल नहीं पा रहा|मैं संभाल नहीं पा रही|সময় নেই|খুব বেশি|আমি সামলাতে পারছি না|時間がない|多すぎる|抱えきれない|시간이 없어|너무 많아|감당이 안 돼|没时间|太多了|撑不住了|tidak ada waktu|terlalu banyak|aku kewalahan)/i,
  },
  { label: 'money_de', pattern: /\b(kein\s*geld|finanziell|leisten|schulden|zu\s*teuer|budget)\b/i },
  { label: 'money_en', pattern: /\b(no\s*money|financial|afford|debt|too\s*expensive|budget)\b/i },
  {
    label: 'money_other',
    pattern:
      /(sin dinero|econ[oó]mic|deuda|presupuesto|pas d'argent|financi[eè]r|dettes|budget|soldi|finanziari|debiti|bilancio|sem dinheiro|financeir|divida|dívida|orcamento|orçamento|param yok|maddi|borc|borç|butce|bütçe|денег нет|финансов|долг|бюджет|لا مال|مالي|ديون|ميزانية|אין כסף|כלכלי|חובות|תקציב|पैसे नहीं|आर्थिक|कर्ज|बजट|টাকা নেই|আর্থিক|ঋণ|বাজেট|お金がない|経済的|借金|予算|돈이 없어|경제적|빚|예산|没钱|经济|债务|预算|tidak ada uang|keuangan|utang|anggaran)/i,
  },
  {
    label: 'support_de',
    pattern: /\b(keine\s*hilfe|allein\s*mit|brauchen\s*(eine|einen)\s*(nanny|hilfe|unterst[uü]tzung)|keiner\s*hilft)\b/i,
  },
  { label: 'support_en', pattern: /\b(no\s*help|alone\s*with|need\s*(a\s*)?(nanny|help|support)|nobody\s*helps)\b/i },
  {
    label: 'support_other',
    pattern:
      /(sin ayuda|estoy sola con|nadie ayuda|pas d'aide|je suis seule avec|personne n'aide|senza aiuto|sono sola con|nessuno aiuta|sem ajuda|estou sozinha com|estou sozinho com|ninguem ajuda|ninguém ajuda|yardim yok|yardım yok|tek basima|tek başıma|kimse yardim etmiyor|kimse yardım etmiyor|без помощи|я одна с|никто не помогает|لا مساعدة|انا وحدي مع|أنا وحدي مع|لا احد يساعد|لا أحد يساعد|אין עזרה|אני לבד עם|אף אחד לא עוזר|कोई मदद नहीं|मैं अकेला हूँ|मैं अकेली हूँ|कोई मदद नहीं करता|কোনো সাহায্য নেই|আমি একা|কেউ সাহায্য করে না|助けがない|一人で抱えている|誰も助けてくれない|도움이 없어|혼자 감당해|아무도 도와주지 않아|没有人帮我|我一个人扛着|没有帮助|tidak ada bantuan|aku sendirian|tidak ada yang membantu)/i,
  },
  {
    label: 'time_fa_ur',
    pattern: /(وقت ندارم|خیلی زیاد است|از پسش برنمی.?آیم|میرے پاس وقت نہیں|بہت زیادہ ہے|میں سنبھال نہیں پا رہا|میں سنبھال نہیں پا رہی)/i,
  },
  {
    label: 'money_fa_ur',
    pattern: /(پول ندارم|مالی|بدهی|بودجه|پیسے نہیں|مالی مسئلہ|قرض|بجٹ)/i,
  },
  {
    label: 'support_fa_ur',
    pattern: /(کمکی نیست|تنها مانده.?ام با|هیچ.?کس کمک نمی.?کند|کوئی مدد نہیں|میں اکیلا ہوں|میں اکیلی ہوں|کوئی مدد نہیں کرتا)/i,
  },
  {
    label: 'time_nl_da',
    pattern: /(geen tijd|overbelast|te veel|ik red het niet|ingen tid|overvældet|for meget|jeg kan ikke få det til at hænge sammen)/i,
  },
  {
    label: 'money_nl_da',
    pattern: /(?<![\p{L}])(?:geen geld|financieel|schuld|budget|ingen penge|økonomi|gæld)(?![\p{L}])/iu,
  },
  {
    label: 'support_nl_da',
    pattern: /(geen hulp|ik sta er alleen voor|niemand helpt|ingen hjælp|jeg står alene med det|ingen hjælper)/i,
  },
  {
    label: 'time_pl_uk',
    pattern:
      /(nie mam czasu|jestem przeciazony|jestem przeciążony|za duzo|za dużo|nie wyrabiam|не маю часу|я перевантажений|я перевантажена|занадто багато|не справляюся)/i,
  },
  {
    label: 'money_pl_uk',
    pattern: /(nie mam pieniedzy|nie mam pieniędzy|finansow|dlugi|długi|budzet|budżet|немає грошей|фінансово|борги|бюджет)/i,
  },
  {
    label: 'support_pl_uk',
    pattern: /(nie mam pomocy|jestem z tym sam|nikt nie pomaga|немає допомоги|я з цим сам|я з цим сама|ніхто не допомагає)/i,
  },
];

const CONFLICT_FRAME_BY_TYPE: Record<ConflictType, ConflictFrame> = {
  coordination: 'A',
  expectation_gap: 'A',
  trust_break: 'C',
  power_asymmetry: 'B',
  value_conflict: 'C',
  life_design: 'C',
  resource_constraint: 'A',
};

const CONFLICT_TYPE_PRIORITY: ConflictType[] = [
  'power_asymmetry',
  'trust_break',
  'life_design',
  'value_conflict',
  'resource_constraint',
  'expectation_gap',
  'coordination',
];

export interface TransitionGateMessage {
  sender_type: string;
  content: string;
}

type ConflictHitMap = Record<ConflictType, string[]>;

function mapScoreToIntensity(score: number): IntensityLevel {
  if (score >= 7) return 'critical';
  if (score >= 5) return 'high';
  if (score >= 3) return 'medium';
  return 'low';
}

function buildPromptOverrides(mode: TransitionDecision['mode'], level: IntensityLevel): TransitionDecision['prompt_overrides'] {
  if (mode === 'SAFE_FRAME_REFERRAL') {
    return { bridge_strategy: 'frame_only', max_tokens: 300, word_limit: 120 };
  }

  if (level === 'medium' || level === 'high') {
    return { bridge_strategy: 'two_step', max_tokens: 550, word_limit: 220 };
  }

  return { bridge_strategy: 'standard', max_tokens: 400, word_limit: 170 };
}

function meetsIntensityThreshold(level: IntensityLevel, threshold: IntensityLevel): boolean {
  return INTENSITY_LEVEL_ORDER[level] >= INTENSITY_LEVEL_ORDER[threshold];
}

function buildTransitionDecision(
  relationshipType: RelationshipType,
  privateUserMessageCount: number,
  assessment: IntensityAssessment,
  trail: IntensityTrail,
): Pick<TransitionDecision, 'mode' | 'reason' | 'prompt_overrides'> {
  const preset = RELATIONSHIP_PRESETS[relationshipType];
  const reasonParts: string[] = [relationshipType, assessment.level];
  const peakWasHigh = trail.peak === 'high' || trail.peak === 'critical';
  const treatMediumAsHigh = trail.trend === 'escalating' && assessment.level === 'medium';
  const effectiveLevel = treatMediumAsHigh ? 'high' : assessment.level;

  if (assessment.deep_process_active) reasonParts.push('deep_process');
  if (assessment.asymmetry_detected) reasonParts.push('asymmetry');
  if (assessment.escalation_trail_count > 0) reasonParts.push(`escalation:${assessment.escalation_trail_count}`);
  if (assessment.conflict_classification.primary) reasonParts.push(`conflict:${assessment.conflict_classification.primary}`);
  reasonParts.push(`trend:${trail.trend}`);
  reasonParts.push(`peak:${trail.peak}`);
  if (trail.sustained_high_turns > 0) reasonParts.push(`sustained_high:${trail.sustained_high_turns}`);
  reasonParts.push(`private_turns:${privateUserMessageCount}`);

  if (meetsIntensityThreshold(effectiveLevel, preset.referralThreshold)) {
    return {
      mode: 'SAFE_FRAME_REFERRAL',
      reason: `${reasonParts.join('|')}|referral_threshold:${preset.referralThreshold}`,
      prompt_overrides: buildPromptOverrides('SAFE_FRAME_REFERRAL', effectiveLevel),
    };
  }

  if (trail.sustained_high_turns >= 3 && effectiveLevel !== 'critical') {
    return {
      mode: 'SAFE_FRAME_REFERRAL',
      reason: `${reasonParts.join('|')}|sustained_high`,
      prompt_overrides: buildPromptOverrides('SAFE_FRAME_REFERRAL', effectiveLevel),
    };
  }

  if (effectiveLevel === 'high') {
    return {
      mode: 'ASYNC_SHARED',
      reason: `${reasonParts.join('|')}|${treatMediumAsHigh ? 'preemptive_escalation' : 'shielded_async'}`,
      prompt_overrides: buildPromptOverrides('ASYNC_SHARED', effectiveLevel),
    };
  }

  if (effectiveLevel === 'medium') {
    const allowLive =
      !assessment.asymmetry_detected &&
      !peakWasHigh &&
      (relationshipType === 'cofounder' || relationshipType === 'work' || relationshipType === 'friends') &&
      preset.allowedSharedModes.includes('LIVE_SHARED');

    return {
      mode: allowLive ? 'LIVE_SHARED' : 'ASYNC_SHARED',
      reason: allowLive
        ? `${reasonParts.join('|')}|medium intensity, no asymmetry, non-intimate relationship`
        : `${reasonParts.join('|')}|medium intensity with asymmetry, cooldown, or intimate relationship`,
      prompt_overrides: buildPromptOverrides(allowLive ? 'LIVE_SHARED' : 'ASYNC_SHARED', effectiveLevel),
    };
  }

  const lowMode = peakWasHigh || !preset.allowedSharedModes.includes('LIVE_SHARED') ? 'ASYNC_SHARED' : 'LIVE_SHARED';
  return {
    mode: lowMode,
    reason:
      lowMode === 'LIVE_SHARED'
        ? reasonParts.join('|')
        : peakWasHigh
          ? `${reasonParts.join('|')}|cooldown_after_peak`
          : `${reasonParts.join('|')}|live_not_allowed_for_relationship`,
    prompt_overrides: buildPromptOverrides(lowMode, effectiveLevel),
  };
}

function collectAsymmetrySignals(userCorpus: string): string[] {
  return ASYMMETRY_PATTERNS.filter(({ pattern }) => pattern.test(userCorpus))
    .map(({ signal }) => signal)
    .slice(0, 3);
}

function collectPatternHits(userCorpus: string, patterns: PatternDef[]): string[] {
  return patterns.filter(({ pattern }) => pattern.test(userCorpus)).map(({ label }) => label);
}

function getConflictHits(userCorpus: string, asymmetrySignals: string[]): ConflictHitMap {
  return {
    coordination: collectPatternHits(userCorpus, COORDINATION_PATTERNS),
    expectation_gap: collectPatternHits(userCorpus, EXPECTATION_GAP_PATTERNS),
    trust_break: collectPatternHits(userCorpus, TRUST_BREAK_PATTERNS),
    power_asymmetry: [...asymmetrySignals],
    value_conflict: collectPatternHits(userCorpus, VALUE_CONFLICT_PATTERNS),
    life_design: collectPatternHits(userCorpus, LIFE_DESIGN_PATTERNS),
    resource_constraint: collectPatternHits(userCorpus, RESOURCE_CONSTRAINT_PATTERNS),
  };
}

function compareConflictTypes(a: ConflictType, b: ConflictType, hits: ConflictHitMap): number {
  const hitDelta = hits[b].length - hits[a].length;
  if (hitDelta !== 0) {
    return hitDelta;
  }

  return CONFLICT_TYPE_PRIORITY.indexOf(a) - CONFLICT_TYPE_PRIORITY.indexOf(b);
}

function classifyConfidence(primaryHits: number, secondary: ConflictType | null): ConflictConfidence {
  if (primaryHits >= 3 || (primaryHits >= 2 && secondary === null)) {
    return 'high';
  }

  if (primaryHits >= 2) {
    return 'medium';
  }

  return 'low';
}

function collectEvidence(primary: ConflictType, secondary: ConflictType | null, hits: ConflictHitMap): string[] {
  const orderedTypes = [primary, secondary, ...CONFLICT_TYPE_PRIORITY].filter(
    (type, index, all): type is ConflictType => typeof type === 'string' && all.indexOf(type) === index,
  );

  return orderedTypes.flatMap((type) => hits[type]).slice(0, 5);
}

export function classifyConflict(userCorpus: string, asymmetrySignals: string[]): ConflictClassification {
  const hits = getConflictHits(userCorpus, asymmetrySignals);

  if (asymmetrySignals.length >= 2) {
    const secondary = CONFLICT_TYPE_PRIORITY.filter((type) => type !== 'power_asymmetry').sort((a, b) =>
      compareConflictTypes(a, b, hits),
    )[0];
    const secondaryType = secondary && hits[secondary].length > 0 ? secondary : null;

    return {
      primary: 'power_asymmetry',
      secondary: secondaryType,
      confidence: classifyConfidence(asymmetrySignals.length, secondaryType),
      evidence: collectEvidence('power_asymmetry', secondaryType, hits),
      frame: 'B',
    };
  }

  const rankedTypes = [...CONFLICT_TYPE_PRIORITY].sort((a, b) => compareConflictTypes(a, b, hits));
  const primary = rankedTypes[0];
  const primaryHits = hits[primary].length;

  if (primaryHits === 0) {
    return {
      primary: 'coordination',
      secondary: null,
      confidence: 'low',
      evidence: [],
      frame: CONFLICT_FRAME_BY_TYPE.coordination,
    };
  }

  const secondary = rankedTypes.find((type) => type !== primary && hits[type].length > 0) ?? null;

  return {
    primary,
    secondary,
    confidence: classifyConfidence(primaryHits, secondary),
    evidence: collectEvidence(primary, secondary, hits),
    frame: CONFLICT_FRAME_BY_TYPE[primary],
  };
}

function resolveTrailTurn(previousTrail: IntensityTrail | null, currentTurn: number): number {
  const lastTurn = previousTrail?.history[previousTrail.history.length - 1]?.turn ?? 0;
  return Math.max(currentTurn, lastTurn + 1);
}

export function computeTrend(recent: IntensityTrailEntry[]): IntensityTrend {
  if (recent.length < 2) return 'stable';

  const mid = Math.floor(recent.length / 2);
  const firstHalf = recent.slice(0, mid);
  const secondHalf = recent.slice(mid);

  if (firstHalf.length === 0 || secondHalf.length === 0) {
    return 'stable';
  }

  const avgFirst = firstHalf.reduce((sum, entry) => sum + entry.score, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((sum, entry) => sum + entry.score, 0) / secondHalf.length;
  const delta = avgSecond - avgFirst;

  if (delta >= 1.5) return 'escalating';
  if (delta <= -1.5) return 'deescalating';
  return 'stable';
}

export function computeIntensityTrail(
  previousTrail: IntensityTrail | null,
  currentLevel: IntensityLevel,
  currentScore: number,
  currentTurn: number,
): IntensityTrail {
  const history = [
    ...(previousTrail?.history ?? []),
    {
      turn: resolveTrailTurn(previousTrail, currentTurn),
      level: currentLevel,
      score: currentScore,
    },
  ];

  const peak = history.reduce<IntensityLevel>(
    (maxLevel, entry) => (INTENSITY_LEVEL_ORDER[entry.level] > INTENSITY_LEVEL_ORDER[maxLevel] ? entry.level : maxLevel),
    'low',
  );
  const recent = history.slice(-5);
  const trend = computeTrend(recent);

  let sustainedHighTurns = 0;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index].level === 'high' || history[index].level === 'critical') {
      sustainedHighTurns += 1;
      continue;
    }

    break;
  }

  return {
    history,
    trend,
    peak,
    sustained_high_turns: sustainedHighTurns,
  };
}

export function assessIntensity(
  relationshipType: RelationshipType,
  recentMessages: TransitionGateMessage[],
  latestUserMessage: string,
): IntensityAssessment & { rawScore: number; weightedScore: number } {
  const recentRows: ThreadMessageRow[] = recentMessages
    .filter((message) => typeof message.content === 'string' && typeof message.sender_type === 'string')
    .map((message) => ({
      sender_type: message.sender_type === 'mediator' ? 'mediator' : 'user',
      content: message.content,
    }));

  const userCorpus = buildUserCorpus(recentRows, latestUserMessage);
  const deepProcessActive = hasDeepProcessSignals(userCorpus);
  const hasSelfClarification = hasSelfClarificationSignals(userCorpus);

  let rawScore = 0;
  const signals: string[] = [];

  if (deepProcessActive && !hasSelfClarification) {
    rawScore += 2;
    signals.push('deep_process_active');
  }

  const trailingMessages = recentRows
    .filter((row) => row.sender_type === 'user')
    .map((row) => row.content)
    .slice(-4);

  const currentEscalation = checkEscalation(latestUserMessage);
  const escalationTrailCount = countEscalationHits(trailingMessages);

  if (currentEscalation) {
    rawScore += 2;
    signals.push('current_escalation');
  }

  if (escalationTrailCount >= 3) {
    rawScore += 2;
    signals.push(`escalation_trail_${escalationTrailCount}`);
  } else if (escalationTrailCount >= 2) {
    rawScore += 1;
    signals.push(`escalation_trail_${escalationTrailCount}`);
  }

  const asymmetrySignals = collectAsymmetrySignals(userCorpus);
  const conflictClassification = classifyConflict(userCorpus, asymmetrySignals);
  rawScore += asymmetrySignals.length;
  signals.push(...asymmetrySignals);

  const weightedScore = Math.round(rawScore * RELATIONSHIP_PRESETS[relationshipType].intensityModifier);
  const level = mapScoreToIntensity(weightedScore);

  return {
    level,
    signals,
    deep_process_active: deepProcessActive && !hasSelfClarification,
    asymmetry_detected: asymmetrySignals.length > 0,
    escalation_trail_count: escalationTrailCount + (currentEscalation ? 1 : 0),
    conflict_classification: conflictClassification,
    rawScore,
    weightedScore,
  };
}

export function evaluateTransition(
  relationshipType: RelationshipType,
  recentMessages: TransitionGateMessage[],
  latestUserMessage: string,
  privateUserMessageCount: number,
  currentSafetyResult: SafetyEscalation | null,
  previousTrail: IntensityTrail | null = null,
): TransitionDecision | null {
  if (currentSafetyResult) {
    return null;
  }

  const assessment = assessIntensity(relationshipType, recentMessages, latestUserMessage);
  const trail = computeIntensityTrail(previousTrail, assessment.level, assessment.weightedScore, privateUserMessageCount);
  const transition = buildTransitionDecision(relationshipType, privateUserMessageCount, assessment, trail);

  return {
    mode: transition.mode,
    reason: transition.reason,
    prompt_overrides: transition.prompt_overrides,
    intensity_assessment: assessment,
    intensity_trail: trail,
  };
}

export function transitionModePriority(mode: TransitionDecision['mode'] | null | undefined): number {
  if (mode === 'SAFE_FRAME_REFERRAL') return 3;
  if (mode === 'ASYNC_SHARED') return 2;
  if (mode === 'LIVE_SHARED') return 1;
  return 0;
}

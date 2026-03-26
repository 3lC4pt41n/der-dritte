#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Fills missing i18n keys in all locale files.
 * Uses English as source text with human-quality translations per language.
 */

const fs = require('node:fs');
const path = require('node:path');

const localesDir = path.join(__dirname, '..', 'src', 'i18n', 'locales');

// Translations for all 34 missing keys across 20 languages
// Grouped by namespace → key → { lang: translation }
const TRANSLATIONS = {
  common: {
    cancel: {
      ar: 'إلغاء', bn: 'বাতিল', da: 'Annullér', es: 'Cancelar', fa: 'لغو',
      fr: 'Annuler', he: 'ביטול', hi: 'रद्द करें', id: 'Batal', it: 'Annulla',
      ja: 'キャンセル', ko: '취소', nl: 'Annuleren', pl: 'Anuluj', pt: 'Cancelar',
      ru: 'Отмена', tr: 'İptal', uk: 'Скасувати', ur: 'منسوخ کریں', zh: '取消',
    },
    save: {
      ar: 'حفظ', bn: 'সংরক্ষণ', da: 'Gem', es: 'Guardar', fa: 'ذخیره',
      fr: 'Enregistrer', he: 'שמירה', hi: 'सहेजें', id: 'Simpan', it: 'Salva',
      ja: '保存', ko: '저장', nl: 'Opslaan', pl: 'Zapisz', pt: 'Salvar',
      ru: 'Сохранить', tr: 'Kaydet', uk: 'Зберегти', ur: 'محفوظ کریں', zh: '保存',
    },
  },
  roomTabs: {
    chat: {
      ar: 'محادثة', bn: 'চ্যাট', da: 'Chat', es: 'Chat', fa: 'گفتگو',
      fr: 'Chat', he: "צ'אט", hi: 'चैट', id: 'Obrolan', it: 'Chat',
      ja: 'チャット', ko: '채팅', nl: 'Chat', pl: 'Czat', pt: 'Chat',
      ru: 'Чат', tr: 'Sohbet', uk: 'Чат', ur: 'چیٹ', zh: '聊天',
    },
    essences: {
      ar: 'الجوهر', bn: 'সারাংশ', da: 'Essenser', es: 'Esencias', fa: 'جوهرها',
      fr: 'Essences', he: 'תמציות', hi: 'सार', id: 'Esensi', it: 'Essenze',
      ja: 'エッセンス', ko: '에센스', nl: 'Essenties', pl: 'Esencje', pt: 'Essências',
      ru: 'Эссенции', tr: 'Özler', uk: 'Есенції', ur: 'جوہر', zh: '精华',
    },
  },
  nav: {
    memoryInsight: {
      ar: 'ذكرياتي', bn: 'আমার স্মৃতি', da: 'Mine erindringer', es: 'Mis recuerdos', fa: 'خاطرات من',
      fr: 'Mes souvenirs', he: 'הזיכרונות שלי', hi: 'मेरी यादें', id: 'Kenangan saya', it: 'I miei ricordi',
      ja: '私の記憶', ko: '나의 기억', nl: 'Mijn herinneringen', pl: 'Moje wspomnienia', pt: 'Minhas memórias',
      ru: 'Мои воспоминания', tr: 'Anılarım', uk: 'Мої спогади', ur: 'میری یادیں', zh: '我的记忆',
    },
  },
  memoryConsent: {
    title: {
      ar: 'الذاكرة والخصوصية', bn: 'স্মৃতি ও গোপনীয়তা', da: 'Hukommelse og privatliv', es: 'Memoria y privacidad', fa: 'حافظه و حریم خصوصی',
      fr: 'Mémoire et confidentialité', he: 'זיכרון ופרטיות', hi: 'स्मृति और गोपनीयता', id: 'Memori dan privasi', it: 'Memoria e privacy',
      ja: 'メモリーとプライバシー', ko: '기억 및 개인정보', nl: 'Geheugen en privacy', pl: 'Pamięć i prywatność', pt: 'Memória e privacidade',
      ru: 'Память и конфиденциальность', tr: 'Hafıza ve gizlilik', uk: "Пам'ять і конфіденційність", ur: 'یادداشت اور رازداری', zh: '记忆与隐私',
    },
    settingsDesc: {
      ar: 'إدارة ذاكرة الجلسة وملفات الأمان', bn: 'সেশন মেমরি এবং নিরাপত্তা প্রোফাইল পরিচালনা করুন', da: 'Administrér sessionshukommelse og sikkerhedsprofiler', es: 'Gestionar la memoria de sesión y los perfiles de seguridad', fa: 'مدیریت حافظه جلسه و پروفایل‌های امنیتی',
      fr: 'Gérer la mémoire de session et les profils de sécurité', he: 'נהל/י זיכרון מפגש ופרופילי בטיחות', hi: 'सत्र स्मृति और सुरक्षा प्रोफ़ाइल प्रबंधित करें', id: 'Kelola memori sesi dan profil keamanan', it: 'Gestisci la memoria della sessione e i profili di sicurezza',
      ja: 'セッションメモリーと安全プロファイルを管理', ko: '세션 기억 및 안전 프로필 관리', nl: 'Beheer sessiegeheugen en veiligheidsprofielen', pl: 'Zarządzaj pamięcią sesji i profilami bezpieczeństwa', pt: 'Gerenciar memória de sessão e perfis de segurança',
      ru: 'Управление памятью сессий и профилями безопасности', tr: 'Oturum hafızasını ve güvenlik profillerini yönet', uk: "Керування пам'яттю сесій і профілями безпеки", ur: 'سیشن میموری اور حفاظتی پروفائلز کا انتظام', zh: '管理会话记忆和安全配置',
    },
    description: {
      ar: 'يمكن لـ Der Dritte تذكّر أنماط من محادثات سابقة لدعمك بشكل أفضل. أنت تقرر ما إذا كانت هذه الذكريات تُحفظ وكيف.',
      bn: 'Der Dritte পূর্ববর্তী কথোপকথনের ধরণগুলি মনে রাখতে পারে আপনাকে আরও ভালভাবে সহায়তা করতে। আপনি সিদ্ধান্ত নেন এই স্মৃতিগুলি সংরক্ষণ করা হবে কিনা এবং কীভাবে।',
      da: 'Der Dritte kan huske mønstre fra tidligere samtaler for bedre at kunne støtte dig. Du bestemmer, om og hvordan disse erindringer gemmes.',
      es: 'Der Dritte puede recordar patrones de conversaciones anteriores para apoyarte mejor. Tú decides si se guardan estos recuerdos y cómo.',
      fa: 'Der Dritte می‌تواند الگوهایی از مکالمات قبلی را به خاطر بسپارد تا بهتر از شما حمایت کند. شما تصمیم می‌گیرید که آیا و چگونه این خاطرات ذخیره شوند.',
      fr: 'Der Dritte peut se souvenir de schémas issus de conversations précédentes pour mieux vous accompagner. Vous décidez si et comment ces souvenirs sont conservés.',
      he: 'Der Dritte יכול לזכור דפוסים משיחות קודמות כדי לתמוך בך טוב יותר. את/ה מחליט/ה אם ואיך זיכרונות אלה נשמרים.',
      hi: 'Der Dritte पिछली बातचीत के पैटर्न याद रख सकता है ताकि आपकी बेहतर सहायता कर सके। आप तय करते हैं कि ये यादें सहेजी जाएं या नहीं और कैसे।',
      id: 'Der Dritte dapat mengingat pola dari percakapan sebelumnya untuk mendukung Anda dengan lebih baik. Anda yang memutuskan apakah dan bagaimana kenangan ini disimpan.',
      it: 'Der Dritte può ricordare schemi dalle conversazioni precedenti per supportarti meglio. Decidi tu se e come questi ricordi vengono salvati.',
      ja: 'Der Dritteは過去の会話のパターンを記憶し、より良いサポートを提供できます。記憶の保存方法はあなたが決めます。',
      ko: 'Der Dritte는 이전 대화의 패턴을 기억하여 더 나은 지원을 제공할 수 있습니다. 이러한 기억의 저장 여부와 방법은 당신이 결정합니다.',
      nl: 'Der Dritte kan patronen uit eerdere gesprekken onthouden om je beter te ondersteunen. Jij bepaalt of en hoe deze herinneringen worden opgeslagen.',
      pl: 'Der Dritte może pamiętać wzorce z wcześniejszych rozmów, aby lepiej Cię wspierać. Ty decydujesz, czy i jak te wspomnienia są zapisywane.',
      pt: 'Der Dritte pode lembrar padrões de conversas anteriores para apoiá-lo melhor. Você decide se e como essas memórias são armazenadas.',
      ru: 'Der Dritte может запоминать закономерности из прошлых разговоров, чтобы лучше вас поддерживать. Вы решаете, сохранять ли и как эти воспоминания.',
      tr: 'Der Dritte, sizi daha iyi desteklemek için önceki konuşmalardan kalıpları hatırlayabilir. Bu anıların kaydedilip kaydedilmeyeceğine ve nasıl kaydedileceğine siz karar verirsiniz.',
      uk: 'Der Dritte може запам\'ятовувати патерни з попередніх розмов, щоб краще вас підтримувати. Ви вирішуєте, чи зберігати ці спогади і яким чином.',
      ur: 'Der Dritte پچھلی گفتگو سے پیٹرن یاد رکھ سکتا ہے تاکہ آپ کی بہتر مدد کر سکے۔ آپ فیصلہ کرتے ہیں کہ یہ یادیں محفوظ ہوں یا نہیں اور کیسے۔',
      zh: 'Der Dritte可以记住之前对话中的模式，以更好地支持你。你决定是否以及如何保存这些记忆。',
    },
    consentLabel: {
      ar: 'ذاكرة الجلسة', bn: 'সেশন মেমরি', da: 'Sessionshukommelse', es: 'Memoria de sesión', fa: 'حافظه جلسه',
      fr: 'Mémoire de session', he: 'זיכרון מפגש', hi: 'सत्र स्मृति', id: 'Memori sesi', it: 'Memoria della sessione',
      ja: 'セッションメモリー', ko: '세션 기억', nl: 'Sessiegeheugen', pl: 'Pamięć sesji', pt: 'Memória de sessão',
      ru: 'Память сессии', tr: 'Oturum hafızası', uk: "Пам'ять сесії", ur: 'سیشن میموری', zh: '会话记忆',
    },
    consentHint: {
      ar: 'يسمح للوسيط بالتعرف على أنماط من جلسات سابقة ودمجها بلطف. لا اقتباسات حرفية، فقط ملاحظات منظمة.',
      bn: 'মধ্যস্থতাকারীকে পূর্ববর্তী সেশন থেকে ধরণগুলি চিনতে এবং আলতোভাবে অন্তর্ভুক্ত করতে দেয়। কোনো শব্দানুবাদ উদ্ধৃতি নয়, শুধুমাত্র কাঠামোবদ্ধ পর্যবেক্ষণ।',
      da: 'Tillader mediatoren at genkende mønstre fra tidligere sessioner og forsigtigt inddrage dem. Ingen ordret citering, kun strukturerede observationer.',
      es: 'Permite al mediador reconocer patrones de sesiones anteriores e incorporarlos con cuidado. Sin citas textuales, solo observaciones estructuradas.',
      fa: 'به میانجی اجازه می‌دهد الگوهایی از جلسات قبلی را بشناسد و به آرامی وارد کند. بدون نقل‌قول مستقیم، فقط مشاهدات ساختارمند.',
      fr: 'Permet au médiateur de reconnaître des schémas de sessions précédentes et de les intégrer avec douceur. Pas de citations textuelles, uniquement des observations structurées.',
      he: 'מאפשר/ת למגשר/ת לזהות דפוסים ממפגשים קודמים ולשלב אותם בעדינות. ללא ציטוטים מילוליים, רק תצפיות מובנות.',
      hi: 'मध्यस्थ को पिछले सत्रों के पैटर्न पहचानने और उन्हें सावधानी से शामिल करने की अनुमति देता है। कोई शाब्दिक उद्धरण नहीं, केवल संरचित अवलोकन।',
      id: 'Memungkinkan mediator mengenali pola dari sesi sebelumnya dan memasukkannya dengan lembut. Tanpa kutipan langsung, hanya observasi terstruktur.',
      it: 'Permette al mediatore di riconoscere schemi dalle sessioni precedenti e integrarli con delicatezza. Nessuna citazione testuale, solo osservazioni strutturate.',
      ja: 'メディエーターが以前のセッションのパターンを認識し、穏やかに取り入れることを許可します。逐語的な引用はなく、構造化された観察のみです。',
      ko: '중재자가 이전 세션의 패턴을 인식하고 부드럽게 반영할 수 있도록 합니다. 직접 인용 없이 구조화된 관찰만 사용됩니다.',
      nl: 'Staat de mediator toe patronen uit eerdere sessies te herkennen en zachtjes te integreren. Geen letterlijke citaten, alleen gestructureerde observaties.',
      pl: 'Pozwala mediatorowi rozpoznawać wzorce z wcześniejszych sesji i delikatnie je uwzględniać. Bez dosłownych cytatów, tylko ustrukturyzowane obserwacje.',
      pt: 'Permite ao mediador reconhecer padrões de sessões anteriores e incorporá-los com cuidado. Sem citações literais, apenas observações estruturadas.',
      ru: 'Позволяет медиатору распознавать закономерности из предыдущих сессий и мягко их учитывать. Без дословных цитат, только структурированные наблюдения.',
      tr: 'Arabulucunun önceki oturumlardan kalıpları tanımasına ve bunları nazikçe dahil etmesine olanak tanır. Birebir alıntı yok, yalnızca yapılandırılmış gözlemler.',
      uk: 'Дозволяє медіатору розпізнавати патерни з попередніх сесій і делікатно їх враховувати. Без дослівних цитат, лише структуровані спостереження.',
      ur: 'ثالث کو پچھلے سیشنز سے پیٹرن پہچاننے اور نرمی سے شامل کرنے کی اجازت دیتا ہے۔ لفظ بہ لفظ حوالے نہیں، صرف ساختی مشاہدات۔',
      zh: '允许调解员识别以前会话的模式并温和地纳入其中。不使用逐字引用，仅使用结构化观察。',
    },
    safetyLabel: {
      ar: 'الاعتراض على ملف الأمان', bn: 'নিরাপত্তা প্রোফাইলে আপত্তি', da: 'Indsigelse mod sikkerhedsprofil', es: 'Oponerse al perfil de seguridad', fa: 'اعتراض به پروفایل امنیتی',
      fr: 'Refuser le profil de sécurité', he: 'התנגדות לפרופיל בטיחות', hi: 'सुरक्षा प्रोफ़ाइल पर आपत्ति', id: 'Menolak profil keamanan', it: 'Opposizione al profilo di sicurezza',
      ja: '安全プロファイルに異議を申し立てる', ko: '안전 프로필 반대', nl: 'Bezwaar tegen veiligheidsprofiel', pl: 'Sprzeciw wobec profilu bezpieczeństwa', pt: 'Opor-se ao perfil de segurança',
      ru: 'Возразить против профиля безопасности', tr: 'Güvenlik profiline itiraz et', uk: 'Заперечити проти профілю безпеки', ur: 'حفاظتی پروفائل پر اعتراض', zh: '反对安全配置',
    },
    safetyHint: {
      ar: 'يعترض على تخزين بيانات تصعيد الأمان (GDPR المادة 21). قد يؤثر هذا على الحماية في الجلسات المستقبلية.',
      bn: 'নিরাপত্তা এসকেলেশন ডেটা সংরক্ষণে আপত্তি জানায় (GDPR অনুচ্ছেদ 21)। এটি ভবিষ্যতের সেশনে সুরক্ষাকে প্রভাবিত করতে পারে।',
      da: 'Gør indsigelse mod lagring af sikkerhedseskaleringsdata (GDPR art. 21). Dette kan påvirke beskyttelsen i fremtidige sessioner.',
      es: 'Se opone al almacenamiento de datos de escalada de seguridad (RGPD art. 21). Esto puede afectar la protección en sesiones futuras.',
      fa: 'با ذخیره داده‌های تشدید امنیتی مخالفت می‌کند (GDPR ماده 21). این ممکن است بر حفاظت در جلسات آینده تأثیر بگذارد.',
      fr: "S'oppose au stockage des données d'escalade de sécurité (RGPD art. 21). Cela peut affecter la protection lors de sessions futures.",
      he: 'מתנגד/ת לאחסון נתוני הסלמת בטיחות (GDPR סעיף 21). זה עלול להשפיע על ההגנה במפגשים עתידיים.',
      hi: 'सुरक्षा वृद्धि डेटा के भंडारण पर आपत्ति करता है (GDPR अनुच्छेद 21)। यह भविष्य के सत्रों में सुरक्षा को प्रभावित कर सकता है।',
      id: 'Menolak penyimpanan data eskalasi keamanan (GDPR Pasal 21). Ini dapat memengaruhi perlindungan di sesi mendatang.',
      it: "Si oppone alla memorizzazione dei dati di escalation di sicurezza (GDPR art. 21). Questo può influire sulla protezione nelle sessioni future.",
      ja: '安全エスカレーションデータの保存に異議を申し立てます（GDPR第21条）。これは将来のセッションでの保護に影響する場合があります。',
      ko: '안전 에스컬레이션 데이터 저장에 반대합니다(GDPR 제21조). 향후 세션의 보호에 영향을 미칠 수 있습니다.',
      nl: 'Maakt bezwaar tegen opslag van veiligheidsescalatiegegevens (AVG art. 21). Dit kan de bescherming in toekomstige sessies beïnvloeden.',
      pl: 'Sprzeciwia się przechowywaniu danych eskalacji bezpieczeństwa (RODO art. 21). Może to wpłynąć na ochronę w przyszłych sesjach.',
      pt: 'Opõe-se ao armazenamento de dados de escalada de segurança (RGPD art. 21). Isso pode afetar a proteção em sessões futuras.',
      ru: 'Возражает против хранения данных об эскалации безопасности (GDPR ст. 21). Это может повлиять на защиту в будущих сессиях.',
      tr: 'Güvenlik tırmanma verilerinin saklanmasına itiraz eder (KVKK/GDPR madde 21). Bu, gelecek oturumlardaki korumayı etkileyebilir.',
      uk: 'Заперечує проти зберігання даних ескалації безпеки (GDPR ст. 21). Це може вплинути на захист у майбутніх сесіях.',
      ur: 'حفاظتی اضافے کے ڈیٹا کو محفوظ کرنے پر اعتراض کرتا ہے (GDPR آرٹیکل 21)۔ یہ مستقبل کے سیشنز میں تحفظ کو متاثر کر سکتا ہے۔',
      zh: '反对存储安全升级数据（GDPR第21条）。这可能会影响未来会话中的保护。',
    },
    infoText: {
      ar: 'يتم تخزين ذكرياتك كملاحظات منظمة — وليس كاقتباسات حرفية. يمكنك حذفها في أي وقت. تُحذف ملفات الأمان تلقائيًا بعد 12 شهرًا. الأساس القانوني: المادة 6(1)(أ) (الموافقة) والمادة 6(1)(و) (المصلحة المشروعة لملفات الأمان).',
      bn: 'আপনার স্মৃতিগুলি কাঠামোবদ্ধ পর্যবেক্ষণ হিসাবে সংরক্ষিত হয় — কখনই শব্দানুবাদ উদ্ধৃতি হিসাবে নয়। আপনি যেকোনো সময় সেগুলি মুছে ফেলতে পারেন। নিরাপত্তা প্রোফাইলগুলি 12 মাস পরে স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়। আইনি ভিত্তি: অনুচ্ছেদ 6(1)(a) (সম্মতি) এবং অনুচ্ছেদ 6(1)(f) (নিরাপত্তা প্রোফাইলের জন্য বৈধ স্বার্থ)।',
      da: 'Dine erindringer gemmes som strukturerede observationer — aldrig som ordret citater. Du kan slette dem når som helst. Sikkerhedsprofiler slettes automatisk efter 12 måneder. Retsgrundlag: Art. 6(1)(a) (samtykke) og Art. 6(1)(f) (berettiget interesse for sikkerhedsprofiler).',
      es: 'Tus recuerdos se almacenan como observaciones estructuradas — nunca como citas textuales. Puedes eliminarlos en cualquier momento. Los perfiles de seguridad se eliminan automáticamente después de 12 meses. Base legal: Art. 6(1)(a) (consentimiento) y Art. 6(1)(f) (interés legítimo para perfiles de seguridad).',
      fa: 'خاطرات شما به صورت مشاهدات ساختارمند ذخیره می‌شوند — هرگز به صورت نقل‌قول مستقیم. شما می‌توانید هر زمان آن‌ها را حذف کنید. پروفایل‌های امنیتی پس از 12 ماه به صورت خودکار حذف می‌شوند. مبنای حقوقی: ماده 6(1)(الف) (رضایت) و ماده 6(1)(و) (منفعت مشروع برای پروفایل‌های امنیتی).',
      fr: 'Vos souvenirs sont conservés sous forme d\'observations structurées — jamais sous forme de citations textuelles. Vous pouvez les supprimer à tout moment. Les profils de sécurité sont automatiquement supprimés après 12 mois. Base juridique : Art. 6(1)(a) (consentement) et Art. 6(1)(f) (intérêt légitime pour les profils de sécurité).',
      he: 'הזיכרונות שלך נשמרים כתצפיות מובנות — לעולם לא כציטוטים מילוליים. ניתן למחוק אותם בכל עת. פרופילי בטיחות נמחקים אוטומטית לאחר 12 חודשים. בסיס משפטי: סעיף 6(1)(א) (הסכמה) וסעיף 6(1)(ו) (אינטרס לגיטימי לפרופילי בטיחות).',
      hi: 'आपकी यादें संरचित अवलोकनों के रूप में सहेजी जाती हैं — कभी शाब्दिक उद्धरण के रूप में नहीं। आप उन्हें किसी भी समय हटा सकते हैं। सुरक्षा प्रोफ़ाइल 12 महीने बाद स्वचालित रूप से हटा दिए जाते हैं। कानूनी आधार: अनुच्छेद 6(1)(a) (सहमति) और अनुच्छेद 6(1)(f) (सुरक्षा प्रोफ़ाइल के लिए वैध हित)।',
      id: 'Kenangan Anda disimpan sebagai observasi terstruktur — bukan kutipan langsung. Anda dapat menghapusnya kapan saja. Profil keamanan dihapus secara otomatis setelah 12 bulan. Dasar hukum: Pasal 6(1)(a) (persetujuan) dan Pasal 6(1)(f) (kepentingan sah untuk profil keamanan).',
      it: 'I tuoi ricordi vengono salvati come osservazioni strutturate — mai come citazioni testuali. Puoi eliminarli in qualsiasi momento. I profili di sicurezza vengono eliminati automaticamente dopo 12 mesi. Base giuridica: Art. 6(1)(a) (consenso) e Art. 6(1)(f) (interesse legittimo per i profili di sicurezza).',
      ja: 'あなたの記憶は構造化された観察として保存されます。逐語的な引用としては保存されません。いつでも削除できます。安全プロファイルは12か月後に自動的に削除されます。法的根拠：第6条(1)(a)（同意）および第6条(1)(f)（安全プロファイルの正当な利益）。',
      ko: '기억은 구조화된 관찰로 저장되며, 직접 인용으로 저장되지 않습니다. 언제든지 삭제할 수 있습니다. 안전 프로필은 12개월 후 자동으로 삭제됩니다. 법적 근거: 제6조(1)(a)(동의) 및 제6조(1)(f)(안전 프로필에 대한 정당한 이익).',
      nl: 'Je herinneringen worden opgeslagen als gestructureerde observaties — nooit als letterlijke citaten. Je kunt ze op elk moment verwijderen. Veiligheidsprofielen worden automatisch na 12 maanden verwijderd. Rechtsgrondslag: Art. 6(1)(a) (toestemming) en Art. 6(1)(f) (gerechtvaardigd belang voor veiligheidsprofielen).',
      pl: 'Twoje wspomnienia są przechowywane jako ustrukturyzowane obserwacje — nigdy jako dosłowne cytaty. Możesz je usunąć w dowolnym momencie. Profile bezpieczeństwa są automatycznie usuwane po 12 miesiącach. Podstawa prawna: Art. 6 ust. 1 lit. a (zgoda) i Art. 6 ust. 1 lit. f (uzasadniony interes w przypadku profili bezpieczeństwa).',
      pt: 'Suas memórias são armazenadas como observações estruturadas — nunca como citações literais. Você pode excluí-las a qualquer momento. Perfis de segurança são excluídos automaticamente após 12 meses. Base legal: Art. 6(1)(a) (consentimento) e Art. 6(1)(f) (interesse legítimo para perfis de segurança).',
      ru: 'Ваши воспоминания сохраняются как структурированные наблюдения — никогда как дословные цитаты. Вы можете удалить их в любое время. Профили безопасности автоматически удаляются через 12 месяцев. Правовая основа: ст. 6(1)(a) (согласие) и ст. 6(1)(f) (законный интерес для профилей безопасности).',
      tr: 'Anılarınız yapılandırılmış gözlemler olarak saklanır — asla birebir alıntı olarak değil. İstediğiniz zaman silebilirsiniz. Güvenlik profilleri 12 ay sonra otomatik olarak silinir. Hukuki dayanak: Madde 6(1)(a) (onay) ve Madde 6(1)(f) (güvenlik profilleri için meşru menfaat).',
      uk: 'Ваші спогади зберігаються як структуровані спостереження — ніколи як дослівні цитати. Ви можете видалити їх у будь-який час. Профілі безпеки автоматично видаляються через 12 місяців. Правова основа: ст. 6(1)(а) (згода) та ст. 6(1)(е) (законний інтерес для профілів безпеки).',
      ur: 'آپ کی یادیں ساختی مشاہدات کے طور پر محفوظ ہوتی ہیں — کبھی لفظ بہ لفظ حوالے کے طور پر نہیں۔ آپ انہیں کسی بھی وقت حذف کر سکتے ہیں۔ حفاظتی پروفائلز 12 ماہ بعد خودکار طور پر حذف ہو جاتے ہیں۔ قانونی بنیاد: آرٹیکل 6(1)(a) (رضامندی) اور آرٹیکل 6(1)(f) (حفاظتی پروفائلز کے لیے جائز مفاد)۔',
      zh: '您的记忆以结构化观察的形式存储——从不以逐字引用的形式。您可以随时删除它们。安全配置会在12个月后自动删除。法律依据：第6条(1)(a)（同意）和第6条(1)(f)（安全配置的合法利益）。',
    },
  },
  memoryInsight: {
    title: {
      ar: 'ذكرياتي', bn: 'আমার স্মৃতি', da: 'Mine erindringer', es: 'Mis recuerdos', fa: 'خاطرات من',
      fr: 'Mes souvenirs', he: 'הזיכרונות שלי', hi: 'मेरी यादें', id: 'Kenangan saya', it: 'I miei ricordi',
      ja: '私の記憶', ko: '나의 기억', nl: 'Mijn herinneringen', pl: 'Moje wspomnienia', pt: 'Minhas memórias',
      ru: 'Мои воспоминания', tr: 'Anılarım', uk: 'Мої спогади', ur: 'میری یادیں', zh: '我的记忆',
    },
    settingsDesc: {
      ar: 'عرض وإدارة ذكرياتك المحفوظة', bn: 'আপনার সংরক্ষিত স্মৃতিগুলি দেখুন এবং পরিচালনা করুন', da: 'Se og administrér dine gemte erindringer', es: 'Ver y gestionar tus recuerdos almacenados', fa: 'خاطرات ذخیره‌شده خود را مشاهده و مدیریت کنید',
      fr: 'Consulter et gérer vos souvenirs enregistrés', he: 'צפייה וניהול של הזיכרונות השמורים שלך', hi: 'अपनी सहेजी गई यादें देखें और प्रबंधित करें', id: 'Lihat dan kelola kenangan tersimpan Anda', it: 'Visualizza e gestisci i tuoi ricordi salvati',
      ja: '保存された記憶を表示・管理する', ko: '저장된 기억 보기 및 관리', nl: 'Bekijk en beheer je opgeslagen herinneringen', pl: 'Przeglądaj i zarządzaj zapisanymi wspomnieniami', pt: 'Visualizar e gerenciar suas memórias armazenadas',
      ru: 'Просмотр и управление сохранёнными воспоминаниями', tr: 'Kayıtlı anılarınızı görüntüleyin ve yönetin', uk: 'Перегляд і керування збереженими спогадами', ur: 'اپنی محفوظ یادیں دیکھیں اور ان کا انتظام کریں', zh: '查看和管理您保存的记忆',
    },
    emptyTitle: {
      ar: 'لا توجد ذكريات بعد', bn: 'এখনও কোনো স্মৃতি নেই', da: 'Ingen erindringer endnu', es: 'Sin recuerdos aún', fa: 'هنوز خاطره‌ای وجود ندارد',
      fr: 'Aucun souvenir pour le moment', he: 'אין זיכרונות עדיין', hi: 'अभी तक कोई यादें नहीं', id: 'Belum ada kenangan', it: 'Nessun ricordo',
      ja: 'まだ記憶がありません', ko: '아직 기억이 없습니다', nl: 'Nog geen herinneringen', pl: 'Brak wspomnień', pt: 'Nenhuma memória ainda',
      ru: 'Воспоминаний пока нет', tr: 'Henüz anı yok', uk: 'Спогадів ще немає', ur: 'ابھی کوئی یادیں نہیں', zh: '暂无记忆',
    },
    emptyDesc: {
      ar: 'لم يخزن Der Dritte أي ذكريات بعد. تُنشأ من ملخصات الجلسات بعد إغلاق الغرفة.',
      bn: 'Der Dritte এখনও কোনো স্মৃতি সংরক্ষণ করেনি। রুম বন্ধ হওয়ার পর সেশন সারাংশ থেকে এগুলি তৈরি হয়।',
      da: 'Der Dritte har endnu ikke gemt nogen erindringer. De oprettes fra sessionsoversigter, når et rum lukkes.',
      es: 'Der Dritte aún no ha almacenado recuerdos. Se crean a partir de resúmenes de sesión cuando se cierra una sala.',
      fa: 'Der Dritte هنوز هیچ خاطره‌ای ذخیره نکرده است. آن‌ها از خلاصه جلسات پس از بسته شدن اتاق ایجاد می‌شوند.',
      fr: "Der Dritte n'a pas encore enregistré de souvenirs. Ils sont créés à partir des résumés de session après la fermeture d'une salle.",
      he: 'Der Dritte עדיין לא שמר זיכרונות. הם נוצרים מסיכומי מפגשים לאחר סגירת חדר.',
      hi: 'Der Dritte ने अभी तक कोई यादें सहेजी नहीं हैं। ये कमरा बंद होने के बाद सत्र सारांश से बनाई जाती हैं।',
      id: 'Der Dritte belum menyimpan kenangan apa pun. Kenangan dibuat dari ringkasan sesi setelah ruangan ditutup.',
      it: 'Der Dritte non ha ancora salvato ricordi. Vengono creati dai riepiloghi delle sessioni dopo la chiusura di una stanza.',
      ja: 'Der Dritteはまだ記憶を保存していません。ルームが閉じられた後、セッションの要約から作成されます。',
      ko: 'Der Dritte는 아직 기억을 저장하지 않았습니다. 방이 닫힌 후 세션 요약에서 생성됩니다.',
      nl: 'Der Dritte heeft nog geen herinneringen opgeslagen. Ze worden aangemaakt uit sessiesamenvattingen nadat een kamer is gesloten.',
      pl: 'Der Dritte nie zapisał jeszcze żadnych wspomnień. Są tworzone z podsumowań sesji po zamknięciu pokoju.',
      pt: 'Der Dritte ainda não armazenou memórias. Elas são criadas a partir de resumos de sessão após o fechamento de uma sala.',
      ru: 'Der Dritte ещё не сохранил воспоминаний. Они создаются из сводок сессий после закрытия комнаты.',
      tr: 'Der Dritte henüz hiçbir anı saklamadı. Anılar, bir oda kapandıktan sonra oturum özetlerinden oluşturulur.',
      uk: 'Der Dritte ще не зберіг жодних спогадів. Вони створюються з підсумків сесій після закриття кімнати.',
      ur: 'Der Dritte نے ابھی تک کوئی یادیں محفوظ نہیں کی ہیں۔ یہ کمرہ بند ہونے کے بعد سیشن خلاصوں سے بنائی جاتی ہیں۔',
      zh: 'Der Dritte尚未存储任何记忆。它们在房间关闭后从会话摘要中创建。',
    },
    deleteTitle: {
      ar: 'حذف الذكرى؟', bn: 'স্মৃতি মুছবেন?', da: 'Slet erindring?', es: '¿Eliminar recuerdo?', fa: 'حذف خاطره؟',
      fr: 'Supprimer le souvenir ?', he: 'למחוק זיכרון?', hi: 'याद हटाएँ?', id: 'Hapus kenangan?', it: 'Eliminare il ricordo?',
      ja: '記憶を削除しますか？', ko: '기억을 삭제하시겠습니까?', nl: 'Herinnering verwijderen?', pl: 'Usunąć wspomnienie?', pt: 'Excluir memória?',
      ru: 'Удалить воспоминание?', tr: 'Anı silinsin mi?', uk: 'Видалити спогад?', ur: 'یاد حذف کریں؟', zh: '删除记忆？',
    },
    deleteMessage: {
      ar: 'سيتم حذف هذه الذكرى نهائيًا.', bn: 'এই স্মৃতি স্থায়ীভাবে মুছে ফেলা হবে।', da: 'Denne erindring vil blive permanent slettet.', es: 'Este recuerdo se eliminará permanentemente.', fa: 'این خاطره برای همیشه حذف خواهد شد.',
      fr: 'Ce souvenir sera définitivement supprimé.', he: 'זיכרון זה יימחק לצמיתות.', hi: 'यह याद स्थायी रूप से हटा दी जाएगी।', id: 'Kenangan ini akan dihapus secara permanen.', it: 'Questo ricordo verrà eliminato definitivamente.',
      ja: 'この記憶は完全に削除されます。', ko: '이 기억은 영구적으로 삭제됩니다.', nl: 'Deze herinnering wordt permanent verwijderd.', pl: 'To wspomnienie zostanie trwale usunięte.', pt: 'Esta memória será excluída permanentemente.',
      ru: 'Это воспоминание будет удалено безвозвратно.', tr: 'Bu anı kalıcı olarak silinecektir.', uk: 'Цей спогад буде видалено назавжди.', ur: 'یہ یاد مستقل طور پر حذف ہو جائے گی۔', zh: '此记忆将被永久删除。',
    },
    deleteConfirm: {
      ar: 'حذف', bn: 'মুছুন', da: 'Slet', es: 'Eliminar', fa: 'حذف',
      fr: 'Supprimer', he: 'מחיקה', hi: 'हटाएँ', id: 'Hapus', it: 'Elimina',
      ja: '削除', ko: '삭제', nl: 'Verwijderen', pl: 'Usuń', pt: 'Excluir',
      ru: 'Удалить', tr: 'Sil', uk: 'Видалити', ur: 'حذف کریں', zh: '删除',
    },
    deleteOne: {
      ar: 'حذف', bn: 'মুছুন', da: 'Slet', es: 'Eliminar', fa: 'حذف',
      fr: 'Supprimer', he: 'מחיקה', hi: 'हटाएँ', id: 'Hapus', it: 'Elimina',
      ja: '削除', ko: '삭제', nl: 'Verwijderen', pl: 'Usuń', pt: 'Excluir',
      ru: 'Удалить', tr: 'Sil', uk: 'Видалити', ur: 'حذف کریں', zh: '删除',
    },
    deleteError: {
      ar: 'تعذر حذف الذكرى. يرجى المحاولة مرة أخرى.', bn: 'স্মৃতি মুছে ফেলা যায়নি। আবার চেষ্টা করুন।', da: 'Erindringen kunne ikke slettes. Prøv igen.', es: 'No se pudo eliminar el recuerdo. Inténtalo de nuevo.', fa: 'حذف خاطره ممکن نشد. لطفاً دوباره تلاش کنید.',
      fr: 'Impossible de supprimer le souvenir. Veuillez réessayer.', he: 'לא ניתן למחוק את הזיכרון. נסו שוב.', hi: 'याद हटाई नहीं जा सकी। कृपया पुनः प्रयास करें।', id: 'Tidak dapat menghapus kenangan. Silakan coba lagi.', it: 'Impossibile eliminare il ricordo. Riprova.',
      ja: '記憶を削除できませんでした。もう一度お試しください。', ko: '기억을 삭제할 수 없습니다. 다시 시도해주세요.', nl: 'Herinnering kon niet worden verwijderd. Probeer het opnieuw.', pl: 'Nie udało się usunąć wspomnienia. Spróbuj ponownie.', pt: 'Não foi possível excluir a memória. Tente novamente.',
      ru: 'Не удалось удалить воспоминание. Попробуйте ещё раз.', tr: 'Anı silinemedi. Lütfen tekrar deneyin.', uk: 'Не вдалося видалити спогад. Спробуйте ще раз.', ur: 'یاد حذف نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔', zh: '无法删除记忆。请重试。',
    },
    deleteAllTitle: {
      ar: 'حذف جميع الذكريات؟', bn: 'সমস্ত স্মৃতি মুছবেন?', da: 'Slet alle erindringer?', es: '¿Eliminar todos los recuerdos?', fa: 'حذف همه خاطرات؟',
      fr: 'Supprimer tous les souvenirs ?', he: 'למחוק את כל הזיכרונות?', hi: 'सभी यादें हटाएँ?', id: 'Hapus semua kenangan?', it: 'Eliminare tutti i ricordi?',
      ja: 'すべての記憶を削除しますか？', ko: '모든 기억을 삭제하시겠습니까?', nl: 'Alle herinneringen verwijderen?', pl: 'Usunąć wszystkie wspomnienia?', pt: 'Excluir todas as memórias?',
      ru: 'Удалить все воспоминания?', tr: 'Tüm anılar silinsin mi?', uk: 'Видалити всі спогади?', ur: 'تمام یادیں حذف کریں؟', zh: '删除所有记忆？',
    },
    deleteAllMessage: {
      ar: 'سيتم حذف جميع ذكرياتك المحفوظة نهائيًا. لا يمكن التراجع عن هذا.',
      bn: 'আপনার সমস্ত স্মৃতি স্থায়ীভাবে মুছে ফেলা হবে। এটি পূর্বাবস্থায় ফেরানো যাবে না।',
      da: 'Alle dine erindringer vil blive permanent slettet. Dette kan ikke fortrydes.',
      es: 'Todos tus recuerdos se eliminarán permanentemente. Esto no se puede deshacer.',
      fa: 'تمام خاطرات شما برای همیشه حذف خواهند شد. این عمل قابل بازگشت نیست.',
      fr: 'Tous vos souvenirs seront définitivement supprimés. Cette action est irréversible.',
      he: 'כל הזיכרונות שלך יימחקו לצמיתות. לא ניתן לבטל פעולה זו.',
      hi: 'आपकी सभी यादें स्थायी रूप से हटा दी जाएंगी। यह पूर्ववत नहीं किया जा सकता।',
      id: 'Semua kenangan Anda akan dihapus secara permanen. Tindakan ini tidak dapat dibatalkan.',
      it: 'Tutti i tuoi ricordi verranno eliminati definitivamente. Questa azione non può essere annullata.',
      ja: 'すべての記憶が完全に削除されます。この操作は元に戻せません。',
      ko: '모든 기억이 영구적으로 삭제됩니다. 이 작업은 되돌릴 수 없습니다.',
      nl: 'Al je herinneringen worden permanent verwijderd. Dit kan niet ongedaan worden gemaakt.',
      pl: 'Wszystkie twoje wspomnienia zostaną trwale usunięte. Tej operacji nie można cofnąć.',
      pt: 'Todas as suas memórias serão excluídas permanentemente. Isso não pode ser desfeito.',
      ru: 'Все ваши воспоминания будут удалены безвозвратно. Это действие нельзя отменить.',
      tr: 'Tüm anılarınız kalıcı olarak silinecektir. Bu işlem geri alınamaz.',
      uk: 'Усі ваші спогади будуть видалені назавжди. Цю дію неможливо скасувати.',
      ur: 'آپ کی تمام یادیں مستقل طور پر حذف ہو جائیں گی۔ یہ واپس نہیں کیا جا سکتا۔',
      zh: '您的所有记忆将被永久删除。此操作无法撤消。',
    },
    deleteAllConfirm: {
      ar: 'حذف الكل', bn: 'সব মুছুন', da: 'Slet alle', es: 'Eliminar todo', fa: 'حذف همه',
      fr: 'Tout supprimer', he: 'מחיקת הכול', hi: 'सभी हटाएँ', id: 'Hapus semua', it: 'Elimina tutto',
      ja: 'すべて削除', ko: '모두 삭제', nl: 'Alles verwijderen', pl: 'Usuń wszystko', pt: 'Excluir tudo',
      ru: 'Удалить все', tr: 'Tümünü sil', uk: 'Видалити все', ur: 'سب حذف کریں', zh: '全部删除',
    },
    deleteAll: {
      ar: 'حذف جميع الذكريات', bn: 'সমস্ত স্মৃতি মুছুন', da: 'Slet alle erindringer', es: 'Eliminar todos los recuerdos', fa: 'حذف همه خاطرات',
      fr: 'Supprimer tous les souvenirs', he: 'מחיקת כל הזיכרונות', hi: 'सभी यादें हटाएँ', id: 'Hapus semua kenangan', it: 'Elimina tutti i ricordi',
      ja: 'すべての記憶を削除', ko: '모든 기억 삭제', nl: 'Alle herinneringen verwijderen', pl: 'Usuń wszystkie wspomnienia', pt: 'Excluir todas as memórias',
      ru: 'Удалить все воспоминания', tr: 'Tüm anıları sil', uk: 'Видалити всі спогади', ur: 'تمام یادیں حذف کریں', zh: '删除所有记忆',
    },
  },
  processContract: {
    title: {
      ar: 'قواعد المحادثة', bn: 'কথোপকথনের নিয়ম', da: 'Samtaleregler', es: 'Reglas de conversación', fa: 'قوانین گفتگو',
      fr: 'Règles de conversation', he: 'כללי שיחה', hi: 'बातचीत के नियम', id: 'Aturan percakapan', it: 'Regole della conversazione',
      ja: '会話ルール', ko: '대화 규칙', nl: 'Gespreksregels', pl: 'Zasady rozmowy', pt: 'Regras da conversa',
      ru: 'Правила разговора', tr: 'Konuşma kuralları', uk: 'Правила розмови', ur: 'گفتگو کے قواعد', zh: '对话规则',
    },
    description: {
      ar: 'قبل بدء المحادثة المشتركة، يرجى تأكيد هذه القواعد. فهي تساعد في الحفاظ على مساحة آمنة ومحترمة.',
      bn: 'ভাগ করা কথোপকথন শুরু হওয়ার আগে, দয়া করে এই নিয়মগুলি নিশ্চিত করুন। এগুলি স্থানটিকে নিরাপদ এবং সম্মানজনক রাখতে সাহায্য করে।',
      da: 'Før den fælles samtale begynder, bedes I bekræfte disse regler. De hjælper med at holde rummet sikkert og respektfuldt.',
      es: 'Antes de que comience la conversación compartida, confirma estas reglas. Ayudan a mantener un espacio seguro y respetuoso.',
      fa: 'قبل از شروع گفتگوی مشترک، لطفاً این قوانین را تأیید کنید. آن‌ها به حفظ فضایی امن و محترمانه کمک می‌کنند.',
      fr: 'Avant que la conversation partagée ne commence, veuillez confirmer ces règles. Elles contribuent à maintenir un espace sûr et respectueux.',
      he: 'לפני שהשיחה המשותפת מתחילה, אנא אשרו כללים אלה. הם עוזרים לשמור על מרחב בטוח ומכבד.',
      hi: 'साझा बातचीत शुरू होने से पहले, कृपया इन नियमों की पुष्टि करें। ये स्थान को सुरक्षित और सम्मानजनक बनाए रखने में मदद करते हैं।',
      id: 'Sebelum percakapan bersama dimulai, harap konfirmasi aturan ini. Aturan ini membantu menjaga ruang tetap aman dan saling menghormati.',
      it: 'Prima che inizi la conversazione condivisa, conferma queste regole. Aiutano a mantenere uno spazio sicuro e rispettoso.',
      ja: '共有の会話が始まる前に、これらのルールを確認してください。安全で敬意のある空間を保つのに役立ちます。',
      ko: '공유 대화가 시작되기 전에 이 규칙을 확인해주세요. 안전하고 존중하는 공간을 유지하는 데 도움이 됩니다.',
      nl: 'Bevestig deze regels voordat het gedeelde gesprek begint. Ze helpen de ruimte veilig en respectvol te houden.',
      pl: 'Przed rozpoczęciem wspólnej rozmowy potwierdź te zasady. Pomagają utrzymać bezpieczną i pełną szacunku przestrzeń.',
      pt: 'Antes de começar a conversa compartilhada, confirme estas regras. Elas ajudam a manter um espaço seguro e respeitoso.',
      ru: 'Перед началом совместного разговора подтвердите эти правила. Они помогают поддерживать безопасное и уважительное пространство.',
      tr: 'Ortak konuşma başlamadan önce lütfen bu kuralları onaylayın. Alanı güvenli ve saygılı tutmaya yardımcı olurlar.',
      uk: 'Перед початком спільної розмови підтвердіть ці правила. Вони допомагають підтримувати безпечний і шанобливий простір.',
      ur: 'مشترکہ گفتگو شروع ہونے سے پہلے، براہ کرم ان قواعد کی تصدیق کریں۔ یہ جگہ کو محفوظ اور باعزت رکھنے میں مدد کرتے ہیں۔',
      zh: '在共享对话开始之前，请确认这些规则。它们有助于保持一个安全和尊重的空间。',
    },
    confirm: {
      ar: 'أوافق', bn: 'আমি সম্মত', da: 'Jeg accepterer', es: 'Acepto', fa: 'موافقم',
      fr: "J'accepte", he: 'אני מסכים/ה', hi: 'मैं सहमत हूँ', id: 'Saya setuju', it: 'Accetto',
      ja: '同意します', ko: '동의합니다', nl: 'Ik ga akkoord', pl: 'Zgadzam się', pt: 'Concordo',
      ru: 'Я согласен/на', tr: 'Kabul ediyorum', uk: 'Я погоджуюсь', ur: 'میں متفق ہوں', zh: '我同意',
    },
    confirmed: {
      ar: 'تم التأكيد', bn: 'নিশ্চিত', da: 'Bekræftet', es: 'Confirmado', fa: 'تأیید شد',
      fr: 'Confirmé', he: 'אושר', hi: 'पुष्टि हो गई', id: 'Dikonfirmasi', it: 'Confermato',
      ja: '確認済み', ko: '확인됨', nl: 'Bevestigd', pl: 'Potwierdzone', pt: 'Confirmado',
      ru: 'Подтверждено', tr: 'Onaylandı', uk: 'Підтверджено', ur: 'تصدیق ہو گئی', zh: '已确认',
    },
    notReady: {
      ar: 'ليس بعد', bn: 'এখনও না', da: 'Ikke endnu', es: 'Aún no', fa: 'هنوز نه',
      fr: 'Pas encore', he: 'עדיין לא', hi: 'अभी नहीं', id: 'Belum', it: 'Non ancora',
      ja: 'まだです', ko: '아직 아닙니다', nl: 'Nog niet', pl: 'Jeszcze nie', pt: 'Ainda não',
      ru: 'Ещё нет', tr: 'Henüz değil', uk: 'Ще ні', ur: 'ابھی نہیں', zh: '还没准备好',
    },
    waitingForPartner: {
      ar: 'لقد أكدت. في انتظار الشخص الآخر...', bn: 'আপনি নিশ্চিত করেছেন। অন্য ব্যক্তির জন্য অপেক্ষা করা হচ্ছে...', da: 'Du har bekræftet. Venter på den anden person...', es: 'Has confirmado. Esperando a la otra persona...', fa: 'شما تأیید کردید. در انتظار شخص دیگر...',
      fr: "Vous avez confirmé. En attente de l'autre personne...", he: 'אישרת. ממתין/ה לאדם השני/ה...', hi: 'आपने पुष्टि कर दी है। दूसरे व्यक्ति की प्रतीक्षा है...', id: 'Anda telah mengonfirmasi. Menunggu orang lain...', it: "Hai confermato. In attesa dell'altra persona...",
      ja: '確認しました。相手の方を待っています...', ko: '확인했습니다. 상대방을 기다리고 있습니다...', nl: 'Je hebt bevestigd. Wachten op de andere persoon...', pl: 'Potwierdzono. Czekanie na drugą osobę...', pt: 'Você confirmou. Aguardando a outra pessoa...',
      ru: 'Вы подтвердили. Ожидание другого участника...', tr: 'Onayladınız. Diğer kişi bekleniyor...', uk: 'Ви підтвердили. Очікування іншої людини...', ur: 'آپ نے تصدیق کر دی ہے۔ دوسرے شخص کا انتظار ہے...', zh: '您已确认。等待对方...',
    },
    loadError: {
      ar: 'تعذر تحميل قواعد المحادثة.', bn: 'কথোপকথনের নিয়ম লোড করা যায়নি।', da: 'Samtalereglerne kunne ikke indlæses.', es: 'No se pudieron cargar las reglas de conversación.', fa: 'بارگذاری قوانین گفتگو ممکن نشد.',
      fr: 'Impossible de charger les règles de conversation.', he: 'לא ניתן לטעון את כללי השיחה.', hi: 'बातचीत के नियम लोड नहीं हो सके।', id: 'Tidak dapat memuat aturan percakapan.', it: 'Impossibile caricare le regole della conversazione.',
      ja: '会話ルールを読み込めませんでした。', ko: '대화 규칙을 불러올 수 없습니다.', nl: 'Gespreksregels konden niet worden geladen.', pl: 'Nie udało się załadować zasad rozmowy.', pt: 'Não foi possível carregar as regras da conversa.',
      ru: 'Не удалось загрузить правила разговора.', tr: 'Konuşma kuralları yüklenemedi.', uk: 'Не вдалося завантажити правила розмови.', ur: 'گفتگو کے قواعد لوڈ نہیں ہو سکے۔', zh: '无法加载对话规则。',
    },
    confirmError: {
      ar: 'تعذر حفظ التأكيد. يرجى المحاولة مرة أخرى.', bn: 'নিশ্চিতকরণ সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', da: 'Bekræftelsen kunne ikke gemmes. Prøv igen.', es: 'No se pudo guardar la confirmación. Inténtalo de nuevo.', fa: 'ذخیره تأییدیه ممکن نشد. لطفاً دوباره تلاش کنید.',
      fr: 'Impossible de sauvegarder la confirmation. Veuillez réessayer.', he: 'לא ניתן לשמור את האישור. נסו שוב.', hi: 'पुष्टि सहेजी नहीं जा सकी। कृपया पुनः प्रयास करें।', id: 'Tidak dapat menyimpan konfirmasi. Silakan coba lagi.', it: 'Impossibile salvare la conferma. Riprova.',
      ja: '確認を保存できませんでした。もう一度お試しください。', ko: '확인을 저장할 수 없습니다. 다시 시도해주세요.', nl: 'Bevestiging kon niet worden opgeslagen. Probeer het opnieuw.', pl: 'Nie udało się zapisać potwierdzenia. Spróbuj ponownie.', pt: 'Não foi possível salvar a confirmação. Tente novamente.',
      ru: 'Не удалось сохранить подтверждение. Попробуйте ещё раз.', tr: 'Onay kaydedilemedi. Lütfen tekrar deneyin.', uk: 'Не вдалося зберегти підтвердження. Спробуйте ще раз.', ur: 'تصدیق محفوظ نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔', zh: '无法保存确认。请重试。',
    },
  },
};

// Apply translations to each locale file
const locales = fs.readdirSync(localesDir).filter(f => f.endsWith('.json') && f !== 'de.json' && f !== 'en.json');

let totalAdded = 0;

for (const file of locales) {
  const lang = file.replace('.json', '');
  const filePath = path.join(localesDir, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let added = 0;

  for (const [ns, keys] of Object.entries(TRANSLATIONS)) {
    for (const [key, translations] of Object.entries(keys)) {
      if (translations[lang] && (!data[ns] || !data[ns][key])) {
        if (!data[ns]) data[ns] = {};
        data[ns][key] = translations[lang];
        added++;
      }
    }
  }

  if (added > 0) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`${lang}: +${added} keys`);
    totalAdded += added;
  } else {
    console.log(`${lang}: already complete`);
  }
}

console.log(`\nTotal: +${totalAdded} keys added across ${locales.length} locales`);

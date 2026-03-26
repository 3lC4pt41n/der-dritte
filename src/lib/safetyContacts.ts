export type SafetyLanguage =
  | 'de'
  | 'en'
  | 'el'
  | 'sq'
  | 'ro'
  | 'bg'
  | 'es'
  | 'fr'
  | 'it'
  | 'ru'
  | 'pt'
  | 'tr'
  | 'ar'
  | 'he'
  | 'hi'
  | 'bn'
  | 'ja'
  | 'ko'
  | 'zh'
  | 'id'
  | 'fa'
  | 'ur'
  | 'nl'
  | 'da'
  | 'pl'
  | 'uk';

export interface SafetyResource {
  label: string;
  displayNumber: string;
  dialNumber: string;
  availability: string;
}

export interface SafetyContactSet {
  crisis: SafetyResource;
  violence: SafetyResource;
}

const SAFETY_CONTACTS: Record<SafetyLanguage, SafetyContactSet> = {
  de: {
    crisis: {
      label: 'Telefonseelsorge',
      displayNumber: '0800 111 0 111',
      dialNumber: '08001110111',
      availability: '24/7',
    },
    violence: {
      label: 'Hilfetelefon Gewalt',
      displayNumber: '116 006',
      dialNumber: '116006',
      availability: '24/7',
    },
  },
  en: {
    crisis: {
      label: 'Suicide & Crisis Lifeline (US/Canada)',
      displayNumber: '988',
      dialNumber: '988',
      availability: '24/7',
    },
    violence: {
      label: 'Domestic Violence Hotline (US)',
      displayNumber: '1-800-799-7233',
      dialNumber: '18007997233',
      availability: '24/7',
    },
  },
  el: {
    crisis: {
      label: 'Γραμμή Ψυχοκοινωνικής Υποστήριξης 10306',
      displayNumber: '10306',
      dialNumber: '10306',
      availability: '24/7',
    },
    violence: {
      label: 'Γραμμή SOS 15900',
      displayNumber: '15900',
      dialNumber: '15900',
      availability: '24/7',
    },
  },
  sq: {
    crisis: {
      label: 'Linja kombëtare e emergjencës',
      displayNumber: '112',
      dialNumber: '112',
      availability: '24/7',
    },
    violence: {
      label: 'Linja e këshillimit për viktimat e dhunës',
      displayNumber: '116 117',
      dialNumber: '116117',
      availability: '24/7',
    },
  },
  ro: {
    crisis: {
      label: 'DepreHUB',
      displayNumber: '0374 456 420',
      dialNumber: '0374456420',
      availability: '24/7',
    },
    violence: {
      label: 'Helpline violență domestică',
      displayNumber: '0800 500 333',
      dialNumber: '0800500333',
      availability: '24/7',
    },
  },
  bg: {
    crisis: {
      label: 'Гореща линия на БЧК за психосоциална подкрепа',
      displayNumber: '0800 11 466',
      dialNumber: '080011466',
      availability: '09:00-18:00',
    },
    violence: {
      label: 'Национална линия за пострадали от насилие',
      displayNumber: '0800 1 86 76',
      dialNumber: '080018676',
      availability: '24/7',
    },
  },
  es: {
    crisis: {
      label: 'Linea de la Vida (Mexico)',
      displayNumber: '800 911 2000',
      dialNumber: '8009112000',
      availability: '24/7',
    },
    violence: {
      label: 'Linea Nacional contra la Violencia de Genero (Espana)',
      displayNumber: '016',
      dialNumber: '016',
      availability: '24/7',
    },
  },
  fr: {
    crisis: {
      label: '3114 (France, prevention du suicide)',
      displayNumber: '3114',
      dialNumber: '3114',
      availability: '24/7',
    },
    violence: {
      label: '3919 (France, violences)',
      displayNumber: '3919',
      dialNumber: '3919',
      availability: '24/7',
    },
  },
  it: {
    crisis: {
      label: 'Telefono Amico Italia',
      displayNumber: '02 2327 2327',
      dialNumber: '0223272327',
      availability: '24/7',
    },
    violence: {
      label: '1522 (Numero antiviolenza e stalking)',
      displayNumber: '1522',
      dialNumber: '1522',
      availability: '24/7',
    },
  },
  ru: {
    crisis: {
      label: 'Ekstrennaya sluzhba',
      displayNumber: '112',
      dialNumber: '112',
      availability: '24/7',
    },
    violence: {
      label: 'Telefon doveriya (MCHS Rossii)',
      displayNumber: '8 (495) 400-99-99',
      dialNumber: '84954009999',
      availability: '24/7',
    },
  },
  pt: {
    crisis: {
      label: 'Linha Nacional de Prevencao do Suicidio e Apoio Psicologico',
      displayNumber: '1411',
      dialNumber: '1411',
      availability: '24/7',
    },
    violence: {
      label: 'Servico de Informacao a Vitimas de Violencia Domestica',
      displayNumber: '800 202 148',
      dialNumber: '800202148',
      availability: '24/7',
    },
  },
  tr: {
    crisis: {
      label: '112 Acil',
      displayNumber: '112',
      dialNumber: '112',
      availability: '24/7',
    },
    violence: {
      label: 'Alo 183 Sosyal Destek',
      displayNumber: '183',
      dialNumber: '183',
      availability: '24/7',
    },
  },
  ar: {
    crisis: {
      label: 'خدمة 937 - وزارة الصحة السعودية',
      displayNumber: '937',
      dialNumber: '937',
      availability: '24/7',
    },
    violence: {
      label: 'مركز بلاغات العنف الأسري (السعودية)',
      displayNumber: '1919',
      dialNumber: '1919',
      availability: 'خط مساعدة',
    },
  },
  he: {
    crisis: {
      label: 'ער״ן',
      displayNumber: '1201',
      dialNumber: '1201',
      availability: 'סיוע נפשי',
    },
    violence: {
      label: 'מוקד רווחה ארצי',
      displayNumber: '118',
      dialNumber: '118',
      availability: '24/7',
    },
  },
  hi: {
    crisis: {
      label: 'टेली-मानस',
      displayNumber: '14416',
      dialNumber: '14416',
      availability: '24/7',
    },
    violence: {
      label: 'महिला हेल्पलाइन',
      displayNumber: '181',
      dialNumber: '181',
      availability: '24/7',
    },
  },
  bn: {
    crisis: {
      label: 'বাংলাদেশ পুলিশ জরুরি সেবা',
      displayNumber: '999',
      dialNumber: '999',
      availability: '24/7',
    },
    violence: {
      label: 'নারী ও শিশু নির্যাতন প্রতিরোধ হেল্পলাইন',
      displayNumber: '109',
      dialNumber: '109',
      availability: '24/7',
    },
  },
  ja: {
    crisis: {
      label: '#いのちSOS',
      displayNumber: '0120-061-338',
      dialNumber: '0120061338',
      availability: '相談窓口',
    },
    violence: {
      label: 'DV相談ナビ',
      displayNumber: '#8008',
      dialNumber: '8008',
      availability: '相談窓口',
    },
  },
  ko: {
    crisis: {
      label: '자살예방 상담전화',
      displayNumber: '109',
      dialNumber: '109',
      availability: '24시간',
    },
    violence: {
      label: '여성긴급전화',
      displayNumber: '1366',
      dialNumber: '1366',
      availability: '24시간',
    },
  },
  zh: {
    crisis: {
      label: '心理援助热线',
      displayNumber: '12356',
      dialNumber: '12356',
      availability: '24小时',
    },
    violence: {
      label: '12338妇女维权公益服务热线',
      displayNumber: '12338',
      dialNumber: '12338',
      availability: '热线服务',
    },
  },
  id: {
    crisis: {
      label: 'SEJIWA / Kesehatan Jiwa',
      displayNumber: '119 ext. 8',
      dialNumber: '119',
      availability: '24/7',
    },
    violence: {
      label: 'SAPA 129',
      displayNumber: '129 / WhatsApp 08111-129-129',
      dialNumber: '129',
      availability: 'Layanan bantuan',
    },
  },
  fa: {
    crisis: {
      label: 'صدای مشاور بهزیستی',
      displayNumber: '1480',
      dialNumber: '1480',
      availability: '24/7',
    },
    violence: {
      label: 'اورژانس اجتماعی',
      displayNumber: '123',
      dialNumber: '123',
      availability: '24/7',
    },
  },
  ur: {
    crisis: {
      label: 'Rescue 1122',
      displayNumber: '1122',
      dialNumber: '1122',
      availability: '24/7',
    },
    violence: {
      label: 'PCSW Women Helpline',
      displayNumber: '1043',
      dialNumber: '1043',
      availability: '24/7',
    },
  },
  nl: {
    crisis: {
      label: '113 Zelfmoordpreventie',
      displayNumber: '0800-0113',
      dialNumber: '08000113',
      availability: '24/7',
    },
    violence: {
      label: 'Veilig Thuis',
      displayNumber: '0800-2000',
      dialNumber: '08002000',
      availability: '24/7',
    },
  },
  da: {
    crisis: {
      label: 'Livslinien',
      displayNumber: '70 201 201',
      dialNumber: '70201201',
      availability: '11:00-05:00',
    },
    violence: {
      label: 'Lev Uden Vold',
      displayNumber: '1888',
      dialNumber: '1888',
      availability: '24/7',
    },
  },
  pl: {
    crisis: {
      label: 'Centrum Wsparcia dla osób dorosłych w kryzysie psychicznym',
      displayNumber: '800 70 2222',
      dialNumber: '800702222',
      availability: '24/7',
    },
    violence: {
      label: 'Niebieska Linia',
      displayNumber: '800 120 002',
      dialNumber: '800120002',
      availability: '24/7',
    },
  },
  uk: {
    crisis: {
      label: 'Лінія психологічної допомоги',
      displayNumber: '0 800 100 102',
      dialNumber: '0800100102',
      availability: '10:00-20:00',
    },
    violence: {
      label: 'Гаряча лінія 15-47',
      displayNumber: '1547',
      dialNumber: '1547',
      availability: '24/7',
    },
  },
};

export function normalizeSafetyLanguage(value: string | null | undefined): SafetyLanguage {
  const normalized = value?.toLowerCase().split(',')[0].trim().split('-')[0] ?? 'de';

  if (normalized === 'en') return 'en';
  if (normalized === 'el') return 'el';
  if (normalized === 'sq') return 'sq';
  if (normalized === 'ro') return 'ro';
  if (normalized === 'bg') return 'bg';
  if (normalized === 'es') return 'es';
  if (normalized === 'fr') return 'fr';
  if (normalized === 'it') return 'it';
  if (normalized === 'ru') return 'ru';
  if (normalized === 'pt') return 'pt';
  if (normalized === 'tr') return 'tr';
  if (normalized === 'ar') return 'ar';
  if (normalized === 'he') return 'he';
  if (normalized === 'iw') return 'he';
  if (normalized === 'zh') return 'zh';
  if (normalized === 'hi') return 'hi';
  if (normalized === 'bn') return 'bn';
  if (normalized === 'ja') return 'ja';
  if (normalized === 'ko') return 'ko';
  if (normalized === 'id') return 'id';
  if (normalized === 'in') return 'id';
  if (normalized === 'fa') return 'fa';
  if (normalized === 'ur') return 'ur';
  if (normalized === 'nl') return 'nl';
  if (normalized === 'da') return 'da';
  if (normalized === 'pl') return 'pl';
  if (normalized === 'uk') return 'uk';
  return 'de';
}

export function getSafetyContacts(value: string | null | undefined): SafetyContactSet {
  return SAFETY_CONTACTS[normalizeSafetyLanguage(value)];
}

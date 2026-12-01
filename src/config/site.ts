import {
  CoreCategoryDefinition,
  LanguageMeta,
  NavLinkItem,
  SupportedLanguage,
} from '@/src/types/editorial';

export const SITE_IDENTITY = {
  name: 'H22RG Intelligence',
  owner: 'H22RG',
  defaultLanguage: 'en' as SupportedLanguage,
} as const;

export const SUPPORTED_LANGUAGES: Record<SupportedLanguage, LanguageMeta> = {
  en: {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    dir: 'ltr',
    locale: 'en-US',
  },
  fr: {
    code: 'fr',
    label: 'French',
    nativeLabel: 'Français',
    dir: 'ltr',
    locale: 'fr-FR',
  },
  ar: {
    code: 'ar',
    label: 'Arabic',
    nativeLabel: 'العربية',
    dir: 'rtl',
    locale: 'ar-MA',
  },
};

export const LANGUAGE_LIST: LanguageMeta[] = [
  SUPPORTED_LANGUAGES.en,
  SUPPORTED_LANGUAGES.fr,
  SUPPORTED_LANGUAGES.ar,
];

export const PRIMARY_NAV_ITEMS: NavLinkItem[] = [
  {key: 'latest', path: 'latest'},
  {key: 'categories', path: 'categories'},
  {key: 'reports', path: 'reports'},
  {key: 'guides', path: 'guides'},
  {key: 'about', path: 'about'},
];

export const CORE_CATEGORIES: CoreCategoryDefinition[] = [
  {
    id: 'markets-finance',
    index: '01',
    slug: 'markets-finance',
    title: {
      en: 'Markets & Finance',
      fr: 'Marchés & Finance',
      ar: 'الأسواق والمالية',
    },
    description: {
      en: 'Financial education, market structure, risk management, and macroeconomic indicators.',
      fr: 'Éducation financière, structure des marchés, gestion des risques et indicateurs macroéconomiques.',
      ar: 'التثقيف المالي، بنية الأسواق، إدارة المخاطر، والمؤشرات الاقتصادية الكلية.',
    },
    subcategories: {
      en: ['Forex, Stocks & Commodities', 'Financial Education', 'Risk Management'],
      fr: ['Forex, Actions & Matières Premières', 'Éducation Financière', 'Gestion des Risques'],
      ar: ['العملات والأسهم والسلع', 'التثقيف المالي', 'إدارة المخاطر'],
    },
  },
  {
    id: 'business-entrepreneurship',
    index: '02',
    slug: 'business-entrepreneurship',
    title: {
      en: 'Business & Entrepreneurship',
      fr: 'Entreprise & Entrepreneuriat',
      ar: 'الأعمال وريادة الأعمال',
    },
    description: {
      en: 'Starting and managing enterprises, operational models, and structured case studies.',
      fr: 'Création et gestion d’entreprise, modèles économiques et études de cas structurées.',
      ar: 'تأسيس وإدارة الشركات، نماذج الأعمال، ودراسات الحالة العملية.',
    },
    subcategories: {
      en: ['Business Models', 'Company Management', 'Case Studies'],
      fr: ['Modèles Économiques', 'Gestion d’Entreprise', 'Études de Cas'],
      ar: ['نماذج الأعمال', 'إدارة الشركات', 'دراسات الحالة'],
    },
  },
  {
    id: 'technology-ai',
    index: '03',
    slug: 'technology-ai',
    title: {
      en: 'Technology & AI',
      fr: 'Technologie & IA',
      ar: 'التكنولوجيا والذكاء الاصطناعي',
    },
    description: {
      en: 'Practical software tools, digital transformation, and foundational cybersecurity awareness.',
      fr: 'Outils logiciels pratiques, transformation numérique et sensibilisation à la cybersécurité.',
      ar: 'الأدوات البرمجية العملية، التحول الرقمي، والوعي بالأمن السيبراني.',
    },
    subcategories: {
      en: ['AI Tools & Tutorials', 'Software & Systems', 'Cybersecurity Awareness'],
      fr: ['Outils IA & Tutoriels', 'Logiciels & Systèmes', 'Cybersécurité'],
      ar: ['أدوات الذكاء الاصطناعي', 'البرمجيات والأنظمة', 'الأمن السيبراني'],
    },
  },
  {
    id: 'digital-economy',
    index: '04',
    slug: 'digital-economy',
    title: {
      en: 'Digital Economy & Online Income',
      fr: 'Économie Numérique & Revenus en Ligne',
      ar: 'الاقتصاد الرقمي والدخل عبر الإنترنت',
    },
    description: {
      en: 'Freelancing frameworks, digital services, e-commerce operations, and online business fundamentals.',
      fr: 'Travail indépendant, services numériques, commerce électronique et fondamentaux en ligne.',
      ar: 'العمل الحر، الخدمات الرقمية، التجارة الإلكترونية، وأساسيات المشاريع الرقمية.',
    },
    subcategories: {
      en: ['Freelancing', 'Digital Services', 'E-Commerce'],
      fr: ['Freelance', 'Services Numériques', 'E-Commerce'],
      ar: ['العمل الحر', 'الخدمات الرقمية', 'التجارة الإلكترونية'],
    },
  },
  {
    id: 'offline-business',
    index: '05',
    slug: 'offline-business',
    title: {
      en: 'Offline Business',
      fr: 'Commerce Traditionnel',
      ar: 'الأعمال التقليدية والميدانية',
    },
    description: {
      en: 'Traditional trade models, local and international operational opportunities, and field guides.',
      fr: 'Modèles commerciaux traditionnels, opportunités locales et internationales, guides pratiques.',
      ar: 'نماذج التجارة التقليدية، الفرص المحلية والدولية، والأدلة الميدانية العملية.',
    },
    subcategories: {
      en: ['Traditional Models', 'Local & Global Trade', 'Practical Guides'],
      fr: ['Modèles Traditionnels', 'Commerce Local & Mondial', 'Guides Pratiques'],
      ar: ['النماذج التقليدية', 'التجارة المحلية والدولية', 'أدلة عملية'],
    },
  },
  {
    id: 'education-careers',
    index: '06',
    slug: 'education-careers',
    title: {
      en: 'Education & Careers',
      fr: 'Éducation & Carrières',
      ar: 'التعليم والمسار المهني',
    },
    description: {
      en: 'Professional skill development, structured learning pathways, and practical career guidance.',
      fr: 'Développement des compétences, ressources d’apprentissage et orientation professionnelle.',
      ar: 'تطوير المهارات المهنية، مصادر التعلم المنهجي، والتوجيه الوظيفي العملي.',
    },
    subcategories: {
      en: ['Professional Skills', 'Learning Resources', 'Career Development'],
      fr: ['Compétences Professionnelles', 'Ressources d’Étude', 'Évolution de Carrière'],
      ar: ['المهارات المهنية', 'مصادر التعلم', 'التطوير الوظيفي'],
    },
  },
  {
    id: 'global-affairs',
    index: '07',
    slug: 'global-affairs',
    title: {
      en: 'Global Affairs',
      fr: 'Affaires Mondiales',
      ar: 'الشؤون الدولية',
    },
    description: {
      en: 'International relations, geopolitics, economic policy shifts, and major global developments.',
      fr: 'Relations internationales, géopolitique, politiques économiques et évolutions mondiales majeures.',
      ar: 'العلاقات الدولية، الجغرافيا السياسية، السياسات الاقتصادية، والتحولات العالمية الكبرى.',
    },
    subcategories: {
      en: ['International Politics', 'Geopolitics', 'Global Economics'],
      fr: ['Politique Internationale', 'Géopolitique', 'Économie Mondiale'],
      ar: ['السياسة الدولية', 'الجغرافيا السياسية', 'الاقتصاد العالمي'],
    },
  },
  {
    id: 'guides-resources',
    index: '08',
    slug: 'guides-resources',
    title: {
      en: 'Guides & Resources',
      fr: 'Guides & Ressources',
      ar: 'الأدلة والمراجع',
    },
    description: {
      en: 'Step-by-step tutorials, research briefings, curated reference tools, and educational handbooks.',
      fr: 'Tutoriels détaillés, rapports de recherche, outils utiles et manuels de référence.',
      ar: 'شروحات خطوة بخطوة، تقارير بحثية، أدوات مساعدة، ومراجع تعليمية موثوقة.',
    },
    subcategories: {
      en: ['Step-by-Step Tutorials', 'Research Reports', 'Reference Tools'],
      fr: ['Tutoriels Étape par Étape', 'Rapports de Recherche', 'Outils de Référence'],
      ar: ['شروحات منهجية', 'تقارير بحثية', 'أدوات مرجعية'],
    },
  },
];

export const INSTITUTIONAL_LINKS = [
  {key: 'about', path: 'about'},
  {key: 'editorialPolicy', path: 'editorial-policy'},
  {key: 'factCheckingPolicy', path: 'fact-checking-policy'},
  {key: 'correctionsPolicy', path: 'corrections-policy'},
  {key: 'advertisingDisclosure', path: 'advertising-disclosure'},
  {key: 'privacyPolicy', path: 'privacy-policy'},
  {key: 'cookiePolicy', path: 'cookie-policy'},
  {key: 'termsOfUse', path: 'terms-of-use'},
  {key: 'contact', path: 'contact'},
] as const;

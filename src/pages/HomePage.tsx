import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {ArticleCard} from '@/src/components/editorial/ArticleCard';
import {CategoryCard} from '@/src/components/editorial/CategoryCard';
import {SectionHeader} from '@/src/components/editorial/SectionHeader';
import {Container} from '@/src/components/ui/Container';
import {CORE_CATEGORIES, LANGUAGE_LIST} from '@/src/config/site';
import {useLanguage} from '@/src/context/LanguageContext';
import {ArticleCardItem, SupportedLanguage} from '@/src/types/editorial';

function getFoundationPreviewBriefs(lang: SupportedLanguage): ArticleCardItem[] {
  const map: Record<SupportedLanguage, ArticleCardItem[]> = {
    en: [
      {
        id: 'brief-editorial-rigor',
        slug: 'editorial-standards-preview',
        lang: 'en',
        title: 'How H22RG Intelligence Separates Confirmed Facts, Estimates, and Analysis',
        excerpt:
          'A transparent look at our multi-stage review pipeline—Draft, Editorial Review, Fact Check, Approval, and Publish—built to preserve source accuracy.',
        categorySlug: 'guides-resources',
        categoryName: 'Guides & Resources',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 4,
        authorName: 'H22RG Editorial Desk',
        isPreviewPlaceholder: true,
      },
      {
        id: 'brief-markets-framework',
        slug: 'markets-literacy-framework-preview',
        lang: 'en',
        title: 'Foundations of Risk Management Before Entering Financial Markets',
        excerpt:
          'Structural card preview for educational finance briefings covering capital preservation, position sizing concepts, and economic indicator literacy.',
        categorySlug: 'markets-finance',
        categoryName: 'Markets & Finance',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 6,
        authorName: 'H22RG Research Group',
        isPreviewPlaceholder: true,
      },
      {
        id: 'brief-digital-skills',
        slug: 'digital-skills-foundation-preview',
        lang: 'en',
        title: 'Building Practical Digital & Entrepreneurial Literacy Without Hype',
        excerpt:
          'Structural card preview illustrating clear, accessible tutorials and grounded business documentation free of paywalls.',
        categorySlug: 'education-careers',
        categoryName: 'Education & Careers',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 5,
        authorName: 'H22RG Editorial Desk',
        isPreviewPlaceholder: true,
      },
    ],
    fr: [
      {
        id: 'brief-editorial-rigor',
        slug: 'editorial-standards-preview',
        lang: 'fr',
        title: 'Comment H22RG Intelligence distingue faits vérifiés, estimations et analyses',
        excerpt:
          'Aperçu de notre chaîne de relecture—Brouillon, Révision Éditoriale, Vérification des Faits, Approbation et Publication—pour garantir la fiabilité des sources.',
        categorySlug: 'guides-resources',
        categoryName: 'Guides & Ressources',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 4,
        authorName: 'Rédaction H22RG',
        isPreviewPlaceholder: true,
      },
      {
        id: 'brief-markets-framework',
        slug: 'markets-literacy-framework-preview',
        lang: 'fr',
        title: 'Fondamentaux de la gestion des risques avant d’aborder les marchés financiers',
        excerpt:
          'Aperçu structurel pour les dossiers d’éducation financière couvrant la préservation du capital et la lecture des indicateurs macroéconomiques.',
        categorySlug: 'markets-finance',
        categoryName: 'Marchés & Finance',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 6,
        authorName: 'Groupe de Recherche H22RG',
        isPreviewPlaceholder: true,
      },
      {
        id: 'brief-digital-skills',
        slug: 'digital-skills-foundation-preview',
        lang: 'fr',
        title: 'Développer des compétences numériques et entrepreneuriales concrètes',
        excerpt:
          'Aperçu structurel illustrant des tutoriels clairs et une documentation d’entreprise rigoureuse, librement accessibles sans mur payant.',
        categorySlug: 'education-careers',
        categoryName: 'Éducation & Carrières',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 5,
        authorName: 'Rédaction H22RG',
        isPreviewPlaceholder: true,
      },
    ],
    ar: [
      {
        id: 'brief-editorial-rigor',
        slug: 'editorial-standards-preview',
        lang: 'ar',
        title: 'كيف تميّز H22RG Intelligence بين الحقائق المؤكدة والتقديرات والتحليل',
        excerpt:
          'نظرة على مسار المراجعة التحريرية المتكامل—المسودة، المراجعة، تدقيق الحقائق، الاعتماد، والنشر—لضمان دقة المصادر ووضوح المنهج.',
        categorySlug: 'guides-resources',
        categoryName: 'الأدلة والمراجع',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 4,
        authorName: 'هيئة تحرير H22RG',
        isPreviewPlaceholder: true,
      },
      {
        id: 'brief-markets-framework',
        slug: 'markets-literacy-framework-preview',
        lang: 'ar',
        title: 'أساسيات إدارة المخاطر وفهم المؤشرات قبل دخول الأسواق المالية',
        excerpt:
          'معاينة تصميمية لملفات التثقيف المالي التي تتناول حماية رأس المال وقراءة المؤشرات الاقتصادية بأسلوب تعليمي رصين.',
        categorySlug: 'markets-finance',
        categoryName: 'الأسواق والمالية',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 6,
        authorName: 'فريق أبحاث H22RG',
        isPreviewPlaceholder: true,
      },
      {
        id: 'brief-digital-skills',
        slug: 'digital-skills-foundation-preview',
        lang: 'ar',
        title: 'بناء المهارات الرقمية وريادة الأعمال العملية بعيداً عن المبالغة',
        excerpt:
          'معاينة تصميمية لشروحات منهجية ومراجع مهنية عملية متاحة مجاناً للجميع دون اشتراكات مغلقة.',
        categorySlug: 'education-careers',
        categoryName: 'التعليم والمسار المهني',
        publishedAt: '2026-12-01',
        readingTimeMinutes: 5,
        authorName: 'هيئة تحرير H22RG',
        isPreviewPlaceholder: true,
      },
    ],
  };
  return map[lang];
}

export function HomePage() {
  const {lang, t, localizePath, switchLanguage} = useLanguage();
  const briefs = getFoundationPreviewBriefs(lang);
  const leadBrief = briefs[0];
  const secondaryBriefs = briefs.slice(1);

  return (
    <div>
      {/* Editorial Hero Section */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-12 sm:py-16 lg:py-20">
        <Container>
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-wide text-[var(--accent-teal)]">
              {t.hero.kicker}
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-[var(--text-primary)] sm:text-5xl">
              {t.hero.headline}
            </h1>
            <p className="mt-5 editorial-measure text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              {t.hero.lead}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={localizePath('categories')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent-navy)] px-5 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                to={localizePath('editorial-policy')}
                className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)] whitespace-nowrap shrink-0"
              >
                {t.hero.secondaryCta}
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Editorial Briefs & Card System Foundation */}
      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeader
            title={t.sections.foundationBriefsTitle}
            subtitle={t.sections.foundationBriefsSubtitle}
            actionLabel={t.nav.latest}
            actionTo={localizePath('latest')}
          />

          <div className="mt-8 space-y-8">
            <ArticleCard article={leadBrief} variant="featured" />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {secondaryBriefs.map((item) => (
                <ArticleCard key={item.id} article={item} variant="standard" />
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Eight Core Knowledge Domains */}
      <section className="border-y border-[var(--border-hairline)] bg-[var(--bg-surface)] py-12 sm:py-16">
        <Container>
          <SectionHeader
            title={t.sections.categoriesTitle}
            subtitle={t.sections.categoriesSubtitle}
            actionLabel={t.nav.categories}
            actionTo={localizePath('categories')}
          />

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_CATEGORIES.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        </Container>
      </section>

      {/* Multilingual & RTL Foundation Summary */}
      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 gap-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                {t.sections.rtlShowcaseTitle}
              </h2>
              <p className="mt-2 editorial-measure text-sm leading-relaxed text-[var(--text-secondary)]">
                {t.sections.rtlShowcaseSubtitle}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {LANGUAGE_LIST.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => switchLanguage(item.code)}
                    aria-pressed={lang === item.code}
                    className={`min-h-[40px] rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      lang === item.code
                        ? 'bg-[var(--accent-teal)] text-white dark:text-[var(--bg-canvas)]'
                        : 'border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-teal)]'
                    }`}
                  >
                    {item.nativeLabel} ({item.dir.toUpperCase()})
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {t.sections.stageStatusTitle}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t.sections.stageStatusBody}
              </p>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}

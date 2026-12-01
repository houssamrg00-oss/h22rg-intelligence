import {Link} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {
  CORE_CATEGORIES,
  INSTITUTIONAL_LINKS,
  LANGUAGE_LIST,
  SITE_IDENTITY,
} from '@/src/config/site';
import {useLanguage} from '@/src/context/LanguageContext';

export function Footer() {
  const {lang, t, localizePath, switchLanguage} = useLanguage();

  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm text-[var(--text-secondary)]">
      <Container className="py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Editorial Mission */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              to={localizePath()}
              className="font-display text-xl font-bold text-[var(--text-primary)]"
            >
              {SITE_IDENTITY.name}
            </Link>
            <p className="editorial-measure text-sm leading-relaxed text-[var(--text-secondary)]">
              {t.brand.missionSummary}
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">{t.footer.legalNote}</p>
          </div>

          {/* 8 Core Knowledge Domains */}
          <div className="lg:col-span-4">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-primary)]">
              {t.footer.categoriesHeading}
            </h2>
            <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CORE_CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={localizePath(`categories/${cat.slug}`)}
                    className="inline-block py-1 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-teal)] hover:underline"
                  >
                    {cat.title[lang]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Governance & Policy Pages */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-primary)]">
              {t.footer.standardsHeading}
            </h2>
            <ul className="mt-4 space-y-1.5">
              {INSTITUTIONAL_LINKS.map((item) => (
                <li key={item.key}>
                  <Link
                    to={localizePath(item.path)}
                    className="inline-block py-0.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-teal)] hover:underline"
                  >
                    {t.footer.links[item.key]}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to={localizePath('studio')}
                  className="inline-block py-0.5 text-xs font-medium text-[var(--accent-teal)] transition-colors hover:underline"
                >
                  {t.routes.staffPortal}
                </Link>
              </li>
            </ul>
          </div>

          {/* Languages */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-primary)]">
              {t.footer.languagesHeading}
            </h2>
            <div className="mt-4 flex flex-col items-start gap-2">
              {LANGUAGE_LIST.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => switchLanguage(item.code)}
                  aria-pressed={lang === item.code}
                  className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    lang === item.code
                      ? 'bg-[var(--accent-navy)] text-white dark:text-[var(--bg-canvas)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.nativeLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-[var(--border-hairline)] pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[var(--text-muted)]">
          <p>{t.footer.copyright}</p>
          <p>{t.brand.tagline}</p>
        </div>
      </Container>
    </footer>
  );
}

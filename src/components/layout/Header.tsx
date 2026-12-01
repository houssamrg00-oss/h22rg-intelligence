import {Menu, Search, X} from 'lucide-react';
import {useState} from 'react';
import {Link, NavLink} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {LANGUAGE_LIST, PRIMARY_NAV_ITEMS, SITE_IDENTITY} from '@/src/config/site';
import {useLanguage} from '@/src/context/LanguageContext';
import {useTheme} from '@/src/context/ThemeContext';

export function Header() {
  const {lang, t, localizePath, switchLanguage} = useLanguage();
  const {theme, toggleTheme} = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <Container>
        <div className="flex h-16 items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <Link
            to={localizePath()}
            onClick={() => setMobileOpen(false)}
            className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 sm:text-xl"
          >
            {SITE_IDENTITY.name}
          </Link>

          {/* Zone 2: Concise single-line editorial navigation */}
          <nav
            aria-label={t.nav.primaryNavigation}
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-secondary)]"
          >
            {PRIMARY_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.key}
                to={localizePath(item.path)}
                className={({isActive}) =>
                  `py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[var(--accent-teal)] text-[var(--text-primary)] font-semibold'
                      : 'border-transparent hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                {t.nav[item.key]}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Single primary action (desktop) + mobile menu toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={localizePath('search')}
              className="hidden md:inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)] whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.nav.search}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-drawer"
              aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] md:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </Container>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-navigation-drawer"
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] md:hidden"
        >
          <Container className="py-4 space-y-4">
            <nav aria-label={t.nav.primaryNavigation} className="flex flex-col space-y-1">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.key}
                  to={localizePath(item.path)}
                  onClick={() => setMobileOpen(false)}
                  className={({isActive}) =>
                    `flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                    }`
                  }
                >
                  {t.nav[item.key]}
                </NavLink>
              ))}
              <Link
                to={localizePath('search')}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{t.nav.search}</span>
              </Link>
            </nav>

            <div className="border-t border-[var(--border-hairline)] pt-4 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label={t.nav.languageSelector}
                className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface)] p-1"
              >
                {LANGUAGE_LIST.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      switchLanguage(item.code);
                      setMobileOpen(false);
                    }}
                    aria-pressed={lang === item.code}
                    className={`min-h-[40px] rounded px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      lang === item.code
                        ? 'bg-[var(--bg-canvas)] text-[var(--accent-teal)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.nativeLabel}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={t.theme.toggleLabel}
                className="min-h-[40px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
              >
                {theme === 'light' ? t.theme.switchToDark : t.theme.switchToLight}
              </button>
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}

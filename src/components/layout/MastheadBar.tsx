import {Globe, Moon, Sun} from 'lucide-react';
import {Container} from '@/src/components/ui/Container';
import {LANGUAGE_LIST} from '@/src/config/site';
import {useLanguage} from '@/src/context/LanguageContext';
import {useTheme} from '@/src/context/ThemeContext';

export function MastheadBar() {
  const {lang, t, switchLanguage} = useLanguage();
  const {theme, toggleTheme} = useTheme();

  return (
    <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <Container>
        <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs">
          <p className="text-[var(--text-muted)] font-medium">{t.brand.tagline}</p>

          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-2" role="group" aria-label={t.nav.languageSelector}>
              <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <div className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
                {LANGUAGE_LIST.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => switchLanguage(item.code)}
                    aria-pressed={lang === item.code}
                    className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      lang === item.code
                        ? 'bg-[var(--accent-navy)] text-white dark:text-[var(--bg-canvas)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.nativeLabel}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t.theme.toggleLabel}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.theme.switchToDark}</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.theme.switchToLight}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Container>
    </div>
  );
}

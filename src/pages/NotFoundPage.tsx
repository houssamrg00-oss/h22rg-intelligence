import {Link} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {useLanguage} from '@/src/context/LanguageContext';

export function NotFoundPage() {
  const {t, localizePath} = useLanguage();

  return (
    <section className="py-16 sm:py-24">
      <Container>
        <div className="mx-auto max-w-xl rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="font-mono-tabular text-sm font-semibold text-[var(--accent-teal)]">
            {t.states.notFoundCode}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[var(--text-primary)]">
            {t.states.notFoundTitle}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t.states.notFoundBody}
          </p>
          <div className="mt-6">
            <Link
              to={localizePath()}
              className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent-navy)] px-5 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              {t.states.backHome}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}

import {AlertTriangle, RotateCcw} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/src/context/LanguageContext';

interface ErrorStateProps {
  title?: string;
  body?: string;
  onRetry?: () => void;
  showHomeLink?: boolean;
}

export function ErrorState({title, body, onRetry, showHomeLink = true}: ErrorStateProps) {
  const {t, localizePath} = useLanguage();

  return (
    <section
      role="alert"
      className="my-8 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-6 sm:p-8"
    >
      <div className="flex items-start gap-4">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-danger)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            {title ?? t.states.errorTitle}
          </h2>
          <p className="mt-2 editorial-measure text-sm text-[var(--text-secondary)]">
            {body ?? t.states.errorBody}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent-navy)] px-4 py-2 text-sm font-medium text-white dark:text-[var(--bg-canvas)] transition-colors hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t.states.retry}</span>
              </button>
            )}
            {showHomeLink && (
              <Link
                to={localizePath()}
                className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] whitespace-nowrap shrink-0"
              >
                {t.states.backHome}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

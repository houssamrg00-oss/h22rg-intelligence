import {useLanguage} from '@/src/context/LanguageContext';

interface LoadingStateProps {
  title?: string;
  body?: string;
  variant?: 'page' | 'cards';
}

export function LoadingState({title, body, variant = 'page'}: LoadingStateProps) {
  const {t} = useLanguage();

  return (
    <div
      role="status"
      aria-live="polite"
      className="py-12"
      aria-label={title ?? t.states.loadingTitle}
    >
      <div className="mb-6">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {title ?? t.states.loadingTitle}
        </p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{body ?? t.states.loadingBody}</p>
      </div>
      {variant === 'cards' ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            >
              <div className="h-36 w-full rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
              <div className="mt-4 h-3 w-24 rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
              <div className="mt-3 h-5 w-4/5 rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
              <div className="mt-2 h-4 w-full rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="h-8 w-2/3 rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
          <div className="h-4 w-full max-w-2xl rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
          <div className="h-4 w-5/6 max-w-2xl rounded bg-[var(--bg-surface-subtle)] animate-pulse" />
        </div>
      )}
    </div>
  );
}

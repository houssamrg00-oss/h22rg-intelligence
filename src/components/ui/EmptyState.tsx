import {BookOpen} from 'lucide-react';
import {useLanguage} from '@/src/context/LanguageContext';

interface EmptyStateProps {
  title?: string;
  body?: string;
}

export function EmptyState({title, body}: EmptyStateProps) {
  const {t} = useLanguage();

  return (
    <section className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
      <BookOpen
        className="mx-auto h-6 w-6 text-[var(--accent-teal)]"
        aria-hidden="true"
      />
      <h2 className="mt-3 font-display text-lg font-semibold text-[var(--text-primary)]">
        {title ?? t.states.emptyTitle}
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--text-muted)]">
        {body ?? t.states.emptyBody}
      </p>
    </section>
  );
}

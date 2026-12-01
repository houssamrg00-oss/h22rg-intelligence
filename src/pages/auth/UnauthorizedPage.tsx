import {ShieldAlert} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';

export type UnauthorizedReason = 'unconfigured' | 'inactive' | 'no_role' | 'forbidden';

interface UnauthorizedPageProps {
  reason?: UnauthorizedReason;
}

export function UnauthorizedPage({reason = 'forbidden'}: UnauthorizedPageProps) {
  const {t, localizePath} = useLanguage();
  const {user, role, signOut} = useAuth();

  const resolveMessage = (): {title: string; body: string} => {
    switch (reason) {
      case 'unconfigured':
        return {title: t.auth.unconfiguredTitle, body: t.auth.unconfiguredBody};
      case 'inactive':
        return {title: t.auth.unauthorizedTitle, body: t.auth.inactiveAccountBody};
      case 'no_role':
        return {title: t.auth.unauthorizedTitle, body: t.auth.noRoleBody};
      case 'forbidden':
      default:
        return {title: t.auth.unauthorizedTitle, body: t.auth.unauthorizedBody};
    }
  };

  const {title, body} = resolveMessage();

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div
          role="alert"
          className="mx-auto max-w-xl rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8"
        >
          <div className="flex items-start gap-4">
            <ShieldAlert
              className="mt-1 h-5 w-5 shrink-0 text-[var(--status-danger)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-3">
              <p className="font-mono-tabular text-xs font-semibold text-[var(--accent-teal)]">
                {reason === 'unconfigured' ? 'ENV' : '403'}
              </p>
              <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{body}</p>
              {user && (
                <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  {user.email} · {role ?? 'unassigned'}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={localizePath()}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent-navy)] px-4 py-2 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  {t.states.backHome}
                </Link>
                {user && (
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-teal)] whitespace-nowrap"
                  >
                    {t.auth.signOutAction}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

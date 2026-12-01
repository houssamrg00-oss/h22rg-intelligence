import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {useAuth} from '@/src/context/AuthContext';
import {getSupabaseBrowserClient} from '@/src/lib/supabase/client';
import {useLanguage} from '@/src/context/LanguageContext';

export function ResetPasswordPage() {
  const {t, localizePath} = useLanguage();
  const {status, updatePassword} = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      void supabase.auth.exchangeCodeForSession(code).catch(() => {
        setError('Recovery token is invalid or has expired.');
      });
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await updatePassword(password, confirmPassword);
      setUpdated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <p className="text-xs font-semibold text-[var(--accent-teal)]">{t.auth.kicker}</p>
          <h1 className="mt-2 font-display text-2xl font-bold text-[var(--text-primary)]">
            {t.auth.resetTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t.auth.resetSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]"
            >
              {error}
            </div>
          )}

          {updated ? (
            <div
              role="status"
              className="mt-6 space-y-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-sm text-[var(--text-primary)]"
            >
              <p>{t.auth.passwordUpdatedNotice}</p>
              <Link
                to={localizePath('studio')}
                className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--accent-navy)] px-4 py-2 text-xs font-semibold text-white dark:text-[var(--bg-canvas)]"
              >
                {t.studio.title}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="reset-password"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t.auth.newPasswordLabel}
                </label>
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={submitting || status === 'unconfigured'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t.auth.confirmPasswordLabel}
                </label>
                <input
                  id="reset-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={submitting || status === 'unconfigured'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || status === 'unconfigured'}
                className="w-full min-h-[44px] rounded-md bg-[var(--accent-navy)] px-4 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? t.auth.updatingPassword : t.auth.updatePasswordAction}
              </button>
            </form>
          )}
        </div>
      </Container>
    </section>
  );
}

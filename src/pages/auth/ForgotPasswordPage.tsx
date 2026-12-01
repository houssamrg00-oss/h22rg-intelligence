import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';

export function ForgotPasswordPage() {
  const {lang, t, localizePath} = useLanguage();
  const {status, requestPasswordReset} = useAuth();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email, lang);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset request.');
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
            {t.auth.forgotTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t.auth.forgotSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]"
            >
              {error}
            </div>
          )}

          {sent ? (
            <div
              role="status"
              className="mt-6 space-y-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-sm text-[var(--text-primary)]"
            >
              <p>{t.auth.resetSentNotice}</p>
              <Link
                to={localizePath('auth/login')}
                className="inline-flex min-h-[40px] items-center text-xs font-semibold text-[var(--accent-teal)] hover:underline"
              >
                {t.auth.backToLogin}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t.auth.emailLabel}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={submitting || status === 'unconfigured'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || status === 'unconfigured'}
                className="w-full min-h-[44px] rounded-md bg-[var(--accent-navy)] px-4 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? t.auth.sendingReset : t.auth.sendResetAction}
              </button>

              <div className="pt-1">
                <Link
                  to={localizePath('auth/login')}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-teal)] hover:underline"
                >
                  {t.auth.backToLogin}
                </Link>
              </div>
            </form>
          )}
        </div>
      </Container>
    </section>
  );
}

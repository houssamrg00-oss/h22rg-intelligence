import {MailCheck} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';
import {getSupabaseBrowserClient} from '@/src/lib/supabase/client';

export function VerifyEmailPage() {
  const {lang, t, localizePath} = useLanguage();
  const {user, emailVerified, refreshSession, resendVerificationEmail, signOut} = useAuth();

  const [emailInput, setEmailInput] = useState(user?.email ?? '');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.email) {
      setEmailInput(user.email);
    }
  }, [user?.email]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      void supabase.auth
        .exchangeCodeForSession(code)
        .then(() => refreshSession())
        .catch(() => setError('Verification link is invalid or expired.'));
    }
  }, [refreshSession]);

  const handleResend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      await resendVerificationEmail(emailInput, lang);
      setStatusMessage(t.auth.verificationSentNotice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)]">
            <MailCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.auth.kicker}</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text-primary)]">
            {t.auth.verifyEmailTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t.auth.verifyEmailSubtitle}
          </p>

          {emailVerified ? (
            <div
              role="status"
              className="mt-6 space-y-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-sm text-[var(--text-primary)]"
            >
              <p>{user?.email}</p>
              <Link
                to={localizePath('studio')}
                className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--accent-navy)] px-4 py-2 text-sm font-semibold text-white dark:text-[var(--bg-canvas)]"
              >
                {t.studio.title}
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]"
                >
                  {error}
                </div>
              )}
              {statusMessage && (
                <div
                  role="status"
                  className="mt-5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-primary)]"
                >
                  {statusMessage}
                </div>
              )}

              <form onSubmit={handleResend} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="verify-email-address"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="verify-email-address"
                    type="email"
                    required
                    disabled={submitting}
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !emailInput.trim()}
                  className="w-full min-h-[44px] rounded-md bg-[var(--accent-navy)] px-4 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] disabled:opacity-50"
                >
                  {t.auth.resendVerificationAction}
                </button>
              </form>

              {user && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="mt-4 w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
                >
                  {t.auth.signOutAction}
                </button>
              )}
            </>
          )}
        </div>
      </Container>
    </section>
  );
}

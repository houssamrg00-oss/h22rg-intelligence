import {Lock} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';
import {sanitizeInternalReturnPath} from '@/src/security/apiSchemas';

export function LoginPage() {
  const {t, localizePath} = useLanguage();
  const {status, user, emailVerified, requiresMfa, mfaSatisfied, signIn, authError, clearAuthError} =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const rawFrom = (location.state as {from?: string} | null)?.from;
  const targetPath = sanitizeInternalReturnPath(rawFrom, localizePath('studio'));

  useEffect(() => {
    if (status === 'authenticated' && user) {
      if (!emailVerified) {
        navigate(localizePath('auth/verify-email'), {replace: true});
      } else if (requiresMfa && !mfaSatisfied) {
        navigate(localizePath('auth/mfa'), {state: {from: targetPath}, replace: true});
      } else {
        navigate(targetPath, {replace: true});
      }
    }
  }, [emailVerified, localizePath, mfaSatisfied, navigate, requiresMfa, status, targetPath, user]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError ?? authError;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.auth.kicker}</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {t.auth.loginTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t.auth.loginSubtitle}
          </p>

          {status === 'unconfigured' && (
            <div
              role="status"
              className="mt-6 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]"
            >
              <p className="font-semibold text-[var(--text-primary)]">{t.auth.unconfiguredTitle}</p>
              <p className="mt-1">{t.auth.unconfiguredBody}</p>
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="mt-6 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]"
            >
              {displayError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                {t.auth.emailLabel}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                disabled={submitting || status === 'unconfigured'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus-visible:border-[var(--accent-teal)] disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t.auth.passwordLabel}
                </label>
                <Link
                  to={localizePath('auth/forgot-password')}
                  className="text-xs font-medium text-[var(--accent-teal)] hover:underline whitespace-nowrap"
                >
                  {t.auth.forgotPasswordLink}
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                disabled={submitting || status === 'unconfigured'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus-visible:border-[var(--accent-teal)] disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || status === 'unconfigured'}
              className="w-full min-h-[44px] rounded-md bg-[var(--accent-navy)] px-4 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? t.auth.signingIn : t.auth.signInAction}
            </button>
          </form>
        </div>
      </Container>
    </section>
  );
}

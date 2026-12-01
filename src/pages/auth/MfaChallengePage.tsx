import {ShieldCheck} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {Container} from '@/src/components/ui/Container';
import {TotpEnrollmentPayload, useAuth} from '@/src/context/AuthContext';
import {useLanguage} from '@/src/context/LanguageContext';
import {sanitizeInternalReturnPath} from '@/src/security/apiSchemas';

export function MfaChallengePage() {
  const {t, localizePath} = useLanguage();
  const {
    status,
    user,
    mfaFactors,
    mfaSatisfied,
    enrollTotpMfa,
    verifyTotpMfa,
    signOut,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const rawFrom = (location.state as {from?: string} | null)?.from;
  const targetPath = sanitizeInternalReturnPath(rawFrom, localizePath('studio'));

  const verifiedFactor = mfaFactors.find((factor) => factor.status === 'verified');
  const [enrollment, setEnrollment] = useState<TotpEnrollmentPayload | null>(null);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated' || !user) {
      navigate(localizePath('auth/login'), {replace: true});
    } else if (status === 'authenticated' && mfaSatisfied) {
      navigate(targetPath, {replace: true});
    }
  }, [localizePath, mfaSatisfied, navigate, status, targetPath, user]);

  const activeFactorId = enrollment?.factorId ?? verifiedFactor?.id ?? null;

  const handleEnroll = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const payload = await enrollTotpMfa();
      setEnrollment(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start MFA setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeFactorId) {
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await verifyTotpMfa(activeFactorId, code);
      navigate(targetPath, {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-md rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.auth.kicker}</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text-primary)]">
            {t.auth.mfaTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t.auth.mfaSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs font-medium text-[var(--status-danger)]"
            >
              {error}
            </div>
          )}

          {!activeFactorId ? (
            <div className="mt-6 space-y-4">
              <button
                type="button"
                disabled={submitting}
                onClick={handleEnroll}
                className="w-full min-h-[44px] rounded-md bg-[var(--accent-navy)] px-4 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] disabled:opacity-50"
              >
                {t.auth.mfaEnrollAction}
              </button>
            </div>
          ) : (
            <form onSubmit={handleVerify} className="mt-6 space-y-4" noValidate>
              {enrollment && (
                <div className="space-y-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  {enrollment.qrCodeUrl && (
                    <img
                      src={enrollment.qrCodeUrl}
                      alt="Authenticator QR code"
                      className="mx-auto h-40 w-40 rounded bg-white p-2"
                    />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      {t.auth.mfaSecretLabel}
                    </p>
                    <p className="mt-1 break-all font-mono-tabular text-xs text-[var(--text-primary)]">
                      {enrollment.secret}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="mfa-totp-code"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t.auth.mfaCodeLabel}
                </label>
                <input
                  id="mfa-totp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  disabled={submitting}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="mt-1.5 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono-tabular text-base tracking-widest text-[var(--text-primary)]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || code.length !== 6}
                className="w-full min-h-[44px] rounded-md bg-[var(--accent-navy)] px-4 py-2.5 text-sm font-semibold text-white dark:text-[var(--bg-canvas)] disabled:opacity-50"
              >
                {submitting ? t.auth.mfaVerifying : t.auth.mfaVerifyAction}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-4 w-full min-h-[40px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            {t.auth.signOutAction}
          </button>
        </div>
      </Container>
    </section>
  );
}

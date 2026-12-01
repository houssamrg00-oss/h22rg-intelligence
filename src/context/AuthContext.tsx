import {AuthChangeEvent, Factor, Session, User} from '@supabase/supabase-js';
import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {ApiClientError, workerApiClient} from '@/src/lib/api/workerClient';
import {getSupabaseBrowserClient} from '@/src/lib/supabase/client';
import {StaffProfileRecord, fetchCurrentAuthProfile} from '@/src/lib/supabase/queries';
import {
  LoginCredentialsSchema,
  PasswordResetRequestSchema,
  UpdatePasswordSchema,
} from '@/src/security/apiSchemas';
import {isMfaSatisfied, requiresMfaForRole, sanitizePublicErrorMessage} from '@/src/security/authPolicy';
import {AppRole, Permission, hasPermission} from '@/src/security/rbac';
import {SupportedLanguage} from '@/src/types/editorial';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated' | 'unconfigured';
export type BackendVerificationMode = 'worker_verified' | 'supabase_rls' | 'unconfigured';

export interface TotpEnrollmentPayload {
  factorId: string;
  qrCodeUrl: string;
  secret: string;
  uri: string;
}

export interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  profile: StaffProfileRecord | null;
  aal: 'aal1' | 'aal2' | null;
  mfaFactors: Factor[];
  requiresMfa: boolean;
  mfaSatisfied: boolean;
  emailVerified: boolean;
  isPasswordRecovery: boolean;
  backendMode: BackendVerificationMode;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  requestPasswordReset: (email: string, lang: SupportedLanguage) => Promise<void>;
  updatePassword: (password: string, confirmPassword: string) => Promise<void>;
  resendVerificationEmail: (email: string, lang: SupportedLanguage) => Promise<void>;
  enrollTotpMfa: () => Promise<TotpEnrollmentPayload>;
  verifyTotpMfa: (factorId: string, code: string) => Promise<void>;
  can: (permission: Permission) => boolean;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isValidSafeSvgDataUri(value: string): boolean {
  return value.startsWith('data:image/svg+xml');
}

export function AuthProvider({children}: {children: React.ReactNode}) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const [status, setStatus] = useState<AuthStatus>(supabase ? 'loading' : 'unconfigured');
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [profile, setProfile] = useState<StaffProfileRecord | null>(null);
  const [aal, setAal] = useState<'aal1' | 'aal2' | null>(null);
  const [mfaFactors, setMfaFactors] = useState<Factor[]>([]);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [backendMode, setBackendMode] = useState<BackendVerificationMode>(
    supabase ? 'supabase_rls' : 'unconfigured',
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const resetSignedOutState = useCallback(() => {
    setSession(null);
    setUser(null);
    setRole(null);
    setProfile(null);
    setAal(null);
    setMfaFactors([]);
    setIsPasswordRecovery(false);
    setStatus(supabase ? 'unauthenticated' : 'unconfigured');
  }, [supabase]);

  const hydrateSessionContext = useCallback(
    async (activeSession: Session | null, event?: AuthChangeEvent) => {
      if (!supabase) {
        setStatus('unconfigured');
        setBackendMode('unconfigured');
        return;
      }

      if (!activeSession || !activeSession.user) {
        resetSignedOutState();
        return;
      }

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        setIsPasswordRecovery(false);
      }

      setSession(activeSession);
      setUser(activeSession.user);

      // Determine AAL & MFA factors from Supabase Auth
      let currentAal: 'aal1' | 'aal2' | null = 'aal1';
      let factors: Factor[] = [];
      try {
        const [{data: aalData}, {data: factorData}] = await Promise.all([
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          supabase.auth.mfa.listFactors(),
        ]);
        const level = aalData?.currentLevel;
        if (level === 'aal2') {
          currentAal = 'aal2';
        } else if (level === 'aal1') {
          currentAal = 'aal1';
        }
        factors = factorData?.totp ?? [];
      } catch {
        currentAal = 'aal1';
        factors = [];
      }
      setAal(currentAal);
      setMfaFactors(factors);

      // Prefer server-verified Worker API session check when Worker backend is active
      try {
        const workerCtx = await workerApiClient.getSessionContext(activeSession.access_token);
        setRole(workerCtx.role);
        setProfile({
          id: workerCtx.userId,
          displayName: workerCtx.profile.displayName ?? activeSession.user.email ?? 'Staff',
          preferredLanguage: workerCtx.profile.preferredLanguage,
          mfaEnforced: workerCtx.profile.mfaEnforced,
          isActive: workerCtx.profile.isActive,
        });
        if (workerCtx.aal === 'aal2' || workerCtx.aal === 'aal1') {
          setAal(workerCtx.aal);
        }
        setBackendMode('worker_verified');
        setStatus('authenticated');
        return;
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          // Server explicitly rejected token (e.g., revoked, inactive profile, or unverified email)
          setRole(null);
          setProfile(null);
          setBackendMode('worker_verified');
          setStatus('authenticated');
          return;
        }
        // Standalone Vite preview fallback (when Worker route isn't mounted): read RLS-scoped tables directly
      }

      try {
        const rlsCtx = await fetchCurrentAuthProfile(supabase, activeSession.user.id);
        setRole(rlsCtx.role);
        setProfile(rlsCtx.profile);
        setBackendMode('supabase_rls');
      } catch {
        setRole(null);
        setProfile(null);
      }
      setStatus('authenticated');
    },
    [resetSignedOutState, supabase],
  );

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;
    void supabase.auth.getSession().then(({data}) => {
      if (!mounted) {
        return;
      }
      void hydrateSessionContext(data.session ?? null);
    });

    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) {
        return;
      }
      void hydrateSessionContext(nextSession, event);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateSessionContext, supabase]);

  const signIn = useCallback(
    async (emailInput: string, passwordInput: string) => {
      if (!supabase) {
        throw new Error('Authentication backend is not configured.');
      }
      setAuthError(null);
      const parsed = LoginCredentialsSchema.parse({email: emailInput, password: passwordInput});

      // Preflight edge distributed rate limiter when Worker backend is mounted
      try {
        await workerApiClient.loginGuard(parsed.email);
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 429 || err.status === 400 || err.status === 403)) {
          const msg =
            err.status === 429 && err.retryAfterSeconds
              ? `${err.message} Retry in ${err.retryAfterSeconds}s.`
              : err.message;
          setAuthError(msg);
          throw new Error(msg);
        }
      }

      const {data, error} = await supabase.auth.signInWithPassword({
        email: parsed.email,
        password: parsed.password,
      });

      if (error) {
        const msg =
          error.message.toLowerCase().includes('email not confirmed')
            ? 'Email verification is required before signing in.'
            : 'Invalid email or password.';
        setAuthError(msg);
        throw new Error(msg);
      }

      await hydrateSessionContext(data.session, 'SIGNED_IN');
    },
    [hydrateSessionContext, supabase],
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
    resetSignedOutState();
  }, [resetSignedOutState, supabase]);

  const refreshSession = useCallback(async () => {
    if (!supabase) {
      return;
    }
    const {data, error} = await supabase.auth.refreshSession();
    if (error) {
      resetSignedOutState();
      return;
    }
    await hydrateSessionContext(data.session, 'TOKEN_REFRESHED');
  }, [hydrateSessionContext, resetSignedOutState, supabase]);

  const requestPasswordReset = useCallback(
    async (emailInput: string, lang: SupportedLanguage) => {
      if (!supabase) {
        throw new Error('Authentication backend is not configured.');
      }
      setAuthError(null);
      const parsed = PasswordResetRequestSchema.parse({email: emailInput});
      const redirectTo = `${window.location.origin}/${lang}/auth/reset-password`;

      try {
        await workerApiClient.passwordResetGuard(parsed.email, redirectTo);
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 429 || err.status === 400 || err.status === 403)) {
          setAuthError(err.message);
          throw new Error(err.message);
        }
      }

      const {error} = await supabase.auth.resetPasswordForEmail(parsed.email, {redirectTo});
      if (error) {
        const safe = sanitizePublicErrorMessage(error);
        setAuthError(safe);
        throw new Error(safe);
      }
    },
    [supabase],
  );

  const updatePassword = useCallback(
    async (password: string, confirmPassword: string) => {
      if (!supabase) {
        throw new Error('Authentication backend is not configured.');
      }
      setAuthError(null);
      const parsed = UpdatePasswordSchema.parse({password, confirmPassword});
      const {data, error} = await supabase.auth.updateUser({password: parsed.password});
      if (error) {
        const safe = sanitizePublicErrorMessage(error);
        setAuthError(safe);
        throw new Error(safe);
      }
      setIsPasswordRecovery(false);
      if (data.user) {
        const {data: sess} = await supabase.auth.getSession();
        await hydrateSessionContext(sess.session ?? null, 'USER_UPDATED');
      }
    },
    [hydrateSessionContext, supabase],
  );

  const resendVerificationEmail = useCallback(
    async (emailInput: string, lang: SupportedLanguage) => {
      if (!supabase) {
        throw new Error('Authentication backend is not configured.');
      }
      const parsed = PasswordResetRequestSchema.parse({email: emailInput});
      const emailRedirectTo = `${window.location.origin}/${lang}/auth/verify-email`;
      const {error} = await supabase.auth.resend({
        type: 'signup',
        email: parsed.email,
        options: {emailRedirectTo},
      });
      if (error) {
        throw new Error(sanitizePublicErrorMessage(error));
      }
    },
    [supabase],
  );

  const enrollTotpMfa = useCallback(async (): Promise<TotpEnrollmentPayload> => {
    if (!supabase) {
      throw new Error('Authentication backend is not configured.');
    }
    const {data, error} = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'H22RG Staff Authenticator',
    });
    if (error || !data) {
      throw new Error('Unable to initialize authenticator enrollment.');
    }
    const qrCodeUrl = isValidSafeSvgDataUri(data.totp.qr_code) ? data.totp.qr_code : '';
    return {
      factorId: data.id,
      qrCodeUrl,
      secret: data.totp.secret,
      uri: data.totp.uri,
    };
  }, [supabase]);

  const verifyTotpMfa = useCallback(
    async (factorId: string, code: string) => {
      if (!supabase) {
        throw new Error('Authentication backend is not configured.');
      }
      const trimmedCode = code.trim();
      if (!/^\d{6}$/.test(trimmedCode)) {
        throw new Error('Enter a valid 6-digit authenticator code.');
      }

      const {data: challengeData, error: challengeErr} = await supabase.auth.mfa.challenge({
        factorId,
      });
      if (challengeErr || !challengeData) {
        throw new Error('Unable to issue MFA challenge.');
      }

      const {error: verifyErr} = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: trimmedCode,
      });
      if (verifyErr) {
        throw new Error('Invalid or expired verification code.');
      }

      const {data: refreshed} = await supabase.auth.refreshSession();
      await hydrateSessionContext(refreshed.session ?? session, 'MFA_CHALLENGE_VERIFIED');
    },
    [hydrateSessionContext, session, supabase],
  );

  const emailVerified = Boolean(user?.email_confirmed_at);
  const requiresMfa = requiresMfaForRole(role);
  const mfaSatisfied = isMfaSatisfied(role, aal);

  const can = useCallback(
    (permission: Permission) => {
      if (!user || !emailVerified || profile?.isActive === false) {
        return false;
      }
      if (!mfaSatisfied) {
        return false;
      }
      return hasPermission(role, permission);
    },
    [emailVerified, mfaSatisfied, profile?.isActive, role, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      role,
      profile,
      aal,
      mfaFactors,
      requiresMfa,
      mfaSatisfied,
      emailVerified,
      isPasswordRecovery,
      backendMode,
      authError,
      signIn,
      signOut,
      refreshSession,
      requestPasswordReset,
      updatePassword,
      resendVerificationEmail,
      enrollTotpMfa,
      verifyTotpMfa,
      can,
      clearAuthError: () => setAuthError(null),
    }),
    [
      aal,
      authError,
      backendMode,
      can,
      emailVerified,
      enrollTotpMfa,
      isPasswordRecovery,
      mfaFactors,
      mfaSatisfied,
      profile,
      refreshSession,
      requestPasswordReset,
      requiresMfa,
      role,
      session,
      signIn,
      signOut,
      status,
      updatePassword,
      user,
      verifyTotpMfa,
      resendVerificationEmail,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

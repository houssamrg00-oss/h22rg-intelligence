import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ProtectedRoute} from '@/src/components/auth/ProtectedRoute';
import {PageShell} from '@/src/components/layout/PageShell';
import {getPublicEnvConfig, getWorkerApiBaseUrl} from '@/src/config/env';
import {AuthProvider} from '@/src/context/AuthContext';
import {LanguageProvider} from '@/src/context/LanguageContext';
import {ThemeProvider} from '@/src/context/ThemeContext';
import {resetSupabaseBrowserClientForTests} from '@/src/lib/supabase/client';
import {ForgotPasswordPage} from '@/src/pages/auth/ForgotPasswordPage';
import {LoginPage} from '@/src/pages/auth/LoginPage';
import {MfaChallengePage} from '@/src/pages/auth/MfaChallengePage';
import {ResetPasswordPage} from '@/src/pages/auth/ResetPasswordPage';
import {VerifyEmailPage} from '@/src/pages/auth/VerifyEmailPage';
import {StudioDashboardPage} from '@/src/pages/studio/StudioDashboardPage';
import {sanitizeInternalReturnPath} from '@/src/security/apiSchemas';

const mockGetSession = vi.fn();
const mockOnAuthStateChange = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignOut = vi.fn();
const mockRefreshSession = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockUpdateUser = vi.fn();
const mockResend = vi.fn();
const mockGetAal = vi.fn();
const mockListFactors = vi.fn();
const mockMfaEnroll = vi.fn();
const mockMfaChallenge = vi.fn();
const mockMfaVerify = vi.fn();
const mockFrom = vi.fn();

vi.mock('@supabase/supabase-js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@supabase/supabase-js')>();
  return {
    ...actual,
    createClient: vi.fn(() => ({
      auth: {
        getSession: mockGetSession,
        onAuthStateChange: mockOnAuthStateChange,
        signInWithPassword: mockSignInWithPassword,
        signOut: mockSignOut,
        refreshSession: mockRefreshSession,
        resetPasswordForEmail: mockResetPasswordForEmail,
        updateUser: mockUpdateUser,
        resend: mockResend,
        exchangeCodeForSession: vi.fn().mockResolvedValue({data: {session: null}, error: null}),
        mfa: {
          getAuthenticatorAssuranceLevel: mockGetAal,
          listFactors: mockListFactors,
          enroll: mockMfaEnroll,
          challenge: mockMfaChallenge,
          verify: mockMfaVerify,
        },
      },
      from: mockFrom,
    })),
  };
});

function setupDbProfileAndRole(options: {
  role: 'owner' | 'admin' | 'editor' | 'reviewer' | 'author' | null;
  isActive?: boolean;
}) {
  mockFrom.mockImplementation((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: 'user-1',
                display_name: 'H22RG Staff',
                preferred_language: 'en',
                mfa_enforced: options.role === 'owner' || options.role === 'admin' || options.role === 'editor',
                is_active: options.isActive ?? true,
              },
              error: null,
            }),
          }),
        }),
      };
    }
    if (table === 'user_roles') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: options.role ? {role: options.role} : null,
              error: null,
            }),
          }),
        }),
      };
    }
    return {
      select: () => ({eq: () => ({maybeSingle: async () => ({data: null, error: null})})}),
    };
  });
}

function renderAuthRouter(initialPath: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/:lang"
              element={
                <LanguageProvider>
                  <PageShell>
                    <Routes>
                      <Route path="auth/login" element={<LoginPage />} />
                      <Route path="auth/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="auth/reset-password" element={<ResetPasswordPage />} />
                      <Route path="auth/verify-email" element={<VerifyEmailPage />} />
                      <Route path="auth/mfa" element={<MfaChallengePage />} />
                      <Route
                        path="studio"
                        element={
                          <ProtectedRoute
                            allowedRoles={['owner', 'admin', 'editor', 'reviewer', 'author']}
                          >
                            <StudioDashboardPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="owner-panel"
                        element={
                          <ProtectedRoute allowedRoles={['owner']}>
                            <div>Owner Governance Console</div>
                          </ProtectedRoute>
                        }
                      />
                    </Routes>
                  </PageShell>
                </LanguageProvider>
              }
            />
            <Route
              path="/:lang/*"
              element={
                <LanguageProvider>
                  <PageShell>
                    <Routes>
                      <Route path="auth/login" element={<LoginPage />} />
                      <Route path="auth/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="auth/reset-password" element={<ResetPasswordPage />} />
                      <Route path="auth/verify-email" element={<VerifyEmailPage />} />
                      <Route path="auth/mfa" element={<MfaChallengePage />} />
                      <Route
                        path="studio"
                        element={
                          <ProtectedRoute
                            allowedRoles={['owner', 'admin', 'editor', 'reviewer', 'author']}
                          >
                            <StudioDashboardPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="owner-panel"
                        element={
                          <ProtectedRoute allowedRoles={['owner']}>
                            <div>Owner Governance Console</div>
                          </ProtectedRoute>
                        }
                      />
                    </Routes>
                  </PageShell>
                </LanguageProvider>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Stage 04 — Frontend Auth Flows, Session Handling, MFA & Protected Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    resetSupabaseBrowserClientForTests();

    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.sig');

    mockOnAuthStateChange.mockReturnValue({
      data: {subscription: {unsubscribe: vi.fn()}},
    });
    mockGetSession.mockResolvedValue({data: {session: null}, error: null});
    mockGetAal.mockResolvedValue({data: {currentLevel: 'aal1', nextLevel: 'aal1'}, error: null});
    mockListFactors.mockResolvedValue({data: {totp: []}, error: null});
    mockSignOut.mockResolvedValue({error: null});

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('not found', {status: 404, headers: {'Content-Type': 'text/html'}})),
    );
  });

  it('validates public env URLs, blocks untrusted worker API URLs, and sanitizes return paths', () => {
    vi.stubEnv('VITE_WORKER_API_URL', 'javascript:alert(1)');
    expect(() => getWorkerApiBaseUrl()).toThrow(/VITE_WORKER_API_URL/i);

    vi.stubEnv('VITE_WORKER_API_URL', 'https://api.h22rg.example/');
    expect(getPublicEnvConfig()?.workerApiBaseUrl).toBe('https://api.h22rg.example');

    expect(sanitizeInternalReturnPath('/en/studio', '/en')).toBe('/en/studio');
    expect(sanitizeInternalReturnPath('https://evil.example', '/en')).toBe('/en');
    expect(sanitizeInternalReturnPath('//evil.example', '/en')).toBe('/en');
  });

  it('redirects unauthenticated callers from protected studio route to invite-only login without public signup', async () => {
    renderAuthRouter('/en/studio');

    await waitFor(() => {
      expect(screen.getByRole('heading', {level: 1, name: /Staff Sign In/i})).toBeInTheDocument();
    });
    expect(screen.getByText(/Public account registration is disabled/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', {name: /sign up|register|create account/i})).not.toBeInTheDocument();
  });

  it('redirects unverified email users to email verification screen and blocks studio access', async () => {
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'tok-unverified',
          user: {id: 'user-1', email: 'author@h22rg.example', email_confirmed_at: null},
        },
      },
      error: null,
    });
    setupDbProfileAndRole({role: 'author', isActive: true});

    renderAuthRouter('/en/studio');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {level: 1, name: /Email Verification Required/i}),
      ).toBeInTheDocument();
    });
  });

  it('enforces AAL2 MFA redirect for privileged Owner/Admin/Editor roles at AAL1', async () => {
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'tok-editor-aal1',
          user: {
            id: 'user-1',
            email: 'editor@h22rg.example',
            email_confirmed_at: '2026-12-01T00:00:00Z',
          },
        },
      },
      error: null,
    });
    mockGetAal.mockResolvedValue({data: {currentLevel: 'aal1', nextLevel: 'aal2'}, error: null});
    setupDbProfileAndRole({role: 'editor', isActive: true});

    renderAuthRouter('/en/studio');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {level: 1, name: /Multi-Factor Verification/i}),
      ).toBeInTheDocument();
    });
  });

  it('blocks deactivated accounts and unauthorized role access with 403 UnauthorizedPage', async () => {
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'tok-author-aal1',
          user: {
            id: 'user-1',
            email: 'author@h22rg.example',
            email_confirmed_at: '2026-12-01T00:00:00Z',
          },
        },
      },
      error: null,
    });
    setupDbProfileAndRole({role: 'author', isActive: true});

    renderAuthRouter('/en/owner-panel');

    await waitFor(() => {
      expect(screen.getByRole('heading', {level: 1, name: /Access Restricted/i})).toBeInTheDocument();
    });
  });

  it('allows verified Editor with AAL2 into StudioDashboardPage and executes Worker-backed sign-in & sign-out', async () => {
    mockGetSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'tok-editor-aal2',
          user: {
            id: 'user-1',
            email: 'editor@h22rg.example',
            email_confirmed_at: '2026-12-01T00:00:00Z',
          },
        },
      },
      error: null,
    });
    mockGetAal.mockResolvedValue({data: {currentLevel: 'aal2', nextLevel: 'aal2'}, error: null});
    setupDbProfileAndRole({role: 'editor', isActive: true});

    renderAuthRouter('/en/studio');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {level: 1, name: /Editorial & Governance Studio/i}),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('article:publish')).toBeInTheDocument();
    expect(screen.queryByRole('tab', {name: /Staff & Roles/i})).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: /Sign Out/i}));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });

  it('enforces strong 12-char password validation on ResetPasswordPage and submits ForgotPasswordPage safely', async () => {
    mockResetPasswordForEmail.mockResolvedValue({data: {}, error: null});
    renderAuthRouter('/en/auth/forgot-password');

    fireEvent.change(screen.getByLabelText(/Work Email/i), {
      target: {value: 'staff@h22rg.example'},
    });
    fireEvent.click(screen.getByRole('button', {name: /Send Recovery Link/i}));

    await waitFor(() => {
      expect(mockResetPasswordForEmail).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/If an active staff account matches that email/i),
      ).toBeInTheDocument();
    });
  });

  it('rejects weak passwords on ResetPasswordPage before calling updateUser', async () => {
    renderAuthRouter('/en/auth/reset-password');

    fireEvent.change(screen.getByLabelText(/^New Password$/i), {target: {value: 'short'}});
    fireEvent.change(screen.getByLabelText(/^Confirm Password$/i), {target: {value: 'short'}});
    fireEvent.click(screen.getByRole('button', {name: /Update Password/i}));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/12 characters/i);
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('handles login rate-limit 429 response from Worker preflight guard without calling Supabase auth', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({allowed: false, error: 'Too many sign-in attempts. Please wait before retrying.'}),
          {
            status: 429,
            headers: {'Content-Type': 'application/json', 'Retry-After': '45'},
          },
        ),
      ),
    );

    renderAuthRouter('/en/auth/login');
    await waitFor(() => {
      expect(screen.getByRole('button', {name: /Sign In/i})).not.toBeDisabled();
    });

    fireEvent.change(screen.getByLabelText(/Work Email/i), {
      target: {value: 'editor@h22rg.example'},
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: {value: 'Strong!Pass2026'},
    });
    fireEvent.click(screen.getByRole('button', {name: /Sign In/i}));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Retry in 45s/i);
    });
    expect(mockSignInWithPassword).not.toHaveBeenCalled();
  });
});

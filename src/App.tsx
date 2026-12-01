import {BrowserRouter, Navigate, Outlet, Route, Routes, useParams} from 'react-router-dom';
import {ProtectedRoute} from '@/src/components/auth/ProtectedRoute';
import {PageShell} from '@/src/components/layout/PageShell';
import {ErrorBoundary} from '@/src/components/ui/ErrorBoundary';
import {SITE_IDENTITY} from '@/src/config/site';
import {AuthProvider} from '@/src/context/AuthContext';
import {LanguageProvider} from '@/src/context/LanguageContext';
import {ThemeProvider} from '@/src/context/ThemeContext';
import {isSupportedLanguage} from '@/src/i18n';
import {ForgotPasswordPage} from '@/src/pages/auth/ForgotPasswordPage';
import {LoginPage} from '@/src/pages/auth/LoginPage';
import {MfaChallengePage} from '@/src/pages/auth/MfaChallengePage';
import {ResetPasswordPage} from '@/src/pages/auth/ResetPasswordPage';
import {UnauthorizedPage} from '@/src/pages/auth/UnauthorizedPage';
import {VerifyEmailPage} from '@/src/pages/auth/VerifyEmailPage';
import {HomePage} from '@/src/pages/HomePage';
import {NotFoundPage} from '@/src/pages/NotFoundPage';
import {RoutePlaceholderPage} from '@/src/pages/RoutePlaceholderPage';
import {StudioDashboardPage} from '@/src/pages/studio/StudioDashboardPage';

function LocalizedLayout() {
  const {lang} = useParams<{lang?: string}>();

  if (!isSupportedLanguage(lang)) {
    return (
      <LanguageProvider>
        <PageShell>
          <NotFoundPage />
        </PageShell>
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider>
      <PageShell>
        <Outlet />
      </PageShell>
    </LanguageProvider>
  );
}

export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to={`/${SITE_IDENTITY.defaultLanguage}`} replace />} />
        <Route path="/:lang" element={<LocalizedLayout />}>
          <Route index element={<HomePage />} />
          <Route path="latest" element={<RoutePlaceholderPage routeKey="latest" />} />
          <Route path="featured" element={<RoutePlaceholderPage routeKey="featured" />} />
          <Route path="categories" element={<RoutePlaceholderPage routeKey="categories" />} />
          <Route
            path="categories/:slug"
            element={<RoutePlaceholderPage routeKey="categoryDetail" />}
          />
          <Route path="articles/:slug" element={<RoutePlaceholderPage routeKey="articleDetail" />} />
          <Route path="reports" element={<RoutePlaceholderPage routeKey="reports" />} />
          <Route path="guides" element={<RoutePlaceholderPage routeKey="guides" />} />
          <Route path="search" element={<RoutePlaceholderPage routeKey="search" />} />
          <Route path="authors/:slug" element={<RoutePlaceholderPage routeKey="author" />} />
          <Route path="about" element={<RoutePlaceholderPage routeKey="about" />} />
          <Route
            path="editorial-policy"
            element={<RoutePlaceholderPage routeKey="editorialPolicy" />}
          />
          <Route
            path="fact-checking-policy"
            element={<RoutePlaceholderPage routeKey="factCheckingPolicy" />}
          />
          <Route
            path="corrections-policy"
            element={<RoutePlaceholderPage routeKey="correctionsPolicy" />}
          />
          <Route
            path="advertising-disclosure"
            element={<RoutePlaceholderPage routeKey="advertisingDisclosure" />}
          />
          <Route path="privacy-policy" element={<RoutePlaceholderPage routeKey="privacyPolicy" />} />
          <Route path="cookie-policy" element={<RoutePlaceholderPage routeKey="cookiePolicy" />} />
          <Route path="terms-of-use" element={<RoutePlaceholderPage routeKey="termsOfUse" />} />
          <Route path="contact" element={<RoutePlaceholderPage routeKey="contact" />} />

          {/* Stage 04 Authentication & Protected Editorial Routes */}
          <Route path="auth/login" element={<LoginPage />} />
          <Route path="auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="auth/reset-password" element={<ResetPasswordPage />} />
          <Route path="auth/verify-email" element={<VerifyEmailPage />} />
          <Route path="auth/mfa" element={<MfaChallengePage />} />
          <Route path="auth/unauthorized" element={<UnauthorizedPage reason="forbidden" />} />
          <Route
            element={
              <ProtectedRoute
                allowedRoles={['owner', 'admin', 'editor', 'reviewer', 'author']}
              />
            }
          >
            <Route path="studio" element={<StudioDashboardPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route
          path="*"
          element={
            <LanguageProvider>
              <PageShell>
                <NotFoundPage />
              </PageShell>
            </LanguageProvider>
          }
        />
      </Routes>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

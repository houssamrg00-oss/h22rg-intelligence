import {BrowserRouter, Navigate, Outlet, Route, Routes, useParams} from 'react-router-dom';
import {PageShell} from '@/src/components/layout/PageShell';
import {ErrorBoundary} from '@/src/components/ui/ErrorBoundary';
import {SITE_IDENTITY} from '@/src/config/site';
import {LanguageProvider} from '@/src/context/LanguageContext';
import {ThemeProvider} from '@/src/context/ThemeContext';
import {isSupportedLanguage} from '@/src/i18n';
import {HomePage} from '@/src/pages/HomePage';
import {NotFoundPage} from '@/src/pages/NotFoundPage';
import {RoutePlaceholderPage} from '@/src/pages/RoutePlaceholderPage';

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

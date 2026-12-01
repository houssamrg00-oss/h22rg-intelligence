import {render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it} from 'vitest';
import {AppRoutes} from '@/src/App';
import {ThemeProvider} from '@/src/context/ThemeContext';

function renderAtRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Multilingual Routing Foundation', () => {
  it('redirects root path / to default English edition /en', () => {
    renderAtRoute('/');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Free Knowledge\. Real Opportunities\. Independent Intelligence\./i,
      }),
    ).toBeInTheDocument();
  });

  it('renders localized category detail route in French', () => {
    renderAtRoute('/fr/categories/markets-finance');
    expect(
      screen.getByRole('heading', {level: 1, name: /Marchés & Finance/i}),
    ).toBeInTheDocument();
  });

  it('renders localized editorial policy route in Arabic', () => {
    renderAtRoute('/ar/editorial-policy');
    expect(
      screen.getByRole('heading', {level: 1, name: /السياسة التحريرية/i}),
    ).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
  });

  it('renders 404 page for unknown paths inside a supported language', () => {
    renderAtRoute('/en/non-existent-section');
    expect(screen.getByRole('heading', {level: 1, name: /Page not found/i})).toBeInTheDocument();
  });

  it('renders 404 page for unsupported language prefixes', () => {
    renderAtRoute('/es/categories');
    expect(screen.getByRole('heading', {level: 1, name: /Page not found/i})).toBeInTheDocument();
  });
});

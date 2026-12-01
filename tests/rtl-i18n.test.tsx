import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it} from 'vitest';
import {AppRoutes} from '@/src/App';
import {CORE_CATEGORIES} from '@/src/config/site';
import {ThemeProvider} from '@/src/context/ThemeContext';
import {DICTIONARIES} from '@/src/i18n';

describe('Multilingual & Arabic RTL Foundation', () => {
  it('sets dir=rtl and lang=ar when switching to Arabic from masthead controls', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/en']}>
          <AppRoutes />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');

    const arabicButtons = screen.getAllByRole('button', {name: /العربية/i});
    fireEvent.click(arabicButtons[0]);

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(
      screen.getByRole('heading', {level: 1, name: DICTIONARIES.ar.hero.headline}),
    ).toBeInTheDocument();
  });

  it('switches to French and renders French navigation and categories', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/en']}>
          <AppRoutes />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const frenchButtons = screen.getAllByRole('button', {name: /Français/i});
    fireEvent.click(frenchButtons[0]);

    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('fr');
    expect(screen.getByRole('link', {name: DICTIONARIES.fr.nav.reports})).toBeInTheDocument();
  });

  it('defines complete English, French, and Arabic labels for all 8 core categories', () => {
    expect(CORE_CATEGORIES).toHaveLength(8);
    for (const category of CORE_CATEGORIES) {
      expect(category.title.en.trim().length).toBeGreaterThan(0);
      expect(category.title.fr.trim().length).toBeGreaterThan(0);
      expect(category.title.ar.trim().length).toBeGreaterThan(0);
      expect(category.subcategories.en.length).toBeGreaterThan(0);
      expect(category.subcategories.fr.length).toBeGreaterThan(0);
      expect(category.subcategories.ar.length).toBeGreaterThan(0);
    }
  });
});

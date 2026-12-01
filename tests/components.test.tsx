import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it, vi} from 'vitest';
import {AppRoutes} from '@/src/App';
import {ArticleCard} from '@/src/components/editorial/ArticleCard';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {ErrorState} from '@/src/components/ui/ErrorState';
import {LoadingState} from '@/src/components/ui/LoadingState';
import {LanguageProvider} from '@/src/context/LanguageContext';
import {ThemeProvider} from '@/src/context/ThemeContext';
import {ArticleCardItem} from '@/src/types/editorial';

const sampleArticle: ArticleCardItem = {
  id: 'test-1',
  slug: 'test-article',
  lang: 'en',
  title: 'Understanding Sovereign Debt Yields',
  excerpt: 'Educational overview of bond pricing and yield curves.',
  categorySlug: 'markets-finance',
  categoryName: 'Markets & Finance',
  publishedAt: '2026-12-01',
  readingTimeMinutes: 5,
  authorName: 'H22RG Editorial Desk',
  coverImageUrl: 'https://invalid.local/non-existent.jpg',
  coverImageAlt: 'Bond yield chart',
};

describe('Shared Components, Responsive Navigation & Accessibility', () => {
  it('renders skip-to-content link, responsive mobile menu drawer, and theme toggle', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/en']}>
          <AppRoutes />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const skipLink = screen.getByRole('link', {name: /Skip to main content/i});
    expect(skipLink).toHaveAttribute('href', '#main-content');

    const menuButton = screen.getByRole('button', {name: /Open navigation menu/i});
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('mobile-navigation-drawer')).toBeInTheDocument();

    const themeButtons = screen.getAllByRole('button', {name: /Toggle color theme/i});
    fireEvent.click(themeButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('renders ArticleCard and falls back cleanly when cover image fails to load', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/en']}>
          <LanguageProvider>
            <ArticleCard article={sampleArticle} variant="standard" />
          </LanguageProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const img = screen.getByAltText('Bond yield chart');
    fireEvent.error(img);
    expect(screen.queryByAltText('Bond yield chart')).not.toBeInTheDocument();
    expect(screen.getByText('Understanding Sovereign Debt Yields')).toBeInTheDocument();
  });

  it('renders accessible LoadingState, EmptyState, and ErrorState with retry handler', () => {
    const onRetry = vi.fn();
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/en']}>
          <LanguageProvider>
            <LoadingState variant="cards" />
            <EmptyState />
            <ErrorState onRetry={onRetry} />
          </LanguageProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText(/No publications available yet/i)).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: /Try again/i}));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

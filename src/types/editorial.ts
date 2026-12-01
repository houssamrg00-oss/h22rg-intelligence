export type SupportedLanguage = 'en' | 'fr' | 'ar';
export type TextDirection = 'ltr' | 'rtl';
export type ThemeMode = 'light' | 'dark';

export interface LanguageMeta {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  dir: TextDirection;
  locale: string;
}

export interface CoreCategoryDefinition {
  id: string;
  index: string;
  slug: string;
  title: Record<SupportedLanguage, string>;
  description: Record<SupportedLanguage, string>;
  subcategories: Record<SupportedLanguage, string[]>;
}

export interface ArticleCardItem {
  id: string;
  slug: string;
  lang: SupportedLanguage;
  title: string;
  excerpt: string;
  categorySlug: string;
  categoryName: string;
  publishedAt: string;
  readingTimeMinutes: number;
  authorName: string;
  coverImageUrl?: string;
  coverImageAlt?: string;
  isPreviewPlaceholder?: boolean;
}

export interface NavLinkItem {
  key: 'latest' | 'categories' | 'reports' | 'guides' | 'about';
  path: string;
}

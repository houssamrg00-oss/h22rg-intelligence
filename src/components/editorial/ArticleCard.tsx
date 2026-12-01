import {BookMarked} from 'lucide-react';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/src/context/LanguageContext';
import {formatEditorialDate} from '@/src/i18n';
import {ArticleCardItem} from '@/src/types/editorial';

interface ArticleCardProps {
  article: ArticleCardItem;
  variant?: 'featured' | 'standard' | 'compact';
}

export function ArticleCard({article, variant = 'standard'}: ArticleCardProps) {
  const {lang, t, localizePath} = useLanguage();
  const [imageError, setImageError] = useState(false);

  const formattedDate = formatEditorialDate(article.publishedAt, lang);
  const articleHref = localizePath(`articles/${article.slug}`);
  const categoryHref = localizePath(`categories/${article.categorySlug}`);
  const showImage = Boolean(article.coverImageUrl) && !imageError;

  const mediaFallback = (
    <div
      className="flex h-full w-full flex-col justify-between bg-[var(--bg-surface-subtle)] p-5 text-[var(--text-muted)]"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono-tabular text-xs font-medium text-[var(--accent-teal)]">
          H22RG
        </span>
        <BookMarked className="h-4 w-4 text-[var(--text-muted)]" />
      </div>
      <p className="font-display text-sm font-medium text-[var(--text-secondary)] line-clamp-2">
        {article.categoryName}
      </p>
    </div>
  );

  if (variant === 'compact') {
    return (
      <article className="border-b border-[var(--border-hairline)] py-4 last:border-b-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
          <Link
            to={categoryHref}
            className="font-semibold text-[var(--accent-teal)] hover:underline"
          >
            {article.categoryName}
          </Link>
          <span aria-hidden="true">·</span>
          <time dateTime={article.publishedAt} className="font-mono-tabular">
            {formattedDate}
          </time>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {article.readingTimeMinutes} {t.sections.minRead}
          </span>
        </div>
        <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug text-[var(--text-primary)]">
          <Link to={articleHref} className="hover:text-[var(--accent-teal)] transition-colors">
            {article.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)] line-clamp-2">{article.excerpt}</p>
      </article>
    );
  }

  if (variant === 'featured') {
    return (
      <article className="grid grid-cols-1 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] lg:grid-cols-12">
        <div className="aspect-[16/9] w-full overflow-hidden border-b border-[var(--border-hairline)] lg:col-span-6 lg:aspect-auto lg:h-full lg:border-b-0 lg:border-e">
          {showImage ? (
            <img
              src={article.coverImageUrl}
              alt={article.coverImageAlt ?? article.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            mediaFallback
          )}
        </div>
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
              <Link
                to={categoryHref}
                className="font-semibold text-[var(--accent-teal)] hover:underline"
              >
                {article.categoryName}
              </Link>
              <span aria-hidden="true">·</span>
              <time dateTime={article.publishedAt} className="font-mono-tabular">
                {formattedDate}
              </time>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {article.readingTimeMinutes} {t.sections.minRead}
              </span>
            </div>
            <h3 className="mt-3 font-display text-2xl font-semibold leading-tight text-[var(--text-primary)] sm:text-3xl">
              <Link to={articleHref} className="hover:text-[var(--accent-teal)] transition-colors">
                {article.title}
              </Link>
            </h3>
            <p className="mt-3 editorial-measure text-base leading-relaxed text-[var(--text-secondary)]">
              {article.excerpt}
            </p>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-muted)]">
            <span>
              {t.sections.by} <strong className="font-medium text-[var(--text-primary)]">{article.authorName}</strong>
            </span>
            {article.isPreviewPlaceholder && <span>{t.sections.previewLabel}</span>}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] transition-colors hover:border-[var(--border-strong)]">
      <div className="aspect-[16/10] w-full overflow-hidden border-b border-[var(--border-hairline)]">
        {showImage ? (
          <img
            src={article.coverImageUrl}
            alt={article.coverImageAlt ?? article.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          mediaFallback
        )}
      </div>
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
            <Link
              to={categoryHref}
              className="font-semibold text-[var(--accent-teal)] hover:underline"
            >
              {article.categoryName}
            </Link>
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt} className="font-mono-tabular">
              {formattedDate}
            </time>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {article.readingTimeMinutes} {t.sections.minRead}
            </span>
          </div>
          <h3 className="mt-2.5 font-display text-xl font-semibold leading-snug text-[var(--text-primary)]">
            <Link to={articleHref} className="hover:text-[var(--accent-teal)] transition-colors">
              {article.title}
            </Link>
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] line-clamp-3">
            {article.excerpt}
          </p>
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
          <span>
            {t.sections.by} <strong className="font-medium text-[var(--text-primary)]">{article.authorName}</strong>
          </span>
          {article.isPreviewPlaceholder && <span>{t.sections.previewLabel}</span>}
        </div>
      </div>
    </article>
  );
}

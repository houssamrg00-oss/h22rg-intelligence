import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/src/context/LanguageContext';
import {CoreCategoryDefinition} from '@/src/types/editorial';

interface CategoryCardProps {
  category: CoreCategoryDefinition;
}

export function CategoryCard({category}: CategoryCardProps) {
  const {lang, t, localizePath} = useLanguage();
  const subcategories = category.subcategories[lang];

  return (
    <article className="flex flex-col justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 transition-colors hover:border-[var(--accent-teal)]">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-teal)]">
            {category.index}
          </span>
          <ArrowRight
            className="h-4 w-4 text-[var(--text-muted)] rtl:rotate-180"
            aria-hidden="true"
          />
        </div>
        <h3 className="mt-3 font-display text-lg font-semibold leading-snug text-[var(--text-primary)]">
          <Link
            to={localizePath(`categories/${category.slug}`)}
            className="hover:text-[var(--accent-teal)] transition-colors"
          >
            {category.title[lang]}
          </Link>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {category.description[lang]}
        </p>
      </div>

      <div className="mt-5 border-t border-[var(--border-hairline)] pt-3">
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          {subcategories.map((sub, idx) => (
            <span key={sub}>
              {idx > 0 && <span aria-hidden="true"> · </span>}
              {sub}
            </span>
          ))}
        </p>
        <Link
          to={localizePath(`categories/${category.slug}`)}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
        >
          <span>{t.sections.viewAll}</span>
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

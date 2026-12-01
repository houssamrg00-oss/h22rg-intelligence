import {useLanguage} from '@/src/context/LanguageContext';

export function SkipLink() {
  const {t} = useLanguage();
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[var(--accent-navy)] focus:text-white dark:focus:text-[var(--bg-canvas)] focus:font-medium focus:shadow-md"
    >
      {t.nav.skipToContent}
    </a>
  );
}

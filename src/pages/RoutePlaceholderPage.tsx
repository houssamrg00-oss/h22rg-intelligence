import {useParams} from 'react-router-dom';
import {CategoryCard} from '@/src/components/editorial/CategoryCard';
import {Container} from '@/src/components/ui/Container';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {CORE_CATEGORIES} from '@/src/config/site';
import {useLanguage} from '@/src/context/LanguageContext';

interface RoutePlaceholderPageProps {
  routeKey:
    | 'latest'
    | 'featured'
    | 'categories'
    | 'categoryDetail'
    | 'articleDetail'
    | 'reports'
    | 'guides'
    | 'search'
    | 'author'
    | 'about'
    | 'editorialPolicy'
    | 'factCheckingPolicy'
    | 'correctionsPolicy'
    | 'advertisingDisclosure'
    | 'privacyPolicy'
    | 'cookiePolicy'
    | 'termsOfUse'
    | 'contact';
}

export function RoutePlaceholderPage({routeKey}: RoutePlaceholderPageProps) {
  const {lang, t} = useLanguage();
  const {slug} = useParams<{slug?: string}>();

  const resolveTitle = (): string => {
    switch (routeKey) {
      case 'latest':
        return t.routes.latest;
      case 'featured':
        return t.routes.featured;
      case 'categories':
        return t.routes.categories;
      case 'categoryDetail': {
        const matched = CORE_CATEGORIES.find((cat) => cat.slug === slug);
        return matched ? matched.title[lang] : t.routes.categories;
      }
      case 'articleDetail':
        return t.routes.article;
      case 'reports':
        return t.routes.reports;
      case 'guides':
        return t.routes.guides;
      case 'search':
        return t.routes.search;
      case 'author':
        return t.routes.author;
      case 'about':
        return t.footer.links.about;
      case 'editorialPolicy':
        return t.footer.links.editorialPolicy;
      case 'factCheckingPolicy':
        return t.footer.links.factCheckingPolicy;
      case 'correctionsPolicy':
        return t.footer.links.correctionsPolicy;
      case 'advertisingDisclosure':
        return t.footer.links.advertisingDisclosure;
      case 'privacyPolicy':
        return t.footer.links.privacyPolicy;
      case 'cookiePolicy':
        return t.footer.links.cookiePolicy;
      case 'termsOfUse':
        return t.footer.links.termsOfUse;
      case 'contact':
        return t.footer.links.contact;
    }
  };

  const title = resolveTitle();
  const matchedCategory =
    routeKey === 'categoryDetail' ? CORE_CATEGORIES.find((cat) => cat.slug === slug) : undefined;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="border-b border-[var(--border-hairline)] pb-6">
          <p className="font-mono-tabular text-xs font-medium text-[var(--accent-teal)]">
            /{lang}
            {slug ? ` · ${slug}` : ''}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 editorial-measure text-sm leading-relaxed text-[var(--text-secondary)]">
            {matchedCategory ? matchedCategory.description[lang] : t.states.routeScaffoldNote}
          </p>
        </div>

        <div className="mt-8">
          {routeKey === 'categories' ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {CORE_CATEGORIES.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          ) : (
            <EmptyState />
          )}
        </div>
      </Container>
    </section>
  );
}

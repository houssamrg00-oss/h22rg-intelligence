import {SUPPORTED_LANGUAGES} from '@/src/config/site';
import {arDictionary} from '@/src/i18n/ar';
import {enDictionary, TranslationDictionary} from '@/src/i18n/en';
import {frDictionary} from '@/src/i18n/fr';
import {SupportedLanguage} from '@/src/types/editorial';

export const DICTIONARIES: Record<SupportedLanguage, TranslationDictionary> = {
  en: enDictionary,
  fr: frDictionary,
  ar: arDictionary,
};

export function isSupportedLanguage(value: string | undefined): value is SupportedLanguage {
  return value === 'en' || value === 'fr' || value === 'ar';
}

export function formatEditorialDate(isoDate: string, lang: SupportedLanguage): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(SUPPORTED_LANGUAGES[lang].locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function buildLocalizedPath(lang: SupportedLanguage, subPath = ''): string {
  const clean = subPath.replace(/^\/+/, '');
  return clean ? `/${lang}/${clean}` : `/${lang}`;
}

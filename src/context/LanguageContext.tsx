import React, {createContext, useContext, useEffect, useMemo} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {SITE_IDENTITY, SUPPORTED_LANGUAGES} from '@/src/config/site';
import {DICTIONARIES, buildLocalizedPath, isSupportedLanguage} from '@/src/i18n';
import {TranslationDictionary} from '@/src/i18n/en';
import {SupportedLanguage, TextDirection} from '@/src/types/editorial';

interface LanguageContextValue {
  lang: SupportedLanguage;
  dir: TextDirection;
  t: TranslationDictionary;
  localizePath: (subPath?: string) => string;
  switchLanguage: (targetLang: SupportedLanguage) => void;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({children}: {children: React.ReactNode}) {
  const params = useParams<{lang?: string}>();
  const location = useLocation();
  const navigate = useNavigate();

  const lang: SupportedLanguage = isSupportedLanguage(params.lang)
    ? params.lang
    : SITE_IDENTITY.defaultLanguage;
  const dir: TextDirection = SUPPORTED_LANGUAGES[lang].dir;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const value = useMemo<LanguageContextValue>(() => {
    const localizePath = (subPath = '') => buildLocalizedPath(lang, subPath);

    const switchLanguage = (targetLang: SupportedLanguage) => {
      if (targetLang === lang) {
        return;
      }
      const stripped = location.pathname.replace(/^\/(en|fr|ar)(?=\/|$)/, '');
      const nextPath = `/${targetLang}${stripped}${location.search}${location.hash}`;
      navigate(nextPath);
    };

    return {
      lang,
      dir,
      t: DICTIONARIES[lang],
      localizePath,
      switchLanguage,
    };
  }, [lang, dir, location.hash, location.pathname, location.search, navigate]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}

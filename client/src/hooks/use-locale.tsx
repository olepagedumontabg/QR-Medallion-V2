import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { translations, type TranslationKey } from '@/lib/translations';

export const SUPPORTED_LOCALES = ['en-US', 'en-CA', 'fr-CA'] as const;
export type SupportedLocale = typeof SUPPORTED_LOCALES[number];
export const DEFAULT_LOCALE: SupportedLocale = 'en-US';

const LOCALE_STORAGE_KEY = 'user-locale';

interface LocaleContextType {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  localeDisplayName: string;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

const LOCALE_DISPLAY_NAMES: Record<SupportedLocale, string> = {
  'en-US': 'English (US)',
  'en-CA': 'English (CA)',
  'fr-CA': 'Français (CA)',
};

function detectBrowserLocale(): SupportedLocale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  
  const browserLang = navigator.language;
  
  if (browserLang.startsWith('fr')) {
    return 'fr-CA';
  }
  
  if (browserLang === 'en-CA') {
    return 'en-CA';
  }
  
  return DEFAULT_LOCALE;
}

function getStoredLocale(): SupportedLocale | null {
  if (typeof localStorage === 'undefined') return null;
  
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored && SUPPORTED_LOCALES.includes(stored as SupportedLocale)) {
    return stored as SupportedLocale;
  }
  return null;
}

function getUrlLocale(): SupportedLocale | null {
  if (typeof window === 'undefined') return null;
  
  const params = new URLSearchParams(window.location.search);
  const urlLocale = params.get('locale');
  
  if (urlLocale && SUPPORTED_LOCALES.includes(urlLocale as SupportedLocale)) {
    return urlLocale as SupportedLocale;
  }
  return null;
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => {
    return getUrlLocale() || getStoredLocale() || detectBrowserLocale();
  });

  const setLocale = (newLocale: SupportedLocale) => {
    setLocaleState(newLocale);
    localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
  };

  useEffect(() => {
    const urlLocale = getUrlLocale();
    if (urlLocale && urlLocale !== locale) {
      setLocaleState(urlLocale);
      localStorage.setItem(LOCALE_STORAGE_KEY, urlLocale);
    }
  }, []);

  const localeDisplayName = LOCALE_DISPLAY_NAMES[locale];

  return (
    <LocaleContext.Provider value={{ locale, setLocale, localeDisplayName }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextType {
  const context = useContext(LocaleContext);
  if (context === undefined) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}

export function useTranslation() {
  const { locale } = useLocale();
  
  const t = useCallback((key: TranslationKey): string => {
    return translations[locale][key] || translations[DEFAULT_LOCALE][key] || key;
  }, [locale]);
  
  return { t, locale };
}

/* eslint-disable react-refresh/only-export-components -- this context file intentionally exports the LocaleProvider and useLocale hook together. */
import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
// es is the default locale, so it is bundled statically to avoid a first-paint
// flash for the majority of users. en is loaded on demand (see ensureLoaded)
// so its dictionary is only downloaded and held in memory when actually used.
import esTranslations from '../locales/es.json';
import AuthContext from './AuthContext';
import { useGeneralSettings } from './generalSettings';
import { SUPPORTED_LOCALES, canonicalLocale, isSupportedLocale } from '../shared/utils/localeCodes';

// Constants
const STORAGE_KEY = 'userLocale';
const DEFAULT_LOCALE = 'es';
const FALLBACK_LOCALE = 'en';

// Loaded dictionaries, keyed by locale. Only the default (es) is present at
// module load; others are added once their chunk resolves.
const translations = { es: esTranslations };

// One static loader per lazily-loaded locale. Keeping the import specifiers
// literal means no external string ever reaches a module path. Add an entry
// here when introducing another on-demand locale (es stays bundled below).
const localeLoaders = {
  en: () => import('../locales/en.json'),
};

// Module-level cache of the in-flight/settled dictionary promise per locale so
// the request is issued at most once (including across provider remounts).
const loading = Object.create(null);

const ensureLoaded = (locale) => {
  if (!isSupportedLocale(locale)) return Promise.resolve(null);
  if (translations[locale]) return Promise.resolve(translations[locale]);
  if (!Object.hasOwn(localeLoaders, locale)) return Promise.resolve(null);
  if (!loading[locale]) {
    loading[locale] = localeLoaders[locale]()
      .then((mod) => {
        translations[locale] = mod.default ?? mod;
        return translations[locale];
      })
      .catch(() => {
        // A failed dictionary load must not reject the caller; fall back to
        // key-based lookups (the same as an unset locale) and allow a retry.
        delete loading[locale];
        return null;
      });
  }
  return loading[locale];
};

// Utility functions
const getNestedValue = (obj, path) => {
  return path.reduce((current, key) => {
    if (current === null || current === undefined) return undefined;
    return Object.hasOwn(current, key) ? current[key] : undefined;
  }, obj);
};

const replaceParams = (template, params) => {
  return Object.entries(params).reduce((str, [key, value]) => {
    return str.replaceAll(`{${key}}`, String(value));
  }, template);
};

const isValidTranslation = (value) => {
  return typeof value === 'string' && value.length > 0;
};

const LocaleContext = createContext();

export const useLocale = () => {
  const context = useContext(LocaleContext);
  if (!context) {
    if (process.env.NODE_ENV === 'development') {
      // During hot reload, the context may be temporarily missing.
      // Return a fallback context to prevent crashes.
      console.warn('useLocale called outside LocaleProvider (may be due to hot reload). Returning fallback.');
      return {
        locale: DEFAULT_LOCALE,
        setLocale: () => { },
        t: (key, params = {}) => {
          // Simple fallback translation: return key, optionally replace params
          if (Object.keys(params).length > 0) {
            return Object.entries(params).reduce((str, [key, value]) =>
              str.replaceAll(`{${key}}`, String(value)), key);
          }
          return key;
        },
        getSupportedLocales: () => ['en', 'es'],
        getCurrentLocaleName: () => 'English'
      };
    }
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
};

export const LocaleProvider = ({ children }) => {
  const { settings: generalSettings } = useGeneralSettings();
  const regionalDefault = generalSettings?.default_locale;
  // Initialize from localStorage directly to avoid flicker. Gate on the
  // supported set (not the loaded dictionary) so a lazy locale such as "en" is
  // honored immediately even though its chunk is still on its way.
  const [locale, setLocale] = useState(() => {
    try {
      const savedLocale = localStorage.getItem(STORAGE_KEY);
      if (isSupportedLocale(savedLocale)) return savedLocale;
      if (isSupportedLocale(regionalDefault)) return regionalDefault;
      return DEFAULT_LOCALE;
    } catch {
      return DEFAULT_LOCALE;
    }
  });

  const { user } = useContext(AuthContext);
  const userSelectedRef = useRef(false);

  // Bumped each time a lazily-loaded dictionary finishes, so `t` (and the
  // context value) change identity and consumers re-render with real text
  // instead of the key they were shown while the dictionary was loading.
  const [dictVersion, setDictVersion] = useState(0);
  useEffect(() => {
    if (!isSupportedLocale(locale) || translations[locale]) return undefined;
    let active = true;
    ensureLoaded(locale).then((dict) => {
      if (active && dict) setDictVersion((version) => version + 1);
    });
    return () => {
      active = false;
    };
  }, [locale]);

  // Follow the deployment default only when the user has not chosen a locale.
  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(STORAGE_KEY);
      if (!savedLocale && isSupportedLocale(regionalDefault) && regionalDefault !== locale) {
        setLocale(regionalDefault);
      }
    } catch {
      // Storage unavailable: keep the current locale.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionalDefault]);

  // Sync with AuthContext user locale if available.
  // Depend on user?.locale so this only fires when the locale property
  // actually changes (e.g. on login or after saving profile), not on every
  // unrelated user-object mutation.
  const userLocale = user?.locale;
  useEffect(() => {
    if (isSupportedLocale(userLocale) && userLocale !== locale) {
      userSelectedRef.current = true;
      setLocale(userLocale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLocale]);

  // Save locale to localStorage only after an explicit user choice. This keeps
  // the deployment default usable until the user picks a language.
  useEffect(() => {
    const persistedLocale = canonicalLocale(locale);
    if (!userSelectedRef.current || !persistedLocale) return;
    try {
      localStorage.setItem(STORAGE_KEY, persistedLocale);
    } catch (error) {
      console.warn('Failed to save locale to localStorage:', error);
    }
  }, [locale]);

  // Keep the document language in sync so screen readers and the browser
  // hyphenation follow the active locale.
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const t = useCallback((key, params = {}) => {
    const keys = key.split('.');
    const currentDict = isSupportedLocale(locale) ? translations[locale] : undefined;
    let value = getNestedValue(currentDict, keys);

    // If translation not found, try fallback locale
    if (!isValidTranslation(value) && locale !== FALLBACK_LOCALE) {
      value = getNestedValue(translations[FALLBACK_LOCALE], keys);
    }

    // While a lazily-loaded dictionary is still in flight, lookups miss for a
    // different reason than a truly absent key: return the key quietly instead
    // of flooding the console. Consumers re-render once the dictionary loads.
    if (!isValidTranslation(value) && !currentDict) {
      return key;
    }

    // If still not found, return the key with a warning
    if (!isValidTranslation(value)) {
      console.warn(`Translation key "${key}" not found for locale "${locale}"`);
      return key;
    }

    // Replace parameters in the translation string
    return Object.keys(params).length > 0 ? replaceParams(value, params) : value;
    // dictVersion is a cache-busting dependency: `t` must change identity when a
    // lazily-loaded dictionary arrives, even though the value is never read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, dictVersion]);

  const changeLocale = useCallback((newLocale) => {
    if (isSupportedLocale(newLocale)) {
      userSelectedRef.current = true;
      setLocale(newLocale);
    } else {
      console.warn(`Locale "${newLocale}" is not supported. Supported locales:`, Object.keys(SUPPORTED_LOCALES));
    }
  }, []);

  const getSupportedLocales = useCallback(() => {
    return Object.keys(SUPPORTED_LOCALES);
  }, []);

  const getCurrentLocaleName = useCallback(() => {
    return isSupportedLocale(locale) ? SUPPORTED_LOCALES[locale] : locale;
  }, [locale]);

  const value = useMemo(() => ({
    locale,
    setLocale: changeLocale,
    t,
    getSupportedLocales,
    getCurrentLocaleName
  }), [locale, changeLocale, t, getSupportedLocales, getCurrentLocaleName]);

  // In development, validate all translation keys exist
  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line no-unused-vars
    const validateTranslations = (locale, translations) => {
      // Check for missing keys compared to fallback
      // Log warnings for incomplete translations
      console.warn('Translation incomplete:', locale, translations);
    };
  }

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
};
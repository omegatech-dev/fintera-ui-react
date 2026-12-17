/* eslint-disable react-refresh/only-export-components -- this context file intentionally exports the LocaleProvider and useLocale hook together. */
import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef, type ReactNode } from 'react';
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
type Dictionary = Record<string, unknown>;
type DictionaryModule = { default?: Dictionary };
export type TranslationParams = Record<string, string | number | boolean | null | undefined>;

interface LocaleContextValue {
  locale: string;
  setLocale: (locale: string) => void;
  t: (key: string, params?: TranslationParams) => string;
  getSupportedLocales: () => string[];
  getCurrentLocaleName: () => string;
}

const translations: Partial<Record<string, Dictionary>> = { es: esTranslations as Dictionary };

// One static loader per lazily-loaded locale. Keeping the import specifiers
// literal means no external string ever reaches a module path. Add an entry
// here when introducing another on-demand locale (es stays bundled below).
const localeLoaders: Record<string, () => Promise<DictionaryModule>> = {
  en: () => import('../locales/en.json'),
};

// Module-level cache of the in-flight/settled dictionary promise per locale so
// the request is issued at most once (including across provider remounts).
const loading: Partial<Record<string, Promise<Dictionary | null>>> = Object.create(null);

const ensureLoaded = (locale: string): Promise<Dictionary | null> => {
  if (!isSupportedLocale(locale)) return Promise.resolve(null);
  if (translations[locale]) return Promise.resolve(translations[locale]);
  if (!Object.hasOwn(localeLoaders, locale)) return Promise.resolve(null);
  if (!loading[locale]) {
    const load = localeLoaders[locale];
    if (!load) return Promise.resolve(null);
    loading[locale] = load()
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
  return loading[locale] ?? Promise.resolve(null);
};

// Utility functions
const getNestedValue = (obj: unknown, path: string[]): unknown => {
  return path.reduce<unknown>((current, key) => {
    if (current === null || typeof current !== "object") return undefined;
    return Object.hasOwn(current, key)
      ? (current as Record<string, unknown>)[key]
      : undefined;
  }, obj);
};

// `t()` runs for every translated label on every render, so cache the dotted
// key path split and the resolved value per dictionary object. Dictionaries are
// immutable module singletons; a lazy locale arriving replaces the dictionary
// object and therefore gets its own cache automatically.
const keyPaths = new Map<string, string[]>();
const dictionaryLookups = new WeakMap<Dictionary, Map<string, unknown>>();

const lookupTranslation = (dictionary: Dictionary | undefined, key: string): unknown => {
  if (!dictionary) return undefined;
  let lookups = dictionaryLookups.get(dictionary);
  if (!lookups) {
    lookups = new Map();
    dictionaryLookups.set(dictionary, lookups);
  }
  if (lookups.has(key)) return lookups.get(key);
  let path = keyPaths.get(key);
  if (!path) {
    path = key.split('.');
    keyPaths.set(key, path);
  }
  const value = getNestedValue(dictionary, path);
  lookups.set(key, value);
  return value;
};

const replaceParams = (template: string, params: TranslationParams): string => {
  return Object.entries(params).reduce((str, [key, value]) => {
    return str.replaceAll(`{${key}}`, String(value ?? ""));
  }, template);
};

const isValidTranslation = (value: unknown): value is string => {
  return typeof value === 'string' && value.length > 0;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export const useLocale = (): LocaleContextValue => {
  const context = useContext(LocaleContext);
  if (!context) {
    if (process.env.NODE_ENV === 'development') {
      // During hot reload, the context may be temporarily missing.
      // Return a fallback context to prevent crashes.
      console.warn('useLocale called outside LocaleProvider (may be due to hot reload). Returning fallback.');
      return {
        locale: DEFAULT_LOCALE,
        setLocale: () => { },
        t: (key: string, params: TranslationParams = {}) => {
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

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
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
    void ensureLoaded(locale)
      .then((dict) => {
        if (active && dict) setDictVersion((version) => version + 1);
      })
      .catch(() => undefined);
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

  const t = useCallback((key: string, params: TranslationParams = {}) => {
    const currentDict = isSupportedLocale(locale) ? translations[locale] : undefined;
    let value = lookupTranslation(currentDict, key);

    // If translation not found, try fallback locale
    if (!isValidTranslation(value) && locale !== FALLBACK_LOCALE) {
      value = lookupTranslation(translations[FALLBACK_LOCALE], key);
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

  const changeLocale = useCallback((newLocale: string) => {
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

  const getCurrentLocaleName = useCallback((): string => {
    return isSupportedLocale(locale)
      ? SUPPORTED_LOCALES[locale]
      : locale;
  }, [locale]);

  const value = useMemo(() => ({
    locale,
    setLocale: changeLocale,
    t,
    getSupportedLocales,
    getCurrentLocaleName
  }), [locale, changeLocale, t, getSupportedLocales, getCurrentLocaleName]);

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  );
};

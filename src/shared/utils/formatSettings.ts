const DEFAULT_FORMAT_SETTINGS = {
  currency: "HNL",
  locale: "es",
  timezone: "America/Tegucigalpa",
};

const LOCALE_CODES: Record<string, string> = {
  es: "es-HN",
  en: "en-US",
};

type FormatLocale = keyof typeof LOCALE_CODES;
export type FormatSettings = {
  currency: string;
  locale: FormatLocale;
  timezone: string;
};
export type FormatSettingsInput = {
  default_currency?: unknown;
  default_locale?: unknown;
  timezone?: unknown;
};

let current: FormatSettings = { ...DEFAULT_FORMAT_SETTINGS };

const safeTimezone = (timezone: string): string => {
  if (!timezone) return DEFAULT_FORMAT_SETTINGS.timezone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return timezone;
  } catch {
    return DEFAULT_FORMAT_SETTINGS.timezone;
  }
};

/**
 * Update the deployment-wide formatting defaults used by shared formatters.
 * Record-specific values (for example a contract currency) still take priority.
 */
export const setFormatSettings = (settings: FormatSettingsInput = {}): FormatSettings => {
  const requestedCurrency = String(settings.default_currency || "").trim().toUpperCase();
  const requestedLocale = typeof settings.default_locale === "string"
    ? settings.default_locale.trim()
    : "";
  current = {
    currency: /^[A-Z]{3}$/.test(requestedCurrency)
      ? requestedCurrency
      : DEFAULT_FORMAT_SETTINGS.currency,
    locale:
      requestedLocale in LOCALE_CODES
        ? (requestedLocale as FormatLocale)
        : DEFAULT_FORMAT_SETTINGS.locale,
    timezone: safeTimezone(String(settings.timezone || "").trim()),
  };
  return current;
};

export const getFormatSettings = (): FormatSettings => current;

export const getIntlLocale = (locale: string = current.locale): string =>
  LOCALE_CODES[locale] ?? LOCALE_CODES[DEFAULT_FORMAT_SETTINGS.locale] ?? "en-US";

export const getDefaultCurrency = () => current.currency;

export { DEFAULT_FORMAT_SETTINGS };

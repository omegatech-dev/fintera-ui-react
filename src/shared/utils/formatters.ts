import {
  getDefaultCurrency,
  getFormatSettings,
  getIntlLocale,
} from "./formatSettings";

type CurrencyOptions = { currency?: string; locale?: string; compact?: boolean };
type CurrencyFormat = string | CurrencyOptions;
type DateInput = string | number | Date | null | undefined;

export const formatLargeNumber = (num: number | string | null | undefined, locale?: string): string => {
  const value = Number(num || 0);
  if (Number.isNaN(value)) return "0";
  const localeCode = locale || getIntlLocale();
  if (value >= 1000000000) {
    const formatted = (value / 1000000000).toFixed(1);
    return formatted.replace(".0", "") + "B";
  } else if (value >= 1000000) {
    const formatted = (value / 1000000).toFixed(1);
    return formatted.replace(".0", "") + "M";
  } else if (value >= 1000) {
    const formatted = (value / 1000).toFixed(1);
    return formatted.replace(".0", "") + "K";
  }
  return value.toLocaleString(localeCode);
};

const CURRENCY_PREFIXES = {
  HNL: "L",
  GTQ: "Q",
};

// Intl formatter construction is comparatively expensive and was previously
// repeated for every table cell / row. Locale, currency and timezone come from
// module settings, so the set of formatter option combinations is tiny.
const numberFormatters = new Map<string, Intl.NumberFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

const getNumberFormatter = (
  locale: string,
  options: Intl.NumberFormatOptions
): Intl.NumberFormat => {
  const fractionDigits = options.maximumFractionDigits ?? 0;
  const key = `${locale}|${options.notation ?? "standard"}|${fractionDigits}`;
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormatters.set(key, formatter);
  }
  return formatter;
};

const getDateFormatter = (locale: string, timeZone: string): Intl.DateTimeFormat => {
  const key = `${locale}|${timeZone}`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone,
    });
    dateFormatters.set(key, formatter);
  }
  return formatter;
};

const getDateTimeFormatter = (locale: string, timeZone: string): Intl.DateTimeFormat => {
  const key = `${locale}|${timeZone}`;
  let formatter = dateTimeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    });
    dateTimeFormatters.set(key, formatter);
  }
  return formatter;
};

/**
 * @param {number|string} v
 * @param {string|{currency?: string, locale?: string, compact?: boolean}} options
 *   A currency code string for backwards compatibility, or an options object.
 *   `compact` renders large values with locale-aware abbreviations (L 1.99M).
 */
export const formatCurrency = (v: number | string | null | undefined, options: CurrencyFormat = {}): string => {
  if (v === null || v === undefined || v === "") return "—";
  const num = Number(v);
  if (Number.isNaN(num)) return String(v);
  const opts: CurrencyOptions = typeof options === "string" ? { currency: options } : options;
  const code = String(opts.currency || getDefaultCurrency()).toUpperCase();
  const intlLocale = opts.locale || getIntlLocale();
  const fractionDigits = opts.compact ? 2 : Number.isInteger(num) ? 0 : 2;
  const formatted = getNumberFormatter(
    intlLocale,
    opts.compact
      ? { notation: "compact", maximumFractionDigits: fractionDigits }
      : {
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits,
        }
  ).format(num);
  const prefix = CURRENCY_PREFIXES[code as keyof typeof CURRENCY_PREFIXES];
  return prefix ? `${prefix} ${formatted}` : `${formatted} ${code}`;
};

const isZeroDate = (value: DateInput): boolean => {
  const raw = String(value || "");
  return raw.startsWith("0001-01-01") || raw.startsWith("0000-00-00");
};

export const formatDate = (d: DateInput): string => {
  if (!d || isZeroDate(d)) return "—";
  const value = DATE_ONLY_RE.test(String(d))
    ? `${d}T12:00:00`
    : d;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(d);
  const { timezone } = getFormatSettings();
  return getDateFormatter(getIntlLocale(), timezone).format(dt);
};

export const formatDateTime = (d: DateInput): string => {
  if (!d || isZeroDate(d)) return "—";
  const value = DATE_ONLY_RE.test(String(d))
    ? `${d}T12:00:00`
    : d;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  const { timezone } = getFormatSettings();
  return getDateTimeFormatter(getIntlLocale(), timezone).format(dt);
};

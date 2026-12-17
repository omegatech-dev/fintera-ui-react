import { format } from "date-fns";
import { enUS, es } from "date-fns/locale";
import { getFormatSettings } from "@/shared/utils/formatSettings";

type Translator = (key: string) => string;

const HAS_TIMEZONE = /(z|[+-]\d{2}:?\d{2})$/i;

const parseAuditDate = (value: unknown): Date | null => {
  if (!value) return null;
  const normalized =
    typeof value === "string" && !HAS_TIMEZONE.test(value) ? `${value}Z` : value;
  const date = new Date(normalized as string | number | Date);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getZonedDateParts = (date: Date) => {
  const { timezone } = getFormatSettings();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
};

export const getAuditDateKey = (value: unknown): string => {
  const date = parseAuditDate(value);
  if (!date) return "";
  const { timezone } = getFormatSettings();
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
};

export const formatAuditDateLabel = (value: unknown, locale: string): string => {
  const date = parseAuditDate(value);
  if (!date) return "";
  const { year, month, day } = getZonedDateParts(date);
  const zonedDate = new Date(year, month - 1, day, 12);
  return format(
    zonedDate,
    locale === "es" ? "EEEE, d 'de' MMMM" : "EEEE, MMMM d",
    { locale: locale === "es" ? es : enUS }
  );
};

export const formatAuditTime = (value: unknown, locale: string, t: Translator): string => {
  const date = parseAuditDate(value);
  if (!date) return t("common.notAvailable");
  const rawLocale = t("common.locale_code");
  const localeCode = /^[a-z]{2}(-[a-z]{2})?$/i.test(rawLocale || "")
    ? rawLocale
    : locale === "es"
      ? "es-ES"
      : "en-US";
  const { timezone } = getFormatSettings();
  return date
    .toLocaleTimeString(localeCode, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone,
    })
    .replace(/\s+/g, " ")
    .replace(/([ap])\. ?m\./i, "$1.m.")
    .trim();
};

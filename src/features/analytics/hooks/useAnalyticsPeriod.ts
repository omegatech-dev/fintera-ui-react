import { useCallback, useMemo, useState } from "react";
import type { Translator } from "../types";

export type AnalyticsPeriodMode = "month" | "quarter" | "year" | "custom";

export interface AnalyticsPeriod {
  mode: AnalyticsPeriodMode;
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  year: number;
  startDate: string;
  endDate: string;
  prevStartDate: string;
  prevEndDate: string;
  label: string;
  prevLabel: string;
  quarter: number | null;
}

const MONTH_LABELS = [
  "months.january",
  "months.february",
  "months.march",
  "months.april",
  "months.may",
  "months.june",
  "months.july",
  "months.august",
  "months.september",
  "months.october",
  "months.november",
  "months.december",
];

const MONTH_SHORT = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const isoDay = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const shiftYear = (date: Date, years: number): Date => {
  const shifted = new Date(date.getTime());
  shifted.setFullYear(shifted.getFullYear() - years);
  return shifted;
};

const quarterOf = (month: number): number => Math.floor(month / 3);

const shortLabel = (t: Translator | undefined, date: Date): string => {
  const key = MONTH_LABELS[date.getMonth()] ?? "";
  const translated = t && key ? t(key) : key;
  if (!translated || translated === key) return MONTH_SHORT[date.getMonth()] ?? "";
  return translated.slice(0, 3);
};

/**
 * Human range label like `Ene–Nov 2026` (same-month ranges render one month).
 */
const rangeLabel = (t: Translator | undefined, start: Date, end: Date): string => {
  const sameMonth =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth();
  if (sameMonth)
    return `${shortLabel(t, start)} ${start.getFullYear()}`;
  if (start.getFullYear() === end.getFullYear())
    return `${shortLabel(t, start)}–${shortLabel(t, end)} ${end.getFullYear()}`;
  return `${shortLabel(t, start)} ${start.getFullYear()}–${shortLabel(
    t,
    end
  )} ${end.getFullYear()}`;
};

/**
 * Single period model for Analytics: one mode + anchor date derive the
 * selected range and the identical range one year back for comparisons.
 */
export function useAnalyticsPeriod(t?: Translator) {
  const [now] = useState(() => new Date());
  const [mode, setMode] = useState<AnalyticsPeriodMode>("year");
  const [anchor, setAnchor] = useState<Date>(now);
  const [customRange, setCustomRange] = useState<{ start: Date; end: Date } | null>(null);

  const changeMode = useCallback((nextMode: AnalyticsPeriodMode) => {
    setMode(nextMode);
  }, []);

  const step = useCallback(
    (direction: number) => {
      setAnchor((current) => {
        const next = new Date(current.getTime());
        if (mode === "month") next.setMonth(next.getMonth() + direction);
        else if (mode === "quarter")
          next.setMonth(next.getMonth() + 3 * direction);
        else next.setFullYear(next.getFullYear() + direction);
        return next;
      });
    },
    [mode]
  );

  const period = useMemo<AnalyticsPeriod>(() => {
    let start: Date;
    let end: Date;
    if (mode === "custom" && customRange) {
      start = customRange.start;
      end = customRange.end;
    } else if (mode === "month") {
      start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    } else if (mode === "quarter") {
      const q = quarterOf(anchor.getMonth());
      start = new Date(anchor.getFullYear(), q * 3, 1);
      end = new Date(anchor.getFullYear(), q * 3 + 3, 0);
    } else {
      start = new Date(anchor.getFullYear(), 0, 1);
      end =
        anchor.getFullYear() === now.getFullYear()
          ? now
          : new Date(anchor.getFullYear(), 11, 31);
    }
    const prevStart = shiftYear(start, 1);
    const prevEnd = shiftYear(end, 1);

    return {
      mode,
      start,
      end,
      prevStart,
      prevEnd,
      year: anchor.getFullYear(),
      startDate: isoDay(start),
      endDate: isoDay(end),
      prevStartDate: isoDay(prevStart),
      prevEndDate: isoDay(prevEnd),
      label: rangeLabel(t, start, end),
      prevLabel: rangeLabel(t, prevStart, prevEnd),
      quarter: mode === "quarter" ? quarterOf(anchor.getMonth()) + 1 : null,
    };
  }, [mode, anchor, customRange, t, now]);

  const applyCustomRange = useCallback((start: Date, end: Date) => {
    setCustomRange({ start, end });
    setMode("custom");
  }, []);

  return {
    period,
    mode,
    setMode: changeMode,
    step,
    applyCustomRange,
    setAnchor,
  };
}

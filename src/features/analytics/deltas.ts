/**
 * Delta helpers for the Analytics KPI cards. Comparisons are always against
 * the same range one year back; when that range has no data the delta is
 * suppressed (never a fabricated percentage).
 */

export const percentDelta = (current: number | string | null | undefined, previous: number | string | null | undefined): string | null => {
  const cur = Number(current);
  const prev = Number(previous);
  if (!Number.isFinite(cur) || !Number.isFinite(prev) || prev <= 0) {
    return null;
  }
  const value = ((cur - prev) / prev) * 100;
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
};

export const absoluteDelta = (current: number | string | null | undefined, previous: number | string | null | undefined): string | null => {
  if (current == null || previous == null) return null;
  const cur = Number(current);
  const prev = Number(previous);
  if (!Number.isFinite(cur) || !Number.isFinite(prev)) return null;
  const value = cur - prev;
  return `${value > 0 ? "+" : ""}${value}`;
};

export const pointsDelta = (currentRate: number | string | null | undefined, previousRate: number | string | null | undefined): string | null => {
  if (currentRate == null || previousRate == null) return null;
  const cur = Number(currentRate);
  const prev = Number(previousRate);
  if (!Number.isFinite(cur) || !Number.isFinite(prev)) return null;
  const value = cur - prev;
  return `${value > 0 ? "+" : ""}${value.toFixed(0)} pts`;
};

export const rate = (numerator: number | string | null | undefined, denominator: number | string | null | undefined): number | null => {
  const num = Number(numerator);
  const den = Number(denominator);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
  return (num / den) * 100;
};

import { NEW_SELLER_SCORE, isNewSellerScore } from "./score";

type RecordValue = Record<string, unknown>;

const firstDefined = (...values: unknown[]): unknown =>
  values.find((value) => value !== undefined && value !== null);

export const readSellerScore = (source: RecordValue | null | undefined) => {
  if (!source) return null;
  const value = firstDefined(
    source.score,
    source.acceptance_score,
    source.seller_score,
    (source.seller as RecordValue | undefined)?.score
  );
  return value === undefined ? null : value;
};

export const readSellerScoreMetrics = (source: RecordValue | null | undefined) => {
  const metrics =
    (source?.score_metrics as RecordValue | undefined) ||
    (source?.acceptance_metrics as RecordValue | undefined) ||
    ((source?.seller as RecordValue | undefined)?.score_metrics as RecordValue | undefined) ||
    {};
  const accepted = Number(
    firstDefined(
      metrics.accepted_count,
      source?.accepted_assignments,
      source?.accepted_count
    ) || 0
  );
  const expired = Number(
    firstDefined(
      metrics.expired_count,
      source?.expired_assignments,
      source?.expired_count
    ) || 0
  );
  const windowDays = Number(
    firstDefined(metrics.window_days, source?.score_window_days) || 90
  );
  return {
    accepted,
    expired,
    total: accepted + expired,
    windowDays,
    isNew: accepted + expired === 0,
  };
};

export const scorePercent = (value: string | number | null | undefined) => {
  if (isNewSellerScore(value)) return NEW_SELLER_SCORE;
  const numeric = Number(value);
  return Number.isNaN(numeric) ? NEW_SELLER_SCORE : Math.round(numeric);
};

export const readScoreOverride = (source: RecordValue | null | undefined) => {
  if (!source) return null;
  const by = firstDefined(
    source.score_override_by_name,
    source.score_override_by,
    source.score_updated_by,
    (source.score_override as RecordValue | undefined)?.by
  );
  const at = firstDefined(
    source.score_override_at,
    source.score_override_date,
    source.score_updated_at,
    (source.score_override as RecordValue | undefined)?.at
  );
  const reason = firstDefined(
    source.score_override_reason,
    (source.score_override as RecordValue | undefined)?.reason
  );
  const name =
    by && typeof by === "object"
      ? firstDefined((by as RecordValue).full_name, (by as RecordValue).name)
      : typeof by === "string"
        ? by
        : null;
  if (!name && !at && !reason) return null;
  return { name: name || null, at: at || null, reason: reason || null };
};

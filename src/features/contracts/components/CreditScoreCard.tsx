import { memo } from "react";
import { useLocale } from "../../../contexts/LocaleContext";

const FICO_MIN = 300;
const FICO_MAX = 850;
const FICO_RANGE = FICO_MAX - FICO_MIN;

const TICKS = [300, 580, 670, 850];

const positionOf = (score: number): number =>
  Math.min(Math.max(((score - FICO_MIN) / FICO_RANGE) * 100, 0), 100);

interface CreditScoreCardProps {
  creditScore?: number | string | null;
}

function CreditScoreCard({ creditScore }: CreditScoreCardProps) {
  const { t } = useLocale();
  const hasScore =
    creditScore !== null && creditScore !== undefined && creditScore !== "";
  const raw = Number(creditScore);
  const score = Math.round(Math.max(FICO_MIN, Math.min(FICO_MAX, raw || 0)));

  if (!hasScore || !Number.isFinite(raw)) {
    return (
      <div className="rounded-control border border-line bg-surface-2 p-3">
        <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
          {t("creditScore.title")}
        </p>
        <p className="mt-1 text-body font-semibold text-ink-2">
          {t("creditScore.unknownScore")}
        </p>
        <p className="mt-1 text-micro text-ink-3">{t("creditScore.ficoRange")}</p>
      </div>
    );
  }

  const band = score >= 670 ? "good" : score >= 580 ? "regular" : "bad";
  const tone =
    band === "good"
      ? "text-brand-strong"
      : band === "regular"
        ? "text-warning"
        : "text-danger";
  const descriptor =
    band === "good"
      ? t("creditScore.descriptorGood")
      : band === "regular"
        ? t("creditScore.descriptorRegular")
        : t("creditScore.descriptorBad");

  return (
    <div className="rounded-control border border-line bg-surface-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
          {t("creditScore.title")}
        </p>
        <p className="text-micro font-semibold text-ink-3">
          {t("creditScore.ficoRange")}
        </p>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className={`text-section font-bold tabular-nums ${tone}`}>
          {score}
        </span>
        <span className={`text-label font-bold ${tone}`}>{descriptor}</span>
      </div>

      <div className="relative mt-3">
        <div className="flex h-2 w-full overflow-hidden rounded-full">
          <span className="bg-danger" style={{ width: `${positionOf(579)}%` }} />
          <span
            className="bg-warning"
            style={{ width: `${positionOf(669) - positionOf(579)}%` }}
          />
          <span className="flex-1 bg-brand" />
        </div>
        <span
          aria-hidden="true"
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ink shadow-pop"
          style={{ left: `${positionOf(score)}%` }}
        />
      </div>

      <div className="relative mt-1 h-3 text-micro text-ink-3">
        {TICKS.map((tick) => (
          <span
            key={tick}
            className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
            style={{ left: `${positionOf(tick)}%` }}
          >
            {tick}
          </span>
        ))}
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 text-micro text-ink-3">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-danger" />
          {t("creditScore.legendBad")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-warning" />
          {t("creditScore.legendRegular")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          {t("creditScore.legendGood")}
        </span>
      </div>
    </div>
  );
}

export default memo(CreditScoreCard);

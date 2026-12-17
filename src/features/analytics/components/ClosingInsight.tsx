import { memo } from "react";
import { Link } from "react-router-dom";
import type { Translator } from "../types";

interface ClosingInsightProps {
  insight?: { text: string; link: string } | null;
  t: Translator;
}

const ClosingInsight = memo(({ insight, t }: ClosingInsightProps) => {
  if (!insight) return null;
  return (
    <div
      role="status"
      className="flex min-h-[54px] flex-wrap items-center gap-2.5 rounded-control border border-warning-border bg-warning-faint px-4 py-2 text-label font-semibold text-warning-strong"
    >
      <svg
        className="h-4 w-4 shrink-0 text-warning"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        />
      </svg>
      <p className="min-w-0 flex-1 leading-snug">{insight.text}</p>
      <Link
        to={insight.link}
        className="shrink-0 whitespace-nowrap text-label font-bold text-warning hover:underline"
      >
        {t("analytics.viewProject")} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
});

export default ClosingInsight;

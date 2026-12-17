
import { memo, type ReactNode } from "react";
import { useLocale } from "@/contexts/LocaleContext";

const pct = (value: unknown, total: unknown): string =>
  total ? `${Math.round((Number(value || 0) / Number(total)) * 100)}%` : "0%";

const money = (value: unknown, locale: string): string => {
  const amount = Number(value);
  if (value === null || value === undefined || !Number.isFinite(amount)) {
    return "—";
  }
  return `L ${amount.toLocaleString(locale === "en" ? "en-US" : "es-HN", {
    maximumFractionDigits: 0,
  })}`;
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  caption: ReactNode;
  tone?: "default" | "danger";
}

const StatCard = ({ label, value, caption, tone = "default" }: StatCardProps) => {
  const isDanger = tone === "danger";
  return (
    <div
      className={`flex min-h-[96px] flex-col justify-center gap-1 rounded-xl border p-3.5 ${
        isDanger
          ? "border-danger/25 bg-danger-soft"
          : "border-line bg-surface"
      }`}
    >
      <p
        className={`text-micro font-bold uppercase tracking-wide ${
          isDanger ? "text-danger" : "text-ink-3"
        }`}
      >
        {label}
      </p>
      <p
        className={`text-[21px] font-bold leading-tight ${
          isDanger ? "text-danger" : "text-ink"
        }`}
      >
        {value}
      </p>
      <p
        className={`text-micro font-medium ${
          isDanger ? "text-danger/80" : "text-ink-3"
        }`}
      >
        {caption}
      </p>
    </div>
  );
};

interface StatsBag {
  total?: number | string | null;
  active?: number | string | null;
  approved?: number | string | null;
  cancelled?: number | string | null;
  pending_balance?: number | string | null;
  overdue?: number | string | null;
  overdue_count?: number | string | null;
  [key: string]: unknown;
}

const ContractStats = memo(function ContractStats({ stats }: { stats?: StatsBag | null }) {
  const { t, locale } = useLocale();
  const bag = stats || {};
  const total = Number(bag.total || 0);
  const active = Number(bag.active ?? bag.approved ?? 0);
  const cancelled = Number(bag.cancelled || 0);
  const overdueCount = Number(bag.overdue_count || 0);
  const hasBalance =
    bag.pending_balance !== null && bag.pending_balance !== undefined;

  const cards: StatCardProps[] = [
    {
      label: t("contracts.activeContracts"),
      value: active,
      caption: `${pct(active, total)} ${t("contracts.ofTotal")}`,
    },
    {
      label: t("contracts.pendingBalance"),
      value: hasBalance ? money(bag.pending_balance, locale) : "—",
      caption: `${active} ${t("contracts.activeContracts").toLowerCase()}`,
    },
    {
      label: t("contracts.moratory"),
      value: money(bag.overdue, locale),
      caption: t("payments.kpiOverdue", { count: overdueCount }),
      tone: "danger" as const,
    },
    {
      label: t("contracts.status.cancelled"),
      value: cancelled,
      caption: `${pct(cancelled, total)} ${t("contracts.ofTotal")}`,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
      {cards.map((card) => (
        <StatCard key={card.label} {...card} />
      ))}
    </div>
  );
});

export default ContractStats;

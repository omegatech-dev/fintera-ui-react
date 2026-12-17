
import { useLocale } from "../../../contexts/LocaleContext";

const OPTIONS = [
  { value: "", labelKey: "payments.overdueAgeAll" },
  { value: "30", labelKey: "payments.overdueAge30" },
  { value: "60", labelKey: "payments.overdueAge60" },
  { value: "90", labelKey: "payments.overdueAge90Plus" },
];

interface OverdueAgeFilterProps {
  value?: string;
  onChange?: (value: string) => void;
  className?: string;
}

function OverdueAgeFilter({ value, onChange, className = "" }: OverdueAgeFilterProps) {
  const { t } = useLocale();

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <span className="shrink-0 text-micro font-semibold text-ink-3">
        {t("payments.overdueAge")}
      </span>
      <div
        role="radiogroup"
        aria-label={t("payments.overdueAge")}
        className="flex flex-wrap items-center gap-1.5"
      >
        {OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value || "all"}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange?.(option.value)}
              className={`h-7 rounded-chip border px-2.5 text-[10.5px] font-semibold transition-colors ${
                selected
                  ? "border-transparent bg-brand-soft text-brand-strong"
                  : "border-line bg-surface text-ink-2 hover:text-ink"
              }`}
            >
              {t(option.labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default OverdueAgeFilter;

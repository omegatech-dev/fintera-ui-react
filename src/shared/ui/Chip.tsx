import type { ReactNode } from "react";

const TONES = {
  success: "bg-brand-soft text-brand-strong",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  violet: "bg-violet-soft text-violet",
  neutral: "border border-line bg-surface-2 text-ink-2",
};

type ChipProps = {
  tone?: keyof typeof TONES;
  className?: string;
  children?: ReactNode;
};

function Chip({ tone = "neutral", className = "", children }: ChipProps) {
  return (
    <span
      className={`inline-flex h-6 items-center justify-center rounded-chip px-2 text-micro font-bold leading-none ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export default Chip;

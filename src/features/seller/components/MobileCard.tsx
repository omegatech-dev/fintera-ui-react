
import type { ReactNode } from "react";

type MobileCardProps = {
  title: ReactNode;
  meta?: ReactNode;
  detail?: ReactNode;
  value?: ReactNode;
  chip?: ReactNode;
  caption?: ReactNode;
  action?: ReactNode;
};

function MobileCard({ title, meta, detail, value, chip, caption, action }: MobileCardProps) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-ink">{title}</p>
          {meta && (
            <p className="truncate text-micro text-ink-3">{meta}</p>
          )}
          {detail && (
            <p className="text-micro text-ink-3">{detail}</p>
          )}
        </div>
        {value && (
          <p className="shrink-0 text-body font-bold tabular-nums text-brand-strong">
            {value}
          </p>
        )}
      </div>
      {(chip || caption || action) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {chip}
            {caption && (
              <span className="truncate text-micro text-ink-3">{caption}</span>
            )}
          </div>
          {action}
        </div>
      )}
    </div>
  );
}

export default MobileCard;

import { Link } from "react-router-dom";

/**
 * Shared shell for the Analytics full-ranking pages: title with the
 * effective range, the filter row and a back affordance.
 */
export default function RankingLayout({ title, rangeLabel, filters, children }: {
  title: {
    text: string | number;
    backLabel: string | number;
  };
  rangeLabel?: string | number;
  filters?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <main className="min-h-screen w-full bg-canvas px-6 pb-6 page-shell xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto max-w-[1600px] space-y-5">
        <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-label font-semibold text-ink-3">
              <Link
                to="/analytics"
                className="inline-flex items-center gap-1 hover:text-brand-strong hover:underline"
              >
                <span aria-hidden="true">←</span>
                {title.backLabel}
              </Link>
            </p>
            <h1 className="mt-1 text-page font-bold tracking-tight text-ink">
              {title.text}
            </h1>
            <p className="mt-1 text-body text-ink-3">{rangeLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">{filters}</div>
        </header>
        {children}
      </div>
    </main>
  );
}

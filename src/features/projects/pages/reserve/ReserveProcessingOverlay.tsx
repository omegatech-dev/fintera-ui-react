import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocale, type TranslationParams } from "@/contexts/LocaleContext";

const CHECK_PATH = "M5 12.5l4.5 4.5L19.5 7";

type CheckIconProps = { className?: string };

function CheckIcon({ className = "" }: CheckIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <path
        d={CHECK_PATH}
        pathLength="1"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Schematic lot being scanned while the reservation is created. */
function LotScanBadge({ done }: { done: boolean }) {
  return (
    <div className="relative mx-auto h-28 w-28" aria-hidden="true">
      <svg
        viewBox="0 0 112 112"
        className={`absolute inset-0 h-full w-full animate-ring-slow ${
          done ? "text-success-200" : "text-brand/40"
        }`}
      >
        <circle
          cx="56"
          cy="56"
          r="52"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="5 9"
          strokeLinecap="round"
        />
      </svg>

      {!done && (
        <span className="animate-halo-ring absolute inset-4 rounded-full bg-brand/10" />
      )}

      <div
        className={`absolute inset-5 overflow-hidden rounded-2xl border shadow-xs transition-colors duration-500 ${
          done
            ? "border-success-200 bg-success-50"
            : "border-success-200 bg-gradient-to-br from-surface via-surface to-success-50"
        }`}
      >
        {done ? (
          <CheckIcon className="animate-check-draw absolute inset-0 m-auto h-9 w-9 text-success-400" />
        ) : (
          <>
            <svg viewBox="0 0 64 64" className="h-full w-full">
              <polygon
                points="13,17 49,13 53,45 17,51"
                className="fill-brand/10 stroke-brand/60"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="33" cy="32" r="2.6" className="fill-brand" />
            </svg>
            <span className="animate-lot-scan absolute inset-x-1 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-brand to-transparent" />
          </>
        )}
      </div>
    </div>
  );
}

type TranslateFn = (key: string, params?: TranslationParams) => string;

type ProcessingPhase = "creating" | "receipt" | "done" | null;

type OverlayStep = { key: string; label: string };

function stepsFor(hasReceiptStep: boolean, t: TranslateFn): OverlayStep[] {
  const steps = [
    {
      key: "validate",
      label: t("reservations.sellerWizard.processing.stepValidate"),
    },
    {
      key: "create",
      label: t("reservations.sellerWizard.processing.stepCreate"),
    },
  ];
  if (hasReceiptStep) {
    steps.push({
      key: "receipt",
      label: t("reservations.sellerWizard.processing.stepReceipt"),
    });
  }
  return steps;
}

function stepState(
  index: number,
  phase: ProcessingPhase
): "done" | "active" | "pending" {
  if (phase === "done") return "done";
  if (index === 0) return "done";
  if (index === 1) return phase === "creating" ? "active" : "done";
  return phase === "receipt" ? "active" : "pending";
}

/**
 * Blocking overlay shown while the reservation contract and its receipt are
 * being sent. Phases: "creating", "receipt" and "done" (success flash).
 */
export type ReserveProcessingOverlayProps = {
  phase: ProcessingPhase;
  hasReceiptStep?: boolean;
  lotName?: string | null;
  amountLabel?: string | null;
};

export default function ReserveProcessingOverlay({
  phase,
  hasReceiptStep = false,
  lotName,
  amountLabel,
}: ReserveProcessingOverlayProps) {
  const { t } = useLocale();
  const isOpen = Boolean(phase);

  // Lock the page scroll only while the overlay is visible. Keying the effect
  // on `isOpen` avoids re-locking on every phase change.
  useEffect(() => {
    if (!isOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const done = phase === "done";
  const steps = stepsFor(hasReceiptStep, t);
  const hasSummary = Boolean(lotName || amountLabel);

  return createPortal(
    <div
      className="motion-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-surface/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reservation-processing-title"
      aria-describedby="reservation-processing-description"
    >
      <div className="motion-fade-up w-full max-w-sm space-y-5 rounded-sheet border border-line bg-surface p-6 text-center shadow-pop">
        <LotScanBadge done={done} />

        <div className="space-y-1">
          <h2
            id="reservation-processing-title"
            aria-live="polite"
            className="text-section font-bold text-ink"
          >
            {done
              ? t("reservations.sellerWizard.processing.successTitle")
              : t("reservations.sellerWizard.processing.title")}
          </h2>
          <p
            id="reservation-processing-description"
            className="text-body text-ink-3"
          >
            {done
              ? t("reservations.sellerWizard.processing.successSubtitle")
              : t("reservations.sellerWizard.processing.subtitle")}
          </p>
        </div>

        {hasSummary && (
          <div className="flex items-center justify-center gap-2 rounded-control border border-line bg-surface-2 px-3 py-2 text-label font-semibold text-ink-2">
            {lotName && <span className="text-ink">{lotName}</span>}
            {lotName && amountLabel && <span aria-hidden="true">·</span>}
            {amountLabel && (
              <span className="tabular-nums">{amountLabel}</span>
            )}
          </div>
        )}

        <ol className="space-y-2.5 text-left">
          {steps.map((step, index) => {
            const state = stepState(index, phase);
            return (
              <li
                key={step.key}
                aria-current={state === "active" ? "step" : undefined}
                data-state={state}
                className="flex items-center gap-3"
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${
                    state === "done"
                      ? "border-success-200 bg-success-400 text-white"
                      : state === "active"
                        ? "border-brand/30 bg-surface"
                        : "border-line bg-surface"
                  }`}
                >
                  {state === "done" ? (
                    <CheckIcon className="h-3.5 w-3.5" />
                  ) : state === "active" ? (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-line-strong" />
                  )}
                </span>
                <span
                  className={`text-body transition-colors ${
                    state === "active"
                      ? "font-bold text-ink"
                      : state === "done"
                        ? "font-semibold text-ink-2"
                        : "text-ink-3"
                  }`}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="space-y-2.5">
          <div
            className="h-1 w-full overflow-hidden rounded-full bg-track"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full bg-gradient-to-r from-success-200 via-brand to-success-200 ${
                done
                  ? "w-full"
                  : "animate-progress-sweep w-1/3 motion-reduce:w-full motion-reduce:animate-none"
              }`}
            />
          </div>
          {!done && (
            <>
              <p className="text-micro font-semibold text-ink-2">
                {t("reservations.sellerWizard.processing.keepOpen")}
              </p>
              <p className="text-micro text-ink-3">
                {t("reservations.sellerWizard.processing.slowHint")}
              </p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

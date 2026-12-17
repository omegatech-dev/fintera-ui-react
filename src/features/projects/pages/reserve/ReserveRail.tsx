
import type { ReactNode } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import ReserveSellerCard from "./ReserveSellerCard";
import { CheckIcon } from "./ReserveIcons";
import { formatCurrency, formatDate, percentOf } from "./reserveMath";

type ReserveRailProps = {
  step: number;
  price: unknown;
  cashPrice?: unknown;
  financedPrice?: unknown;
  directPriceWarning?: boolean;
  reserve: unknown;
  prima: unknown;
  term: number;
  monthly: unknown;
  financingType: string;
  maxPaymentDate?: string | null;
  currency: string;
  lot?: { name?: string | null } | null;
  projectName?: string | null;
  lotMeta?: ReactNode;
  lotStatusTone?: "success" | "warning" | "danger" | "info" | "violet" | "neutral";
  lotStatusLabel?: string | null;
  assignedSeller?: Record<string, unknown> | null;
  isSeller?: boolean;
  submitting?: boolean;
  onPrimary: () => void;
  onSaveDraft: () => void;
  savedAt?: number | null;
};

function ReserveRail({
  step,
  price,
  cashPrice,
  financedPrice,
  directPriceWarning = false,
  reserve,
  prima,
  term,
  monthly,
  financingType,
  maxPaymentDate,
  currency,
  lot,
  projectName,
  lotMeta,
  lotStatusTone,
  lotStatusLabel,
  assignedSeller,
  isSeller,
  submitting,
  onPrimary,
  onSaveDraft,
  savedAt,
}: ReserveRailProps) {
  const { t } = useLocale();
  const isDirect = financingType === "direct";
  const isBank = financingType === "bank";
  // Direct financing finances the marked-up price; bank and cash keep the
  // list price. The balance is always that price minus the prima.
  const displayPrice =
    isDirect && Number(financedPrice) > 0
      ? Number(financedPrice)
      : Number(price);
  const balance = Math.max(displayPrice - Number(prima), 0);
  const primaPercent = percentOf(prima, displayPrice);
  const primaryLabel =
    step === 0
      ? t("reservations.sellerWizard.continueFinancing")
      : step === 1
        ? t("reservations.sellerWizard.continueDocuments")
        : t("reservations.sellerWizard.createReservation");
  const lotTitle = lot?.name || t("reservations.lot");

  return (
    <aside className="flex min-w-0 flex-col gap-3.5 lg:sticky lg:top-[88px] lg:self-start">
      <Card
        title={t("reservations.sellerWizard.summary")}
        bodyClassName="flex flex-col gap-3 p-5"
      >
        {isDirect && cashPrice != null && (
          <div className="flex items-center justify-between gap-3 text-body">
            <span className="text-ink-2">
              {t("reservations.sellerWizard.cashPrice")}
            </span>
            <span className="font-semibold tabular-nums text-ink">
              {formatCurrency(cashPrice, currency)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 text-body">
          <span className="text-ink-2">
            {t(
              isDirect
                ? "reservations.sellerWizard.financedPrice"
                : "reservations.sellerWizard.price"
            )}
          </span>
          <span className="font-semibold tabular-nums text-ink">
            {formatCurrency(displayPrice, currency)}
          </span>
        </div>

        {isDirect && directPriceWarning && (
          <p className="text-micro font-semibold text-warning">
            {t("reservations.sellerWizard.directPriceWarning")}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 text-body">
          <span className="text-ink-2">
            {t("reservations.sellerWizard.reserveCreditable")}
          </span>
          <span className="font-semibold tabular-nums text-ink">
            {formatCurrency(reserve, currency)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 text-body">
          <span className="text-ink-2">
            {t("reservations.sellerWizard.primaLabel", {
              percent: primaPercent,
            })}
          </span>
          <span className="font-bold tabular-nums text-ink">
            {formatCurrency(prima, currency)}
          </span>
        </div>

        <div className="h-px w-full bg-line" />

        <div>
          <p className="text-label font-semibold text-ink-3">
            {t("reservations.sellerWizard.balanceToFinance")}
          </p>
          <p className="mt-0.5 text-[22px] font-bold leading-7 tabular-nums tracking-tight text-ink">
            {formatCurrency(balance, currency)}
          </p>
          {isDirect ? (
            term > 0 && monthly ? (
              <p className="text-label text-ink-2">
                {t("reservations.sellerWizard.installmentsOf", {
                  count: term,
                  amount: formatCurrency(monthly, currency),
                })}
              </p>
            ) : null
          ) : isBank ? (
            <p className="text-label text-ink-2">
              {t("reservations.sellerWizard.balanceCoordinatedWithBank")}
            </p>
          ) : (
            <p className="text-label text-ink-2">
              {t("reservations.sellerWizard.balanceDueBy")}{" "}
              <span className="font-semibold text-ink">
                {maxPaymentDate ? formatDate(maxPaymentDate) : "—"}
              </span>
            </p>
          )}
          <p className="mt-1 text-micro font-medium text-ink-3">
            {t("reservations.sellerWizard.rateNote")}
          </p>
        </div>

        <div className="mt-1 flex flex-col gap-2">
          <Button
            type="button"
            onClick={onPrimary}
            loading={step === 2 && submitting}
            disabled={submitting}
            className="w-full"
          >
            {primaryLabel}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onSaveDraft}
            disabled={submitting}
            className="w-full"
          >
            {t("reservations.sellerWizard.saveDraft")}
          </Button>
          {savedAt && (
            <p className="flex items-center justify-center gap-1.5 text-micro font-semibold text-brand-strong">
              <CheckIcon className="h-3.5 w-3.5" />
              {t("reservations.sellerWizard.saved")}
            </p>
          )}
        </div>
      </Card>

      <Card bodyClassName="flex flex-col gap-1.5 p-[18px]">
        <p className="text-[11px] font-bold uppercase tracking-[0.6px] text-ink-3">
          {t("reservations.sellerWizard.selectedLot")}
        </p>
        <p className="truncate text-body font-bold text-ink">
          {lotTitle}
          {projectName ? ` · ${projectName}` : ""}
        </p>
        {lotMeta && (
          <p className="truncate text-label font-medium text-ink-3">{lotMeta}</p>
        )}
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-label font-bold tabular-nums text-ink">
            {formatCurrency(price, currency)}
          </span>
          {lotStatusLabel && (
            <Chip tone={lotStatusTone}>{lotStatusLabel}</Chip>
          )}
        </div>
      </Card>

      <Card bodyClassName="p-[18px]">
        <ReserveSellerCard seller={assignedSeller} isSeller={isSeller} />
      </Card>
    </aside>
  );
}

export default ReserveRail;

import { memo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPen } from "@fortawesome/free-solid-svg-icons";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import { useLocale } from "@/contexts/LocaleContext";
import { formatCurrency, formatDate } from "@/shared/utils/formatters";
import type { Contract } from "../types";

const toNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

interface ConditionsCardProps {
  contract?: Contract | null;
  canEdit?: boolean;
  onAdjust?: () => void;
}

function ConditionsCard({ contract, canEdit = false, onAdjust }: ConditionsCardProps) {
  const { t } = useLocale();
  if (!contract) return null;

  const financingType = String(contract.financing_type || "").toLowerCase();
  const isDirect = financingType === "direct";
  const bankName =
    (typeof contract.bank_name === "string" && contract.bank_name) ||
    (typeof contract.bank === "string" && contract.bank) ||
    (contract.bank && typeof contract.bank === "object"
      ? String((contract.bank as { name?: unknown }).name ?? "")
      : "");

  const price = toNumber(
    contract.total_amount ?? contract.amount ?? contract.lot_price
  );
  const prima = toNumber(contract.down_payment);
  const primaPercent =
    price > 0 && prima > 0 ? Math.round((prima / price) * 100) : null;
  const reserve = contract.reserve_amount;

  return (
    <Card
      title={t("contracts.termsCard")}
      action={
        canEdit ? (
          <Button
            variant="ghost"
            iconOnly
            size="sm"
            aria-label={t("contracts.conditions.edit")}
            title={t("contracts.conditions.edit")}
            onClick={() => onAdjust?.()}
          >
            <FontAwesomeIcon icon={faPen} />
          </Button>
        ) : null
      }
      bodyClassName="px-5 pb-5 pt-3"
    >
      <dl className="space-y-1.5 text-label">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">{t("contracts.conditions.price")}</dt>
          <dd className="font-bold tabular-nums text-ink">
            {formatCurrency(price || contract.lot_price)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">{t("contracts.financingType")}</dt>
          <dd className="font-bold capitalize text-ink">
            {financingType
              ? t(`contracts.financingTypes.${financingType}`) ===
                `contracts.financingTypes.${financingType}`
                ? financingType
                : t(`contracts.financingTypes.${financingType}`)
              : "—"}
          </dd>
        </div>
        {!isDirect && bankName && (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-3">{t("contracts.conditions.bank")}</dt>
            <dd className="font-bold text-ink">{bankName}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">{t("contracts.conditions.term")}</dt>
          <dd className="font-bold text-ink">
            {contract.payment_term
              ? t("contracts.adjustConditions.termValue", {
                  months: contract.payment_term,
                })
              : "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">{t("contracts.reserve")}</dt>
          <dd className="font-bold tabular-nums text-ink">
            {formatCurrency(reserve)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">{t("contracts.downPayment")}</dt>
          <dd className="text-right font-bold tabular-nums text-ink">
            {formatCurrency(prima)}
            {primaPercent !== null && (
              <span className="ml-1 font-medium text-ink-3">
                · {primaPercent}%
              </span>
            )}
          </dd>
        </div>
        {contract.max_payment_date && !isDirect && (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-3">{t("contracts.maxPaymentDate")}</dt>
            <dd className="font-bold text-ink">
              {formatDate(contract.max_payment_date)}
            </dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

export default memo(ConditionsCard);

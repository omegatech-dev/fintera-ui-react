import { memo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLocationDot, faPenRuler } from "@fortawesome/free-solid-svg-icons";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Chip from "@/shared/ui/Chip";
import { useLocale } from "@/contexts/LocaleContext";
import { formatCurrency } from "@/shared/utils/formatters";
import type { Contract } from "../types";

const stripManzana = (address: unknown): string =>
  String(address || "")
    .replace(/,?\s*manzana\s+[^,]+/gi, "")
    .replace(/\s*,\s*,/g, ",")
    .replace(/^,\s*|,\s*$/g, "")
    .trim();

type ChipTone = "success" | "danger" | "warning" | "info" | "violet" | "neutral";

interface LotOverviewCardProps {
  contract?: Contract | null;
  lotStatusLabel?: string | null;
  lotStatusTone?: ChipTone;
  lotArea?: number | string | null;
  lotUnit?: string | null;
  lotDimensions?: string | null;
  lotPrice?: number | string | null;
  actionLoading?: boolean;
  onViewLot?: () => void;
  onViewPlan?: () => void;
}

function LotOverviewCard({
  contract,
  lotStatusLabel,
  lotStatusTone = "neutral",
  lotArea,
  lotUnit,
  lotDimensions,
  lotPrice,
  actionLoading = false,
  onViewLot,
  onViewPlan
}: LotOverviewCardProps) {
  const { t } = useLocale();
  if (!contract) return null;

  const area = Number(lotArea);
  const price = Number(lotPrice);
  const pricePerUnit =
    Number.isFinite(area) && area > 0 && Number.isFinite(price) && price > 0
      ? price / area
      : null;
  const location = stripManzana(contract.lot_address);
  const hasLot = Boolean(contract.project_id && contract.lot_id);

  const facts = [
    {
      label: t("projects.area"),
      value: lotArea ? `${lotArea} ${lotUnit}` : "—",
    },
    { label: t("projects.dimensions"), value: lotDimensions || "—" },
    {
      label: t("contracts.conditions.price"),
      value: formatCurrency(lotPrice),
    },
    {
      label: t("contracts.pricePerM2"),
      value: pricePerUnit !== null ? formatCurrency(pricePerUnit) : "—",
    },
    { label: t("contracts.holder"), value: contract.applicant_name || "—" },
    {
      label: t("contracts.contract"),
      value: contract.id ? `#${contract.id}` : "—",
    },
  ];

  return (
    <Card
      title={t("contracts.lotCard")}
      action={
        lotStatusLabel ? (
          <Chip tone={lotStatusTone}>{lotStatusLabel}</Chip>
        ) : null
      }
      bodyClassName="px-5 pb-5 pt-3"
    >
      {hasLot ? (
        <>
          <div className="min-w-0">
            <p className="truncate text-body-lg font-bold text-ink">
              {contract.lot_name || "—"}
            </p>
            <p className="truncate text-micro text-ink-3">
              {contract.project_name || "—"}
            </p>
            {location && (
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-micro text-ink-3">
                <FontAwesomeIcon icon={faLocationDot} className="text-ink-3" />
                {location}
              </p>
            )}
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-line pt-3 text-label">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-micro text-ink-3">{fact.label}</dt>
                <dd className="truncate font-semibold text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={onViewLot}
              loading={actionLoading}
            >
              <FontAwesomeIcon icon={faLocationDot} />
              {t("contracts.viewLotShort")}
            </Button>
            <Button variant="secondary" size="sm" onClick={onViewPlan}>
              <FontAwesomeIcon icon={faPenRuler} />
              {t("contracts.viewPlan")}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-body text-ink-3">{t("contracts.lotUnavailable")}</p>
      )}
    </Card>
  );
}

export default memo(LotOverviewCard);

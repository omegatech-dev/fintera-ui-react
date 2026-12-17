
import { useLocale } from "@/contexts/LocaleContext";
import Chip from "@/shared/ui/Chip";

type SellerLike = Record<string, unknown>;

/** Narrow a record field to a non-empty string. */
const asText = (value: unknown): string =>
  typeof value === "string" ? value : "";

const sellerInitials = (seller: SellerLike | null | undefined): string => {
  const name = seller
    ? asText(seller.full_name) || asText(seller.name) || asText(seller.email)
    : "";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0])
    .join("")
    .toUpperCase();
  return initials || "A";
};

type ReserveSellerCardProps = {
  seller?: SellerLike | null;
  isSeller?: boolean;
  showLabel?: boolean;
};

function ReserveSellerCard({ seller, isSeller = false, showLabel = true }: ReserveSellerCardProps) {
  const { t } = useLocale();
  const label = seller
    ? asText(seller.full_name) || asText(seller.name) || asText(seller.email)
    : "";
  const hint = isSeller
    ? t("reservations.sellerWizard.sellerSelfHint")
    : seller
      ? t("reservations.sellerWizard.sellerFollowUp")
      : t("sellerAssignments.automaticSellerHint");

  return (
    <div className="flex flex-col gap-2">
      {showLabel && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.6px] text-ink-3">
            {t("sellerAssignments.assignedSeller")}
          </p>
          {isSeller && <Chip tone="success">{t("reservations.sellerWizard.sellerMe")}</Chip>}
        </div>
      )}

      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-info-soft text-micro font-bold text-info"
        >
          {sellerInitials(seller)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-label font-bold text-ink">
            {label || t("sellerAssignments.automaticSeller")}
          </p>
          <p className="text-micro font-medium text-ink-3">{hint}</p>
        </div>
      </div>

      {isSeller && (
        <p className="text-micro font-medium text-ink-3">
          {t("reservations.sellerWizard.sellerAdminHint")}
        </p>
      )}
    </div>
  );
}

export default ReserveSellerCard;

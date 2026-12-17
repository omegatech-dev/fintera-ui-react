import { memo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEnvelope, faPen, faPhone, faUser } from "@fortawesome/free-solid-svg-icons";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import { useLocale } from "@/contexts/LocaleContext";
import type { Contract } from "../types";

interface ClientCardProps {
  contract?: Contract | null;
  canEdit?: boolean;
  onEdit?: () => void;
}

function ClientCard({ contract, canEdit = false, onEdit }: ClientCardProps) {
  const { t } = useLocale();
  if (!contract) return null;

  return (
    <Card
      title={t("contracts.clientCard")}
      action={
        canEdit ? (
          <Button
            variant="ghost"
            iconOnly
            size="sm"
            aria-label={t("contracts.editClient")}
            title={t("contracts.editClient")}
            onClick={() => onEdit?.()}
          >
            <FontAwesomeIcon icon={faPen} />
          </Button>
        ) : null
      }
      bodyClassName="px-5 pb-5 pt-3"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-info-soft text-title font-bold uppercase text-info">
          {contract.applicant_name?.charAt(0) || "?"}
        </div>
        <div className="min-w-0">
          <p className="truncate text-body-lg font-bold text-ink">
            {contract.applicant_name || "—"}
          </p>
          <p className="truncate text-micro text-ink-3">
            {contract.applicant_identity || "—"}
          </p>
        </div>
      </div>

      <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-label">
        <div className="flex items-center justify-between gap-3">
          <dt className="inline-flex items-center gap-1.5 text-ink-3">
            <FontAwesomeIcon icon={faPhone} className="text-ink-3" />
            {t("contractDetailsModal.phone")}
          </dt>
          <dd className="truncate font-semibold text-ink">
            {contract.applicant_phone || "—"}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="inline-flex items-center gap-1.5 text-ink-3">
            <FontAwesomeIcon icon={faUser} className="text-ink-3" />
            {t("contractDetailsModal.identity")}
          </dt>
          <dd className="truncate font-semibold text-ink">
            {contract.applicant_identity || "—"}
          </dd>
        </div>
        {contract.applicant_email && (
          <div className="flex items-center justify-between gap-3">
            <dt className="inline-flex items-center gap-1.5 text-ink-3">
              <FontAwesomeIcon icon={faEnvelope} className="text-ink-3" />
              {t("contracts.email")}
            </dt>
            <dd className="truncate font-semibold text-ink">
              {contract.applicant_email}
            </dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

export default memo(ClientCard);

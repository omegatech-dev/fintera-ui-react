
import type { ReactNode } from "react";

import { useLocale } from "@/contexts/LocaleContext";
import { InfoIcon, LockIcon } from "./ReserveIcons";

type ReserveStepFooterProps = {
  note?: ReactNode;
  holdHours?: string | number;
};

function ReserveStepFooter({ note, holdHours }: ReserveStepFooterProps) {
  const { t } = useLocale();

  return (
    <div className="mt-1 flex flex-col gap-2 border-t border-line pt-4">
      <p className="flex items-start gap-2 text-label text-ink-3">
        <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{note}</span>
      </p>
      <p className="flex items-start gap-2 text-label font-semibold text-brand-strong">
        <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          {t("reservations.sellerWizard.policyHold", { hours: holdHours })}
        </span>
      </p>
    </div>
  );
}

export default ReserveStepFooter;

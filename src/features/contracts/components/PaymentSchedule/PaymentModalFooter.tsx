
import type { LedgerEntry, LocalizedText } from "../../types";
import Button from "@/shared/ui/Button";

interface PaymentModalFooterProps {
  activeTab: string;
  isReadOnly?: boolean;
  ledgerEntries?: LedgerEntry[] | null;
  onClose: () => void;
  t: LocalizedText;
}

const PaymentModalFooter = ({ activeTab, isReadOnly, ledgerEntries, onClose, t }: PaymentModalFooterProps) => {
  const ledgerCount = Array.isArray(ledgerEntries) ? ledgerEntries.length : 0;

  let helper = isReadOnly
    ? t("contracts.contractClosedReadOnly")
    : t("contracts.paymentSummary");
  if (activeTab === "ledger") {
    helper = `${ledgerCount} ${t("contracts.entriesRegistered")} · ${t("contracts.ledgerReadOnly")}`;
  } else if (activeTab === "notes") {
    helper = t("contracts.contractNotesInfo");
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3">
      <p className="text-label text-ink-3">{helper}</p>
      <Button variant="secondary" onClick={onClose}>
        {t("common.close")}
      </Button>
    </div>
  );
};

export default PaymentModalFooter;

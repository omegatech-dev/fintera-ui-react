
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import { useLocale } from "../../../../contexts/LocaleContext";

interface UndoConfirmationModalProps {
  paymentId?: number | string | null;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const UndoConfirmationModal = ({ paymentId, onConfirm, onCancel, isLoading }: UndoConfirmationModalProps) => {
  const { t } = useLocale();

  if (paymentId == null) return null;

  return (
    <Dialog
      open={paymentId != null}
      onClose={onCancel}
      size="sm"
      title={t("paymentSchedule.undoConfirmTitle")}
      description={t("paymentSchedule.undoConfirmMessage")}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={isLoading}>
            {t("paymentSchedule.undoPayment")}
          </Button>
        </>
      }
    />
  );
};

export default UndoConfirmationModal;

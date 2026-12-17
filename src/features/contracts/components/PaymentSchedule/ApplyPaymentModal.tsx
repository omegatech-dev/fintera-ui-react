import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCoins,
  faHandHoldingUsd,
  faInfoCircle,
} from "@fortawesome/free-solid-svg-icons";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import { contractsApi } from "../../api";
import { useToast } from "../../../../contexts/ToastContext";
import { useLocale } from "../../../../contexts/LocaleContext";
import type { ApiFailure, Contract, PaymentScheduleRow } from "../../types";

export type SelectedPayment = Omit<PaymentScheduleRow, "number"> & {
  isCapitalPayment?: boolean;
  number?: number | string;
};

interface ApplyPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPayment?: SelectedPayment | null;
  contract?: Pick<Contract, "id" | "project_id" | "lot_id"> | null;
  onPaymentSuccess?: (data: unknown, isCapitalPayment: boolean) => void;
  schedule?: PaymentScheduleRow[] | null;
  setSchedule: (schedule: PaymentScheduleRow[]) => void;
}

const ApplyPaymentModal = ({
  isOpen,
  onClose,
  selectedPayment,
  contract,
  onPaymentSuccess,
  schedule,
  setSchedule
}: ApplyPaymentModalProps) => {
  const { showToast } = useToast();
  const { t } = useLocale();

  const [editableAmount, setEditableAmount] = useState("");
  const [editableInterest, setEditableInterest] = useState("");
  const [editableTotal, setEditableTotal] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const handleApplyPayment = async () => {
    setActionLoading(true);
    try {
      const paymentAmount = Number(editableAmount);

      if (selectedPayment?.isCapitalPayment) {
        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
          showToast(t("contracts.capitalPaymentAmountRequired"), "error");
          setActionLoading(false);
          return;
        }

        const projectId = contract?.project_id;
        const lotId = contract?.lot_id;
        const contractId = contract?.id;
        if (projectId == null || lotId == null || contractId == null) {
          setActionLoading(false);
          return;
        }

        const data = await contractsApi.capitalRepayment(
          projectId,
          lotId,
          contractId,
          paymentAmount
        );

        onPaymentSuccess?.(data, true);

        let successMessage = `${t("contracts.capitalPayment")} ${t("contracts.appliedSuccessfully")}`;
        const readjusted = Number(data.reajusted_payments_count ?? 0);
        if (readjusted > 0) {
          successMessage += ` - ${readjusted} ${t("contracts.paymentsReadjusted")}`;
        }
        showToast(successMessage, "success");
      } else {
        const interestAmount = Number.parseFloat(editableInterest) || 0;
        const paidAmount = Number.parseFloat(editableTotal) || 0;

        if (paidAmount <= 0) {
          showToast(t("contracts.totalAmountRequired"), "error");
          setActionLoading(false);
          return;
        }

        if (!selectedPayment) return;
        const installmentPayment = selectedPayment;
        const paymentId = installmentPayment.id as string | number;
        const data = await contractsApi.approvePayment(paymentId, {
          amount: Number.parseFloat(editableAmount) || 0,
          interest_amount: interestAmount,
          paid_amount: paidAmount,
        });

        const safeSchedule = Array.isArray(schedule) ? schedule : [];
        const updatedSchedule = safeSchedule.map((payment) =>
          payment.id === installmentPayment.id
            ? {
                ...payment,
                status: data.payment?.status || "paid",
                paid_amount: data.payment?.paid_amount,
                interest_amount: data.payment?.interest_amount,
                payment_date: data.payment?.payment_date,
                approved_at: data.payment?.approved_at,
              }
            : payment
        );
        setSchedule(updatedSchedule);

        onPaymentSuccess?.(data, false);

        showToast(`${t("contracts.payment")} ${t("contracts.appliedSuccessfully")}`, "success");
      }

      setTimeout(() => {
        onClose();
        setEditableAmount("");
        setEditableInterest("");
        setEditableTotal("");
        setActionLoading(false);
      }, 500);
    } catch (error) {
      console.error("Error applying payment:", error);
      const paymentType = selectedPayment?.isCapitalPayment
        ? t("contracts.capitalPayment").toLowerCase()
        : t("contracts.payment").toLowerCase();
      showToast(
        `${t("contracts.errorApplying")} ${paymentType}: ${(error as ApiFailure)?.message ?? ""}`,
        "error"
      );
      setActionLoading(false);
    }
  };

  if (!isOpen || !selectedPayment) return null;

  const isCapital = selectedPayment?.isCapitalPayment;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      size="md"
      title={isCapital ? t("contracts.capitalPayment") : t("contracts.applyPayment")}
      description={
        isCapital
          ? t("contracts.capitalPaymentDescription")
          : `${t("contracts.paymentFor")} #${selectedPayment.id}`
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleApplyPayment} loading={actionLoading}>
            {actionLoading
              ? isCapital
                ? t("contracts.applyingCapitalPayment")
                : t("contracts.applyingPayment")
              : isCapital
                ? t("contracts.applyCapitalPayment")
                : t("contracts.applyPayment")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="apply-payment-amount"
            className="text-label font-semibold text-ink-2"
          >
            {isCapital ? t("contracts.capitalPaymentAmount") : t("contracts.paymentAmount")}
          </label>
          <div className="relative">
            <FontAwesomeIcon
              icon={isCapital ? faHandHoldingUsd : faCoins}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
            />
            <input
              id="apply-payment-amount"
              type="number"
              step="0.01"
              min="0"
              value={editableAmount}
              onChange={(event) => {
                const newAmount = event.target.value;
                const num = Number.parseFloat(newAmount);
                if (newAmount !== "" && !Number.isNaN(num) && num < 0) return;
                setEditableAmount(newAmount);
                if (!isCapital) {
                  const amount = Number.parseFloat(newAmount) || 0;
                  const interest = Number.parseFloat(editableInterest) || 0;
                  setEditableTotal((amount + interest).toString());
                }
              }}
              placeholder={isCapital ? t("contracts.enterCapitalPaymentAmount") : ""}
              className="h-11 w-full rounded-control border border-line-strong bg-surface pl-9 pr-3 text-[16px] font-semibold text-ink outline-none sm:text-body-lg"
            />
          </div>
        </div>

        {!isCapital && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="apply-payment-interest"
                className="text-label font-semibold text-ink-2"
              >
                {t("contracts.interestMoratory")}
              </label>
              <input
                id="apply-payment-interest"
                type="number"
                step="0.01"
                min="0"
                value={editableInterest}
                onChange={(event) => {
                  const newInterest = event.target.value;
                  const num = Number.parseFloat(newInterest);
                  if (newInterest !== "" && !Number.isNaN(num) && num < 0) return;
                  setEditableInterest(newInterest);
                  const amount = Number.parseFloat(editableAmount) || 0;
                  const interest = Number.parseFloat(newInterest) || 0;
                  setEditableTotal((amount + interest).toString());
                }}
                className="h-11 w-full rounded-control border border-warning/40 bg-warning-soft px-3 text-[16px] font-semibold text-ink outline-none sm:text-body-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="apply-payment-total"
                className="text-label font-semibold text-ink-2"
              >
                {t("contracts.totalPaymentAmount")}
              </label>
              <input
                id="apply-payment-total"
                type="number"
                step="0.01"
                value={editableTotal}
                readOnly
                className="h-11 w-full rounded-control border border-info/30 bg-info-soft px-3 text-[16px] font-bold text-info outline-none sm:text-body-lg"
              />
            </div>
          </div>
        )}

        <div
          className={`flex gap-2 rounded-control border p-3 ${
            isCapital
              ? "border-info/25 bg-info-soft text-info"
              : "border-warning/25 bg-warning-soft text-warning"
          }`}
        >
          <FontAwesomeIcon icon={faInfoCircle} className="mt-0.5" />
          <p className="text-label font-medium leading-relaxed">
            {isCapital
              ? t("contracts.capitalPaymentInfo")
              : t("contracts.amountInterestWarning")}
          </p>
        </div>
      </div>
    </Dialog>
  );
};

export default ApplyPaymentModal;

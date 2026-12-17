import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Banner from "@/shared/ui/Banner";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import FileUpload from "@/shared/ui/FileUpload";
import Input from "@/shared/ui/Input";
import ReceiptBankField from "@/shared/forms/ReceiptBankField";
import type {
  ReceiptBankChange,
  ReceiptBankOption,
} from "@/shared/forms/ReceiptBankField";
import { isReceiptBankValid } from "@/shared/forms/receiptBank";
import { useFinancingBanks } from "@/features/banks/hooks/useFinancingBanks";
import { useLocale } from "@/contexts/LocaleContext";
import type { Payment as FormatPayment } from "../utils/format";
import { money, paymentLateFee, paymentTypeLabel } from "../utils/format";
import type {
  CollectionSubmitPayload,
  CollectTarget,
} from "../pages/workspaceTypes";

interface FieldLabelProps {
  children: ReactNode;
  htmlFor?: string;
}

function FieldLabel({ children, htmlFor }: FieldLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className="text-micro font-semibold uppercase tracking-wide text-ink-3"
    >
      {children}
    </label>
  );
}

const todayInputValue = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

interface RegisterCollectionPanelProps {
  open: boolean;
  target: CollectTarget | null;
  uploading: boolean;
  onClose: () => void;
  onSubmit?: (payload: CollectionSubmitPayload) => void;
  onWhatsApp?: (target: CollectTarget | null) => void;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};

function RegisterCollectionPanel({
  open,
  target,
  uploading,
  onClose,
  onSubmit,
  onWhatsApp,
}: RegisterCollectionPanelProps) {
  const { t } = useLocale();
  const contract = target?.contract;
  const row = target?.row;
  const payment = target?.payment;
  const { banks } = useFinancingBanks({ activeOnly: true });

  const [receipt, setReceipt] = useState<File | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayInputValue);
  const [reference, setReference] = useState("");
  const [receiptBankId, setReceiptBankId] = useState("");
  const [receiptBankName, setReceiptBankName] = useState("");
  const [note, setNote] = useState("");

  const expected = Number(asRecord(payment).amount || 0);
  const formatPayment = payment as FormatPayment | null | undefined;
  const lateFee = paymentLateFee(formatPayment);
  const total = expected + lateFee;

  useEffect(() => {
    if (!open) return;
    setReceipt(null);
    setAmount(total > 0 ? String(total) : "");
    setPaymentDate(todayInputValue());
    setReference("");
    setReceiptBankId("");
    setReceiptBankName("");
    setNote("");
    // Reset only when the panel opens or the payment changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, payment?.id]);

  const received = Number(amount || 0);
  const balanceAfter = Math.abs(Number(asRecord(contract).balance || 0)) - received;

  const clientName =
    String(asRecord(contract).applicant_name || "") ||
    row?.applicant_name ||
    t("seller.unnamedClient");
  const installmentIndex =
    (asRecord(payment).installment_number as number | undefined) ??
    (asRecord(payment).number as number | undefined) ??
    null;
  const installmentCount =
    (asRecord(contract).installments_count as number | undefined) ??
    (asRecord(contract).total_installments as number | undefined) ??
    (Array.isArray(asRecord(contract).payment_schedule)
      ? (asRecord(contract).payment_schedule as unknown[]).length
      : undefined) ??
    null;

  const contextLine = useMemo(() => {
    const concept = payment ? paymentTypeLabel(formatPayment, t) : "";
    if (installmentIndex && installmentCount) {
      return `${t("seller.installmentOf", {
        index: installmentIndex,
        total: installmentCount,
      })} · ${concept}`;
    }
    return concept;
  }, [formatPayment, installmentCount, installmentIndex, payment, t]);

  const bankIsValid = isReceiptBankValid(receiptBankId, receiptBankName);
  const canSubmit = Boolean(
    payment?.id &&
      receipt &&
      Number.isFinite(received) &&
      received > 0 &&
      bankIsValid
  );

  return (
      <Dialog
        open={open}
        onClose={() => {
          if (!uploading) onClose?.();
        }}
        side="right"
        title={t("seller.registerCollection")}
        description={
          contract && asRecord(contract).id != null
            ? `#${String(asRecord(contract).id)} · ${clientName}`
            : clientName
        }
      footer={
        <div className="flex w-full flex-col gap-2">
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={uploading} onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              loading={uploading}
              disabled={!canSubmit}
              onClick={() =>
                onSubmit?.({
                  receipt: receipt as File,
                  amount: received,
                  method: "transfer",
                  paymentDate,
                  reference: reference.trim(),
                  receiptBankId,
                  receiptBankName,
                  note: note.trim(),
                })
              }
            >
              {t("seller.registerCollection")}
            </Button>
          </div>
          {payment && (
            <button
              type="button"
              onClick={() => onWhatsApp?.(target)}
              className="self-center text-label font-semibold text-brand hover:underline"
            >
              {t("seller.sendReminder")}
            </button>
          )}
        </div>
      }
    >
      {target && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface-2 p-3">
            <div>
              <p className="text-label font-semibold text-ink">
                {clientName}
              </p>
              <p className="mt-0.5 text-micro text-ink-3">
                {[contextLine, row?.project_name, row?.lot_name]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {asRecord(row).status === "overdue" ||
            asRecord(payment).status === "overdue" ? (
              <span className="rounded-md bg-danger-soft px-1.5 py-0.5 text-micro font-bold text-danger">
                {t("seller.overduePayment")}
              </span>
            ) : null}
          </div>

          <section className="rounded-control border border-line bg-surface-2 p-3">
            <h3 className="text-micro font-bold uppercase tracking-wide text-ink-3">
              {t("seller.expectedAmounts")}
            </h3>
            <dl className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-label text-ink-2">
                  {t("seller.installmentAmount")}
                </dt>
                <dd className="text-label font-semibold tabular-nums text-ink">
                  {money(expected)}
                </dd>
              </div>
              {lateFee > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-label text-ink-2">
                    {t("seller.lateInterest", {
                      days: String(asRecord(payment).overdue_days ?? ""),
                    })}
                  </dt>
                  <dd className="text-label font-semibold tabular-nums text-warning">
                    + {money(lateFee)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-line pt-1.5">
                <dt className="text-label font-semibold text-ink">
                  {t("seller.expectedTotal")}
                </dt>
                <dd className="text-label font-bold tabular-nums text-ink">
                  {money(total)}
                </dd>
              </div>
            </dl>
          </section>

          {!payment && (
            <Banner tone="warning">{t("seller.noPendingInstallment")}</Banner>
          )}

          {payment && (
            <>
              <div>
                <FieldLabel htmlFor="collection-amount">
                  {t("seller.receivedAmount")}
                </FieldLabel>
                <Input
                  id="collection-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className="mt-1"
                />
                <p className="mt-1 text-micro text-ink-3">
                  {t("seller.receivedAmountHint")}
                </p>
              </div>

              <div>
                <FieldLabel>{t("seller.method")}</FieldLabel>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-control border border-line bg-surface-2 px-3 py-2">
                  <span className="text-label font-semibold text-ink">
                    {t("seller.methodTransfer")}
                  </span>
                  <span className="text-micro text-ink-3">
                    {t("seller.methodOnlyTransfers")}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="collection-date">
                    {t("seller.paymentDate")}
                  </FieldLabel>
                  <Input
                    id="collection-date"
                    type="date"
                    value={paymentDate}
                    onChange={(event) => setPaymentDate(event.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="collection-reference">
                    {t("seller.reference")}
                  </FieldLabel>
                  <Input
                    id="collection-reference"
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                    placeholder={t("seller.referencePlaceholder")}
                    className="mt-1"
                  />
                </div>
              </div>

              <FileUpload
                label={t("seller.receipt")}
                accept="image/*,application/pdf"
                multiple={false}
                files={receipt ? [receipt] : []}
                onChange={(files) => setReceipt(files[0] || null)}
                hint={t("seller.receiptRequired")}
              />

              <div>
                <ReceiptBankField
                  banks={(banks as ReceiptBankOption[]) ?? []}
                  bankId={receiptBankId}
                  bankName={receiptBankName}
                  onChange={({ bankId, bankName }: ReceiptBankChange) => {
                    setReceiptBankId(bankId);
                    setReceiptBankName(bankName);
                  }}
                  error=""
                  label={t("receiptBank.label")}
                  required
                  idPrefix="collection-receipt-bank"
                />
                {!bankIsValid && (
                  <p className="mt-1 text-micro font-medium text-warning">
                    {t("seller.receiptBankRequired")}
                  </p>
                )}
              </div>

              <div>
                <FieldLabel htmlFor="collection-note">
                  {t("seller.note")}
                </FieldLabel>
                <textarea
                  id="collection-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={t("seller.notePlaceholder")}
                  rows={2}
                  className="mt-1 w-full rounded-control border border-line bg-surface px-3 py-2 text-body text-ink placeholder:text-ink-3 focus:border-brand focus:outline-none"
                />
              </div>

              <Banner tone="info">{t("seller.collectionNotice")}</Banner>

              <section className="rounded-control border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-micro text-ink-3">
                    {t("seller.appliesTo")}
                  </span>
                  <span className="text-label font-semibold text-ink">
                    {paymentTypeLabel(formatPayment, t)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-micro text-ink-3">
                    {t("seller.balanceAfter")}
                  </span>
                  <span className="text-label font-bold tabular-nums text-ink">
                    {money(balanceAfter)}
                  </span>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}

export default RegisterCollectionPanel;

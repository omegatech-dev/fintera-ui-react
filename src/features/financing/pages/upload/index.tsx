import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { paymentsApi } from "../../../payments/api";
import { useLocale } from "../../../../contexts/LocaleContext";
import ReceiptBankField from "@/shared/forms/ReceiptBankField";
import {
  isReceiptBankValid,
  OTHER_BANK_VALUE,
} from "@/shared/forms/receiptBank";
import { useFinancingBanks } from "@/features/banks/hooks/useFinancingBanks";
import type { PaymentId } from "@/features/payments/types";
import type { ChangeEvent, FormEvent } from "react";

function Upload() {
  const { paymentId } = useParams();
  const navigate = useNavigate();
  const { t } = useLocale();

  const { banks } = useFinancingBanks({ activeOnly: true });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptBankId, setReceiptBankId] = useState("");
  const [receiptBankName, setReceiptBankName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bankIsValid = isReceiptBankValid(receiptBankId, receiptBankName);

  // Cancel the post-success redirect if the view unmounts first.
  useEffect(
    () => () => {
      if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current);
    },
    []
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setReceiptFile(e.target.files?.[0] ?? null);
    setError('');
  };

  const handleUpload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!receiptFile) {
      setError(t('payments.selectFileToUpload'));
      return;
    }
    if (!bankIsValid) {
      setError(t('receiptBank.required'));
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('receipt', receiptFile);
      if (receiptBankId && receiptBankId !== OTHER_BANK_VALUE) {
        formData.append('bank_id', receiptBankId);
      } else if (receiptBankName.trim()) {
        formData.append('bank_name', receiptBankName.trim());
      }

      const data = await paymentsApi.uploadReceipt(paymentId as PaymentId, formData);

      if (data) {
        setSuccess(data.message || t('payments.paymentSuccessful'));
        navigateTimerRef.current = setTimeout(() => navigate(-1), 2000);
      } else {
        setError(t('payments.uploadError'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('payments.networkError'));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg">
      <div className="rounded-card border border-line bg-surface p-6">
        <h1 className="text-page font-bold text-ink">{t('payments.uploadReceipt')}</h1>
        <p className="mt-1 text-body text-ink-3">
          {t('payments.uploadReceiptDescription')}
        </p>

        {error && (
          <p role="alert" className="mt-4 rounded-control border border-danger/30 bg-danger-soft px-3 py-2 text-body text-danger">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mt-4 rounded-control border border-brand/30 bg-brand-soft px-3 py-2 text-body text-brand-strong">
            {success}
          </p>
        )}

        <form onSubmit={handleUpload} className="mt-5">
          <div className="mb-4">
            <label htmlFor="receipt" className="mb-2 block text-label font-semibold text-ink-2">
              {t('payments.receiptFileLabel')}
            </label>
            <input
              type="file"
              id="receipt"
              accept=".pdf,.jpg,.png"
              onChange={handleFileChange}
              className="block w-full rounded-control border border-line-strong bg-surface-2 px-3 py-2 text-body text-ink-2 file:mr-3 file:rounded-chip file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-label file:font-semibold file:text-brand-strong"
            />
          </div>

          <div className="mb-4">
            <ReceiptBankField
              banks={banks}
              bankId={receiptBankId}
              bankName={receiptBankName}
              onChange={({ bankId, bankName }: { bankId: string; bankName: string }) => {
                setReceiptBankId(bankId);
                setReceiptBankName(bankName);
                setError("");
              }}
              label={t('receiptBank.label')}
              required
              error={!bankIsValid ? t('receiptBank.required') : ""}
              idPrefix="financing-receipt-bank"
            />
          </div>

          <button
            type="submit"
            disabled={isUploading || !bankIsValid}
            className="w-full rounded-control bg-brand px-4 py-3 text-label font-semibold text-white transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? t('payments.uploading') : t('payments.uploadReceipt')}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Upload;

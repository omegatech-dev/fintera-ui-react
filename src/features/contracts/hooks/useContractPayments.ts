import { useState, useCallback, useEffect } from 'react';
import { contractsApi } from '../api';
import { contractResponseSchema } from '../schemas';
import { useApiQuery } from '@/shared/query/useApiQuery';
import { useToast } from '@/contexts/ToastContext';
import { useLocale } from '@/contexts/LocaleContext';
import type { ApiFailure, Contract, LedgerEntry, PaymentScheduleRow } from '../types';

export interface PaymentResponsePayload {
    contract?: Partial<Contract> | null;
    payment?: { id?: number | string; contract?: Partial<Contract> | null; [key: string]: unknown } | null;
    reajusted_payments_count?: number;
    [key: string]: unknown;
}

export type PaymentSuccessHandler = (payload: unknown) => void;

export const useContractPayments = (contract: Contract | null | undefined, open: boolean) => {
    const [schedule, setSchedule] = useState<PaymentScheduleRow[]>([]);
    const [currentContract, setCurrentContract] = useState<Contract | null>(() => contract || null);
    const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
    const [undoLoadingPaymentId, setUndoLoadingPaymentId] = useState<number | string | null>(null);
    const [undoConfirmPaymentId, setUndoConfirmPaymentId] = useState<number | string | null>(null);

    const { showToast } = useToast();
    const { t } = useLocale();

    const detailsEndpoint =
        open && contract?.id
            ? `/api/v1/projects/${contract.project_id}/lots/${contract.lot_id}/contracts/${contract.id}`
            : null;
    const detailsQuery = useApiQuery(detailsEndpoint, {
        schema: contractResponseSchema,
    });
    const { mutate: mutateDetails } = detailsQuery;
    const detailsError = detailsQuery.error as ApiFailure | undefined;
    const loading = Boolean(
        open &&
            contract?.id &&
            (detailsQuery.isLoading || detailsQuery.isValidating)
    );
    const error = detailsError
        ? detailsError.message || t('paymentSchedule.loadError')
        : null;

    const detailsContract = detailsQuery.data?.contract ?? null;

    useEffect(() => {
        if (!open || !detailsContract) return;
        setCurrentContract(detailsContract);
        const paymentSchedule = detailsContract.payment_schedule || [];
        setSchedule(Array.isArray(paymentSchedule) ? paymentSchedule : []);
        const ledger = detailsContract.ledger_entries || [];
        setLedgerEntries(Array.isArray(ledger) ? ledger : []);
    }, [detailsContract, open]);

    useEffect(() => {
        if (!open) {
            setSchedule([]);
            setLedgerEntries([]);
            setCurrentContract(null);
        }
    }, [open]);

    useEffect(() => {
        if (!detailsError) return;
        console.error('Error fetching contract details:', detailsError);
        showToast(t('common.error'), 'error');
    }, [detailsError, showToast, t]);

    const loadContractData = useCallback(async () => {
        if (!contract?.id) {
            setSchedule([]);
            setLedgerEntries([]);
            return;
        }
        try {
            await mutateDetails();
        } catch {
            // The query error state drives the panel's error UI.
        }
    }, [contract?.id, mutateDetails]);

    const handlePaymentResponse = useCallback((
        paymentResponse: PaymentResponsePayload | null | undefined,
        isCapitalPayment: boolean,
        onPaymentSuccess?: PaymentSuccessHandler
    ) => {
        const updatedContract = paymentResponse?.contract ?? paymentResponse?.payment?.contract;

        if (updatedContract && (updatedContract.balance !== undefined || updatedContract.total_paid !== undefined)) {
            setCurrentContract((prev) => ({
                ...(prev || {}),
                ...(updatedContract.balance !== undefined && { balance: updatedContract.balance }),
                ...(updatedContract.total_paid !== undefined && { total_paid: updatedContract.total_paid }),
            }));
        }

        if (isCapitalPayment || Number(paymentResponse?.reajusted_payments_count ?? 0) > 0) {
            const responseContract = paymentResponse?.contract;
            if (responseContract) {
                setSchedule(Array.isArray(responseContract.payment_schedule) ? responseContract.payment_schedule : []);
                setLedgerEntries(Array.isArray(responseContract.ledger_entries) ? responseContract.ledger_entries : []);
            } else {
                void loadContractData();
            }
        } else {
            void loadContractData();
        }

        if (onPaymentSuccess) {
            const contractForList =
                updatedContract?.id != null
                    ? { ...updatedContract, id: updatedContract.id, balance: updatedContract.balance, total_paid: updatedContract.total_paid }
                    : paymentResponse?.payment?.contract;
            onPaymentSuccess(contractForList ?? paymentResponse);
        }
    }, [loadContractData]);

    const handleUndoPayment = useCallback(async (
        paymentId: number | string,
        onPaymentSuccess?: PaymentSuccessHandler
    ) => {
        if (!paymentId) return;
        setUndoLoadingPaymentId(paymentId);
        try {
            await contractsApi.undoPayment(paymentId);
            await loadContractData();
            if (onPaymentSuccess) onPaymentSuccess({ payment: { id: paymentId }, type: "undo" });
            showToast(t("paymentSchedule.undoSuccess") || "Payment undone.", "success");
        } catch (err) {
            console.error("Error undoing payment:", err);
            showToast((err as ApiFailure)?.message || t("paymentSchedule.undoError") || "Failed to undo payment.", "error");
        } finally {
            setUndoLoadingPaymentId(null);
        }
    }, [loadContractData, showToast, t]);

    return {
        schedule,
        setSchedule,
        loading,
        error,
        currentContract,
        setCurrentContract,
        ledgerEntries,
        undoLoadingPaymentId,
        undoConfirmPaymentId,
        setUndoConfirmPaymentId,
        handlePaymentResponse,
        handleUndoPayment,
        loadContractData
    };
};

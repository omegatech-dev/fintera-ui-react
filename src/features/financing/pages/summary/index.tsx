import { useContext, useCallback, useMemo } from "react";
import { useParams } from "react-router-dom";

import AuthContext from "../../../../contexts/AuthContext";
import {
  userPaymentsResponseSchema,
  userSummarySchema,
} from "../../../users/schemas";
import { useApiQuery } from "@/shared/query/useApiQuery";
import { useLocale } from "../../../../contexts/LocaleContext";

import HeroSection from "../../components/HeroSection";
import StatsOverview from "../../components/StatsOverview";
import NextPaymentCard from "../../components/NextPaymentCard";
import PaymentTimeline from "../../components/PaymentTimeline";
import type { FinancingPayment, FinancingSummary, PaymentsPayload } from "../../types";


function Summary() {
  const { user } = useContext(AuthContext);
  const { userId } = useParams();
  const { t } = useLocale();

  // If we’re missing user info, don’t attempt to fetch.
  const targetUserId = userId || user?.id;
  const enabled = Boolean(user?.id) && Boolean(targetUserId);
  const summaryQuery = useApiQuery(
    enabled ? `/api/v1/users/${targetUserId}/summary` : null,
    { schema: userSummarySchema }
  );
  const paymentsQuery = useApiQuery(
    enabled ? `/api/v1/users/${targetUserId}/payments` : null,
    { schema: userPaymentsResponseSchema }
  );

  const summaryData = summaryQuery.data as FinancingSummary | undefined;
  const payments = useMemo<FinancingPayment[]>(() => {
    const payload = paymentsQuery.data as
      | PaymentsPayload
      | FinancingPayment[]
      | undefined;
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    return payload.payments ?? [];
  }, [paymentsQuery.data]);

  const isLoading =
    enabled && (summaryQuery.isLoading || paymentsQuery.isLoading);
  const queryError = summaryQuery.error || paymentsQuery.error;
  const fetchError = queryError
    ? queryError.message || t("payments.fetchPaymentsError")
    : null;

  const fetchAllData = useCallback(() => {
    void summaryQuery.mutate();
    void paymentsQuery.mutate();
  }, [paymentsQuery, summaryQuery]);

  // derived stats
  const totalPaid = payments.reduce((acc, curr) => acc + (Number.parseFloat(String(curr.paid_amount ?? 0)) || 0), 0);
  const totalAmount = payments.reduce((acc, curr) => acc + (Number.parseFloat(String(curr.amount ?? 0)) || 0) + (Number.parseFloat(String(curr.interest_amount ?? 0)) || 0), 0);

  // Render Loading State while the parallel reads settle for the first time.
  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
          <p className="text-body text-ink-3">{t('payments.loadingBalance')}</p>
        </div>
      </div>
    );
  }

  // Render Error State
  if (fetchError) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">
        <div className="rounded-card border border-danger/30 bg-danger-soft p-6 text-center sm:p-8">
          <div className="mb-3 text-danger">
            <svg className="mx-auto h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="mb-1 text-title font-bold text-danger">{t('payments.connectionError')}</h3>
          <p className="text-body text-ink-2">{t('common.error')}: {fetchError}</p>
          <button
            onClick={fetchAllData}
            className="mt-4 rounded-control bg-danger px-4 py-2 text-label font-semibold text-white transition-opacity hover:opacity-90"
          >
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-20">
          <HeroSection
            balance={summaryData?.balance}
            currency={summaryData?.currency}
        userName={user?.name}
      />

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <StatsOverview
          totalPaid={totalPaid}
          totalAmount={totalAmount}
          currency={summaryData?.currency}
        />
        <NextPaymentCard
          payments={payments}
          currency={summaryData?.currency}
        />
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-section font-bold text-ink">
            {t('payments.paymentHistory')}
          </h2>
        </div>
        <PaymentTimeline payments={payments} onPaymentSuccess={fetchAllData} />
      </section>
    </div>
  );
}

export default Summary;

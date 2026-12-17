import useSWR, { type SWRResponse } from "swr";
import type { ApiError } from "@/lib/apiClient";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { paymentsApi } from "../api";
import type { PaymentStats } from "../types";

// Payment writes invalidate /api/v1/payments; this window bounds stats drift
// from scheduled status changes.
const STATS_CACHE_WINDOW_MS = 60_000;

export const usePaymentStats = (): SWRResponse<PaymentStats, ApiError> =>
  useSWR<PaymentStats>(
    apiQueryKey("/api/v1/payments/stats"),
    () => paymentsApi.getStats(),
    { dedupingInterval: STATS_CACHE_WINDOW_MS }
  );

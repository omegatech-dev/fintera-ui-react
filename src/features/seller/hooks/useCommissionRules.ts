import useSWR, { type SWRResponse } from "swr";
import type { ApiError } from "@/lib/apiClient";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { sellerApi } from "../api";
import type { CommissionRulesResponse } from "../schemas";

const RULES_CACHE_WINDOW_MS = 5 * 60_000;

// Rules/exception writes derive the /api/v1/commissions prefix, so any
// commission mutation invalidates this entry; the window covers backend edits.
export const useCommissionRules = (
  enabled = true
): SWRResponse<CommissionRulesResponse, ApiError> =>
  useSWR<CommissionRulesResponse>(
    enabled ? apiQueryKey("/api/v1/commissions/rules") : null,
    () => sellerApi.getCommissionRules(),
    { dedupingInterval: RULES_CACHE_WINDOW_MS }
  );

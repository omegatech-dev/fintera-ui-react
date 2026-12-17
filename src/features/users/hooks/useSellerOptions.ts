import useSWR, { type SWRResponse } from "swr";
import type { ApiError } from "@/lib/apiClient";
import { sellerApi } from "@/features/seller/api";
import { apiQueryKey } from "@/shared/query/queryKeys";

type SellerListResponse = Awaited<ReturnType<typeof sellerApi.listSellers>>;

const SELLERS_QUERY_KEY = apiQueryKey("/api/v1/sellers");

// Shared seller directory read for the create-user seller picker, the
// all-sellers portfolio filter and the reassignment sheet. The sellers API
// wrapper owns request validation; SWR owns the cache, dedupe and revalidation.
export const useSellerOptions = (
  enabled = true
): SWRResponse<SellerListResponse, ApiError> =>
  useSWR<SellerListResponse, ApiError>(
    enabled ? SELLERS_QUERY_KEY : null,
    () => sellerApi.listSellers()
  );

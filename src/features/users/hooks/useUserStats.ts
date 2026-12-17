import useSWR, { type SWRResponse } from "swr";
import type { ApiError } from "@/lib/apiClient";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { usersApi } from "../api";
import type { UserStats } from "../types";

const STATS_CACHE_WINDOW_MS = 60_000;

// Stats change only through user mutations, which invalidate the
// /api/v1/users prefix; the window just bounds other writers.
export const useUserStats = (
  enabled = true
): SWRResponse<UserStats, ApiError> => {
  const available = typeof usersApi.getStats === "function";
  return useSWR<UserStats>(
    enabled && available ? apiQueryKey("/api/v1/users/stats") : null,
    () => usersApi.getStats(),
    { dedupingInterval: STATS_CACHE_WINDOW_MS }
  );
};

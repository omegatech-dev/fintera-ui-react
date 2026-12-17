import { useCallback, useMemo } from "react";
import {
  banksListResponseSchema,
  normalizeBankList,
  type FinancingBank,
} from "../api";
import { useApiQuery } from "@/shared/query/useApiQuery";

type BanksStatus = "idle" | "loading" | "ready" | "error";

const BANKS_ENDPOINT = "/api/v1/banks";
const PUBLIC_BANKS_ENDPOINT = "/api/v1/public/banks";
// Keep the registry warm between screens for the same window the old module
// cache offered; SWR shares and revalidates the entry after mutations.
const BANKS_DEDUPING_INTERVAL_MS = 60_000;

export interface UseFinancingBanksOptions {
  activeOnly?: boolean;
  enabled?: boolean;
}

/**
 * Loads the financing bank registry.
 *
 * `activeOnly` uses the public listing, which returns active banks only and is
 * safe for sellers and customers. When the request fails the last known list
 * (normally empty) is kept and `retry` re-runs it, so the wizard can show the
 * error inside the bank section while direct and cash keep working.
 */
export function useFinancingBanks({
  activeOnly = false,
  enabled = true,
}: UseFinancingBanksOptions = {}) {
  const endpoint = activeOnly ? PUBLIC_BANKS_ENDPOINT : BANKS_ENDPOINT;
  const {
    data,
    error,
    mutate,
  } = useApiQuery(enabled ? endpoint : null, {
    schema: banksListResponseSchema,
    dedupingInterval: BANKS_DEDUPING_INTERVAL_MS,
  });

  const banks = useMemo<FinancingBank[]>(
    () => (data ? normalizeBankList(data) : []),
    [data]
  );

  const status: BanksStatus = !enabled
    ? "idle"
    : error
      ? "error"
      : data !== undefined
        ? "ready"
        : "loading";

  const retry = useCallback(() => {
    void mutate();
  }, [mutate]);

  const refresh = useCallback(() => {
    void mutate();
  }, [mutate]);

  return {
    banks,
    status,
    error: error ?? null,
    loading: status === "loading",
    isEmpty: status === "ready" && banks.length === 0,
    retry,
    refresh,
  };
}

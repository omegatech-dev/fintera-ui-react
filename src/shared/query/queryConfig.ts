import type { SWRConfiguration } from "swr";
import {
  MAX_QUERY_RETRIES,
  onQueryErrorRetry,
  shouldRetryQueryError,
} from "./queryRetry";

const QUERY_DEDUPING_INTERVAL_MS = 2000;

/**
 * Application-wide SWR defaults: no polling, no focus revalidation, reconnect
 * revalidation, no persistence provider, and bounded transient retries only.
 */
export const querySwrConfig: SWRConfiguration = {
  dedupingInterval: QUERY_DEDUPING_INTERVAL_MS,
  revalidateIfStale: true,
  revalidateOnFocus: false,
  revalidateOnReconnect: true,
  refreshInterval: 0,
  refreshWhenHidden: false,
  refreshWhenOffline: false,
  keepPreviousData: false,
  shouldRetryOnError: shouldRetryQueryError,
  onErrorRetry: onQueryErrorRetry,
  errorRetryCount: MAX_QUERY_RETRIES,
};

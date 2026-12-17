import { ApiError } from "@/lib/apiClient";
import { INVALID_RESPONSE_CODE } from "@/lib/apiValidation";
import type { SWRConfiguration } from "swr";

export const MAX_QUERY_RETRIES = 3;
export const QUERY_RETRY_BASE_DELAY_MS = 1000;
export const QUERY_RETRY_MAX_DELAY_MS = 8000;

/**
 * Only network failures and 5xx responses are transient. Validation failures
 * (2xx with an invalid body), 4xx responses, and aborted requests are final.
 */
export const shouldRetryQueryError = (error: unknown): boolean => {
  if (error instanceof Error && error.name === "AbortError") return false;
  if (error instanceof ApiError) {
    if (error.code === INVALID_RESPONSE_CODE) return false;
    if (error.status === undefined) return true;
    return error.status >= 500;
  }
  return true;
};

type ErrorRetryHandler = NonNullable<SWRConfiguration["onErrorRetry"]>;

export const onQueryErrorRetry: ErrorRetryHandler = (
  error,
  _key,
  config,
  revalidate,
  revalidateOpts
) => {
  if (!shouldRetryQueryError(error)) return;
  const maxRetries = config.errorRetryCount ?? MAX_QUERY_RETRIES;
  if (revalidateOpts.retryCount > maxRetries) return;
  const attempt = Math.max(revalidateOpts.retryCount - 1, 0);
  const timeout = Math.min(
    QUERY_RETRY_BASE_DELAY_MS * 2 ** attempt,
    QUERY_RETRY_MAX_DELAY_MS
  );
  setTimeout(() => {
    void revalidate(revalidateOpts);
  }, timeout);
};

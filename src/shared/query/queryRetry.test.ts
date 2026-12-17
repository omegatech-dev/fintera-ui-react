import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/apiClient";
import { INVALID_RESPONSE_CODE } from "@/lib/apiValidation";
import { querySwrConfig } from "./queryConfig";
import {
  MAX_QUERY_RETRIES,
  onQueryErrorRetry,
  QUERY_RETRY_BASE_DELAY_MS,
  QUERY_RETRY_MAX_DELAY_MS,
  shouldRetryQueryError,
} from "./queryRetry";

describe("shouldRetryQueryError", () => {
  it("does not retry 4xx responses", () => {
    expect(shouldRetryQueryError(new ApiError({ status: 400 }))).toBe(false);
    expect(shouldRetryQueryError(new ApiError({ status: 401 }))).toBe(false);
    expect(shouldRetryQueryError(new ApiError({ status: 404 }))).toBe(false);
    expect(shouldRetryQueryError(new ApiError({ status: 422 }))).toBe(false);
    expect(shouldRetryQueryError(new ApiError({ status: 429 }))).toBe(false);
  });

  it("does not retry schema validation failures even though the HTTP status is 2xx", () => {
    expect(
      shouldRetryQueryError(
        new ApiError({ status: 200, code: INVALID_RESPONSE_CODE })
      )
    ).toBe(false);
  });

  it("retries network failures and 5xx responses", () => {
    expect(shouldRetryQueryError(new Error("Network error"))).toBe(true);
    expect(shouldRetryQueryError(new ApiError({ status: undefined }))).toBe(true);
    expect(shouldRetryQueryError(new ApiError({ status: 500 }))).toBe(true);
    expect(shouldRetryQueryError(new ApiError({ status: 503 }))).toBe(true);
  });

  it("does not retry aborted requests", () => {
    const aborted = new Error("aborted");
    aborted.name = "AbortError";
    expect(shouldRetryQueryError(aborted)).toBe(false);
  });
});

describe("onQueryErrorRetry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const config = {
    errorRetryCount: MAX_QUERY_RETRIES,
  } as unknown as Parameters<typeof onQueryErrorRetry>[2];

  it("schedules transient retries with exponential backoff", () => {
    const revalidate = vi.fn(() => Promise.resolve(true));
    const error = new ApiError({ status: 503 });

    onQueryErrorRetry(error, "GET /api/v1/projects", config, revalidate, {
      retryCount: 1,
      dedupe: true,
    });
    expect(revalidate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(QUERY_RETRY_BASE_DELAY_MS - 1);
    expect(revalidate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revalidate).toHaveBeenCalledWith({ retryCount: 1, dedupe: true });

    onQueryErrorRetry(error, "GET /api/v1/projects", config, revalidate, {
      retryCount: 2,
      dedupe: true,
    });
    vi.advanceTimersByTime(QUERY_RETRY_BASE_DELAY_MS * 2 - 1);
    expect(revalidate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(revalidate).toHaveBeenCalledTimes(2);
  });

  it("stops after the configured retry limit", () => {
    const revalidate = vi.fn(() => Promise.resolve(true));

    onQueryErrorRetry(
      new ApiError({ status: 502 }),
      "GET /api/v1/projects",
      config,
      revalidate,
      { retryCount: MAX_QUERY_RETRIES + 1, dedupe: true }
    );
    vi.runAllTimers();

    expect(revalidate).not.toHaveBeenCalled();
  });

  it("caps the backoff delay", () => {
    const revalidate = vi.fn(() => Promise.resolve(true));
    const capConfig = {
      errorRetryCount: 100,
    } as unknown as Parameters<typeof onQueryErrorRetry>[2];

    onQueryErrorRetry(
      new ApiError({ status: 500 }),
      "GET /api/v1/projects",
      capConfig,
      revalidate,
      { retryCount: 20, dedupe: true }
    );
    vi.advanceTimersByTime(QUERY_RETRY_MAX_DELAY_MS - 1);
    expect(revalidate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revalidate).toHaveBeenCalledTimes(1);
  });

  it("does not schedule non-retryable errors even if called directly", () => {
    const revalidate = vi.fn(() => Promise.resolve(true));

    onQueryErrorRetry(
      new ApiError({ status: 404 }),
      "GET /api/v1/projects",
      config,
      revalidate,
      { retryCount: 1, dedupe: true }
    );
    onQueryErrorRetry(
      new ApiError({ status: 200, code: INVALID_RESPONSE_CODE }),
      "GET /api/v1/projects",
      config,
      revalidate,
      { retryCount: 1, dedupe: true }
    );
    vi.runAllTimers();

    expect(revalidate).not.toHaveBeenCalled();
  });
});

describe("query SWR defaults", () => {
  it("disables polling and focus revalidation while keeping reconnect revalidation", () => {
    expect(querySwrConfig.refreshInterval).toBe(0);
    expect(querySwrConfig.refreshWhenHidden).toBe(false);
    expect(querySwrConfig.refreshWhenOffline).toBe(false);
    expect(querySwrConfig.revalidateOnFocus).toBe(false);
    expect(querySwrConfig.revalidateOnReconnect).toBe(true);
    expect(querySwrConfig.keepPreviousData).toBe(false);
    expect(querySwrConfig.shouldRetryOnError).toBe(shouldRetryQueryError);
    expect(querySwrConfig.onErrorRetry).toBe(onQueryErrorRetry);
    expect(querySwrConfig.errorRetryCount).toBe(MAX_QUERY_RETRIES);
    expect(querySwrConfig.provider).toBeUndefined();
  });
});

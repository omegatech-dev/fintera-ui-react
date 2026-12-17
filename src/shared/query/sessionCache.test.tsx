import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { mutate } from "swr";
import { describe, expect, it, vi } from "vitest";
import { clearApiQueryCache } from "./sessionCache";

describe("clearApiQueryCache", () => {
  it("drops cached data and does not revalidate mounted hooks", async () => {
    await mutate("GET /api/v1/projects", { projects: [1] }, { revalidate: false });
    const fetcher = vi.fn(async () => ({ projects: [2] }));

    const { result, unmount } = renderHook(() =>
      useSWR("GET /api/v1/projects", fetcher, {
        revalidateOnMount: false,
        revalidateIfStale: false,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
      })
    );
    await waitFor(() => expect(result.current.data).toEqual({ projects: [1] }));
    expect(fetcher).not.toHaveBeenCalled();

    act(() => {
      clearApiQueryCache();
    });

    expect(fetcher).not.toHaveBeenCalled();
    expect(result.current.data).toBeUndefined();
    unmount();

    const remounted = renderHook(() =>
      useSWR("GET /api/v1/projects", fetcher, {
        revalidateOnMount: false,
        revalidateIfStale: false,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
      })
    );
    expect(remounted.result.current.data).toBeUndefined();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("forces the next mounted read to fetch and keeps SWR data out of storage", async () => {
    await mutate("GET /api/v1/projects", { projects: [1] }, { revalidate: false });
    clearApiQueryCache();
    const fetcher = vi.fn(async () => ({ projects: [2] }));

    const { result } = renderHook(() =>
      useSWR("GET /api/v1/projects", fetcher, {
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
      })
    );

    await waitFor(() => expect(result.current.data).toEqual({ projects: [2] }));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});

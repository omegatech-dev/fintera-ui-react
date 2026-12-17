import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiClient } from "@/lib/apiClient";
import { QueryProvider } from "./QueryProvider";
import { useApiQuery } from "./useApiQuery";

const fetchMock = vi.fn();

const jsonResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => "application/json" },
  text: async () => JSON.stringify(body),
});

const pathOf = (input: unknown): string =>
  String(input).split("?")[0]?.split("#")[0] ?? "";

const getCallCount = (path: string): number =>
  fetchMock.mock.calls.filter((call) => {
    const init = call[1] as RequestInit | undefined;
    return (init?.method ?? "GET") === "GET" && pathOf(call[0]).endsWith(path);
  }).length;

const versionSchema = z.object({ version: z.number() });
const okSchema = z.object({ ok: z.boolean() });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("useApiQuery", () => {
  it("shares one request for equivalent keys and separates different parameters", async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const query = String(input).split("?")[1] ?? "";
      const page = new URLSearchParams(query).get("page");
      return jsonResponse(200, { version: page === "2" ? 2 : 1 });
    });

    const useReads = () => {
      const first = useApiQuery("/api/v1/projects", {
        schema: versionSchema,
        params: { page: 1, status: "open" },
      });
      const second = useApiQuery("/api/v1/projects", {
        schema: versionSchema,
        params: { status: "open", page: 1 },
      });
      const third = useApiQuery("/api/v1/projects", {
        schema: versionSchema,
        params: { page: 2, status: "open" },
      });
      return { first, second, third };
    };

    const { result } = renderHook(useReads, { wrapper: QueryProvider });

    await waitFor(() => expect(result.current.first.data).toEqual({ version: 1 }));
    await waitFor(() => expect(result.current.second.data).toEqual({ version: 1 }));
    await waitFor(() => expect(result.current.third.data).toEqual({ version: 2 }));

    expect(result.current.first.error).toBeUndefined();
    expect(result.current.third.error).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).endsWith("/api/v1/projects?page=1&status=open")
      )
    ).toBe(true);
  });

  it("invalidates matching reads after a successful write, including nested paths", async () => {
    let projectsVersion = 0;
    fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = pathOf(input);
      if (method !== "GET") return jsonResponse(201, { ok: true });
      if (path.endsWith("/api/v1/projects-archive")) {
        return jsonResponse(200, { version: 100 });
      }
      if (path.endsWith("/api/v1/projects")) {
        projectsVersion += 1;
        return jsonResponse(200, { version: projectsVersion });
      }
      if (path.endsWith("/api/v1/projects/1/lots")) {
        return jsonResponse(200, { version: 7 });
      }
      if (path.endsWith("/api/v1/reports")) {
        return jsonResponse(200, { version: 50 });
      }
      return jsonResponse(404, { error: "not found" });
    });

    const useReads = () => ({
      projects: useApiQuery("/api/v1/projects", { schema: versionSchema }),
      lots: useApiQuery("/api/v1/projects/1/lots", { schema: versionSchema }),
      archive: useApiQuery("/api/v1/projects-archive", {
        schema: versionSchema,
      }),
      reports: useApiQuery("/api/v1/reports", { schema: versionSchema }),
    });

    const { result } = renderHook(useReads, { wrapper: QueryProvider });
    await waitFor(() => expect(result.current.projects.data).toEqual({ version: 1 }));
    await waitFor(() => expect(result.current.lots.data).toEqual({ version: 7 }));
    await waitFor(() => expect(result.current.archive.data).toEqual({ version: 100 }));
    await waitFor(() => expect(result.current.reports.data).toEqual({ version: 50 }));

    await apiClient.post("/api/v1/projects", { name: "A" }, { schema: okSchema });

    await waitFor(() => expect(result.current.projects.data).toEqual({ version: 2 }));
    expect(getCallCount("/api/v1/projects")).toBe(2);
    expect(getCallCount("/api/v1/projects/1/lots")).toBe(2);
    expect(getCallCount("/api/v1/projects-archive")).toBe(1);
    expect(getCallCount("/api/v1/reports")).toBe(1);
  });

  it("honors explicit invalidation prefixes without touching unrelated reads", async () => {
    let reportsVersion = 0;
    fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = pathOf(input);
      if (method !== "GET") return jsonResponse(200, { ok: true });
      if (path.endsWith("/api/v1/reports/commissions")) {
        reportsVersion += 1;
        return jsonResponse(200, { version: reportsVersion });
      }
      if (path.endsWith("/api/v1/projects")) {
        return jsonResponse(200, { version: 1 });
      }
      return jsonResponse(404, { error: "not found" });
    });

    const useReads = () => ({
      reports: useApiQuery("/api/v1/reports/commissions", {
        schema: versionSchema,
      }),
      projects: useApiQuery("/api/v1/projects", { schema: versionSchema }),
    });

    const { result } = renderHook(useReads, { wrapper: QueryProvider });
    await waitFor(() => expect(result.current.reports.data).toEqual({ version: 1 }));
    await waitFor(() => expect(result.current.projects.data).toEqual({ version: 1 }));

    await apiClient.patch(
      "/api/v1/contracts/abc/commission/pay",
      {},
      { invalidate: ["/api/v1/reports"], schema: okSchema }
    );

    await waitFor(() => expect(result.current.reports.data).toEqual({ version: 2 }));
    expect(getCallCount("/api/v1/reports/commissions")).toBe(2);
    expect(getCallCount("/api/v1/projects")).toBe(1);
  });

  it("retains prior validated data and exposes the refresh error when revalidation fails after a write", async () => {
    let projectsVersion = 0;
    fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = pathOf(input);
      if (method !== "GET") return jsonResponse(201, { ok: true });
      if (path.endsWith("/api/v1/projects")) {
        projectsVersion += 1;
        if (projectsVersion === 1) return jsonResponse(200, { version: 1 });
        return {
          ok: false,
          status: 500,
          headers: { get: () => "application/json" },
          text: async () => JSON.stringify({ message: "refresh failed" }),
        };
      }
      return jsonResponse(404, { error: "not found" });
    });

    const { result } = renderHook(
      () =>
        useApiQuery("/api/v1/projects", {
          schema: versionSchema,
          shouldRetryOnError: false,
        }),
      { wrapper: QueryProvider }
    );
    await waitFor(() => expect(result.current.data).toEqual({ version: 1 }));

    await apiClient.post("/api/v1/projects", { name: "A" }, { schema: okSchema });

    await waitFor(() => expect(result.current.error).toBeDefined());
    expect(result.current.data).toEqual({ version: 1 });
    expect(getCallCount("/api/v1/projects")).toBe(2);
  });

  it("returns schema-validated data and does not fetch while disabled", async () => {
    const projectSchema = z.object({ id: z.number(), name: z.string() });
    fetchMock.mockResolvedValue(
      jsonResponse(200, { id: 7, name: "Proyecto", extra: "ignored" })
    );

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useApiQuery("/api/v1/projects/7", {
          schema: projectSchema,
          enabled,
        }),
      { wrapper: QueryProvider, initialProps: { enabled: false } }
    );

    expect(result.current.data).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ enabled: true });

    await waitFor(() => expect(result.current.data).toEqual({ id: 7, name: "Proyecto" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

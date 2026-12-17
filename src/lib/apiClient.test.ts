import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { ApiError, deriveResourcePrefix, request, setAuthToken } from "./apiClient";
import { purgeApiCache } from "./apiCache";
import { notifyQueryInvalidation } from "@/shared/query/queryInvalidation";

vi.mock("./apiCache", () => ({
  API_CACHE_NAME: "api-cache",
  IMAGE_CACHE_NAME: "image-cache",
  purgeApiCache: vi.fn(),
}));

vi.mock("@/shared/query/queryInvalidation", () => ({
  notifyQueryInvalidation: vi.fn(),
}));

interface FakeResponse {
  ok: boolean;
  status: number;
  headers: { get: () => string };
  text: () => Promise<string>;
}

const jsonResponse = (status: number, body: unknown = {}): FakeResponse => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => "application/json" },
  text: async () => JSON.stringify(body),
});

/** The stubbed global fetch as a vitest mock with the shape used here. */
const mockFetch = () => fetch as unknown as Mock;

/** Headers of the config passed to the nth fetch call. */
const fetchHeaders = (call = 0): Record<string, string> =>
  ((mockFetch().mock.calls[call] as [unknown, RequestInit])[1].headers ??
    {}) as Record<string, string>;

describe("apiClient auth handling", () => {
  beforeEach(() => {
    setAuthToken(null);
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setAuthToken(null);
    localStorage.clear();
  });

  it("falls back to the persisted token before the context hydrates", async () => {
    localStorage.setItem("token", "stored-token");
    mockFetch().mockResolvedValue(jsonResponse(200, { ok: true }));

    await request("/api/v1/notifications");

    expect(mockFetch()).toHaveBeenCalledTimes(1);
    expect(fetchHeaders(0).Authorization).toBe(
      "Bearer stored-token"
    );
  });

  it("omits the Authorization header when the persisted token is invalid", async () => {
    localStorage.setItem("token", "<script>alert(1)</script>");
    mockFetch().mockResolvedValue(jsonResponse(200, { ok: true }));

    await request("/api/v1/notifications");

    expect(fetchHeaders(0).Authorization).toBeUndefined();
  });

  it("does not broadcast an unauthorized event for an anonymous 401", async () => {
    const listener = vi.fn();
    window.addEventListener("auth:unauthorized", listener);
    mockFetch().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" }));

    await expect(request("/api/v1/notifications")).rejects.toMatchObject({
      status: 401,
    });

    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener("auth:unauthorized", listener);
  });

  it("broadcasts unauthorized when the request carried a token", async () => {
    const listener = vi.fn();
    window.addEventListener("auth:unauthorized", listener);
    setAuthToken("current-token");
    mockFetch().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" }));

    await expect(request("/api/v1/notifications")).rejects.toMatchObject({
      status: 401,
    });

    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("auth:unauthorized", listener);
  });

  it("serializes query params and drops empty values", async () => {
    mockFetch().mockResolvedValue(jsonResponse(200, {}));

    await request("/api/v1/payments", {
      params: { page: 2, status: "submitted", search: "" },
    });

    expect((mockFetch().mock.calls[0] as [string])[0]).toContain(
      "/api/v1/payments?page=2&status=submitted"
    );
  });

  it("returns the raw Response in raw-response mode", async () => {
    const raw = {
      ok: true,
      status: 200,
      headers: { get: () => "application/pdf" },
    };
    mockFetch().mockResolvedValue(raw);

    const result = await request("/api/v1/historical_sales/1/evidence", {
      responseType: "response",
    });

    expect(result).toBe(raw);
  });

  it("returns non-ok statuses untouched in raw-response mode", async () => {
    const raw = { ok: false, status: 404, headers: { get: () => "" } };
    mockFetch().mockResolvedValue(raw);

    const result = await request("/api/v1/historical_sales/1/evidence", {
      responseType: "response",
    });

    expect(result).toBe(raw);
  });

  it("exposes the API error code on rejected responses", async () => {
    mockFetch().mockResolvedValue(
      jsonResponse(503, { error: "No hay vendedores activos", code: "NO_ACTIVE_SELLERS" })
    );

    await expect(request("/api/v1/projects/1/lots/2/contracts")).rejects.toMatchObject({
      status: 503,
      code: "NO_ACTIVE_SELLERS",
    });
  });

  it("rejects with an ApiError that preserves the server message", async () => {
    mockFetch().mockResolvedValue(
      jsonResponse(422, { error: "Datos invalidos", errors: ["identity"] })
    );

    const error = (await request("/api/v1/users").catch((err) => err)) as ApiError;

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.name).toBe("ApiError");
    expect(error.message).toBe("Datos invalidos");
    expect(error.errors).toEqual(["identity"]);
    expect(error.body).toEqual({ error: "Datos invalidos", errors: ["identity"] });
  });

  it("defaults the error code to null when the body has none", async () => {
    mockFetch().mockResolvedValue(jsonResponse(400, { error: "Bad request" }));

    await expect(request("/api/v1/projects")).rejects.toMatchObject({
      status: 400,
      code: null,
    });
  });

  it("still broadcasts 401 in raw-response mode", async () => {
    const listener = vi.fn();
    window.addEventListener("auth:unauthorized", listener);
    setAuthToken("current-token");
    mockFetch().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" }));

    await expect(
      request("/api/v1/historical_sales/1/evidence", {
        responseType: "response",
      })
    ).rejects.toMatchObject({ status: 401 });

    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("auth:unauthorized", listener);
  });
});

describe("api cache invalidation", () => {
  beforeEach(() => {
    setAuthToken("current-token");
    (purgeApiCache as unknown as Mock).mockClear();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setAuthToken(null);
  });

  it("purges the service worker API cache after a successful write", async () => {
    mockFetch().mockResolvedValue(jsonResponse(201, { project: { id: 1 } }));

    await request("/api/v1/projects", { body: { name: "A" } });

    expect(purgeApiCache).toHaveBeenCalledTimes(1);
  });

  it("purges after a successful PUT in raw-response mode", async () => {
    mockFetch().mockResolvedValue(jsonResponse(200, {}));

    await request("/api/v1/projects/1", {
      method: "PUT",
      body: { name: "B" },
      responseType: "response",
    });

    expect(purgeApiCache).toHaveBeenCalledTimes(1);
  });

  it("does not purge for GET responses", async () => {
    mockFetch().mockResolvedValue(jsonResponse(200, { projects: [] }));

    await request("/api/v1/projects");

    expect(purgeApiCache).not.toHaveBeenCalled();
  });

  it("does not purge when the write fails", async () => {
    mockFetch().mockResolvedValue(jsonResponse(500, { error: "boom" }));

    await expect(
      request("/api/v1/projects", { body: { name: "A" } })
    ).rejects.toMatchObject({ status: 500 });

    expect(purgeApiCache).not.toHaveBeenCalled();
  });
});

describe("query cache invalidation on writes", () => {
  beforeEach(() => {
    vi.mocked(notifyQueryInvalidation).mockClear();
    setAuthToken("current-token");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setAuthToken(null);
  });

  it("derives the resource root from the endpoint", () => {
    expect(deriveResourcePrefix("/api/v1/projects/7/lots?page=2")).toBe(
      "/api/v1/projects"
    );
    expect(deriveResourcePrefix("/api/v1/branding/logo")).toBe(
      "/api/v1/branding"
    );
    expect(deriveResourcePrefix("/health")).toBe("/health");
  });

  it("invalidates the mutated resource", async () => {
    mockFetch().mockResolvedValue(jsonResponse(201, { id: 9 }));

    await request("/api/v1/projects", { body: { name: "A" } });

    expect(notifyQueryInvalidation).toHaveBeenCalledWith(["/api/v1/projects"]);
  });

  it("honors an explicit invalidate option and keeps it out of fetch config", async () => {
    mockFetch().mockResolvedValue(jsonResponse(200, {}));

    await request("/api/v1/contracts/abc/commission/pay", {
      method: "PATCH",
      body: {},
      invalidate: ["/api/v1/reports", "/api/v1/contracts"],
    });

    expect(notifyQueryInvalidation).toHaveBeenCalledWith([
      "/api/v1/reports",
      "/api/v1/contracts",
    ]);
    expect((mockFetch().mock.calls[0] as [unknown, RequestInit])[1]).not.toHaveProperty("invalidate");
  });

  it("does not invalidate for GETs or failed writes", async () => {
    mockFetch().mockResolvedValue(jsonResponse(200, {}));
    await request("/api/v1/projects");
    expect(notifyQueryInvalidation).not.toHaveBeenCalled();

    mockFetch().mockResolvedValue(jsonResponse(400, { error: "bad" }));
    await expect(
      request("/api/v1/projects", { body: {} })
    ).rejects.toMatchObject({ status: 400 });
    expect(notifyQueryInvalidation).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { z } from "zod";
import { ApiError, apiClient, request, setAuthToken } from "./apiClient";
import {
  INVALID_RESPONSE_CODE,
  setApiValidationReporter,
  type ApiValidationReport,
} from "./apiValidation";

vi.mock("./apiCache", () => ({
  API_CACHE_NAME: "api-cache",
  IMAGE_CACHE_NAME: "image-cache",
  purgeApiCache: vi.fn(),
}));

interface FakeResponse {
  ok: boolean;
  status: number;
  headers: { get: (name: string) => string };
  text: () => Promise<string>;
  blob: () => Promise<Blob>;
}

const makeResponse = (
  status: number,
  body: unknown = {},
  options: { text?: string; blob?: Blob } = {}
): FakeResponse => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => "application/json" },
  text: async () =>
    options.text ?? (body === undefined ? "" : JSON.stringify(body)),
  blob: async () => options.blob ?? new Blob([JSON.stringify(body)]),
});

const mockFetch = () => fetch as unknown as Mock;

const projectSchema = z.object({
  id: z.number(),
  name: z.string(),
});

const schemaMismatch = async (error: unknown): Promise<ApiError> => {
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

describe("apiClient Zod response validation", () => {
  let reports: ApiValidationReport[];

  beforeEach(() => {
    reports = [];
    setAuthToken(null);
    localStorage.clear();
    setApiValidationReporter((report) => {
      reports.push(report);
    });
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    setApiValidationReporter(null);
    vi.unstubAllGlobals();
    setAuthToken(null);
    localStorage.clear();
  });

  it("returns validated JSON data and infers the schema output type", async () => {
    mockFetch().mockResolvedValue(
      makeResponse(200, { id: 7, name: "Proyecto", extra_field: "ignored" })
    );

    const project = await apiClient.get("/api/v1/projects/7", {
      schema: projectSchema,
    });

    expect(project).toEqual({ id: 7, name: "Proyecto" });
    expect(project.id + 1).toBe(8);
    expect(reports).toHaveLength(0);
  });

  it("infers the validated response type from the required schema", async () => {
    mockFetch().mockResolvedValue(makeResponse(200, { legacy: 42 }));

    const payload = await apiClient.get("/api/v1/legacy", {
      schema: z.object({ legacy: z.number() }),
    });

    expect(payload.legacy).toBe(42);
  });

  it("rejects a success payload that violates the schema", async () => {
    mockFetch().mockResolvedValue(
      makeResponse(200, {
        id: "SECRET_WRONG_TYPE",
        name: "SECRET_PROJECT_NAME",
      })
    );

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/projects/7", { schema: projectSchema })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(200);
    expect(error.code).toBe(INVALID_RESPONSE_CODE);
    expect(error.message).toBe("Invalid response from the server");
    expect(error.body).toBeUndefined();
    expect(error.issues?.some((issue) => issue.path.join(".") === "id")).toBe(true);
  });

  it("reports invalid payloads without payload values, credentials or query data", async () => {
    localStorage.setItem("token", "stored-secret-token");
    mockFetch().mockResolvedValue(
      makeResponse(200, {
        id: "SECRET_WRONG_TYPE",
        name: "SECRET_PROJECT_NAME",
      })
    );

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/projects/7", {
          params: { search: "SECRET_QUERY" },
          schema: projectSchema,
        })
        .catch((err: unknown) => err)
    );

    expect(reports).toHaveLength(1);
    const report = reports[0];
    expect(report).toMatchObject({
      code: "INVALID_RESPONSE",
      endpoint: "/api/v1/projects/7",
      method: "GET",
      status: 200,
    });
    expect(report?.issues.some((issue) => issue.path.join(".") === "id")).toBe(true);

    const telemetry = JSON.stringify({ reports, issues: error.issues });
    expect(telemetry).not.toContain("SECRET_PROJECT_NAME");
    expect(telemetry).not.toContain("SECRET_WRONG_TYPE");
    expect(telemetry).not.toContain("SECRET_QUERY");
    expect(telemetry).not.toContain("stored-secret-token");
  });

  it("rejects malformed JSON on a successful validated response", async () => {
    mockFetch().mockResolvedValue(makeResponse(200, undefined, { text: "{not-json" }));

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/projects/7", { schema: projectSchema })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(200);
    expect(error.code).toBe(INVALID_RESPONSE_CODE);
    expect(error.issues).toEqual([
      {
        code: "invalid_json",
        path: [],
        message: "Response body is not valid JSON",
      },
    ]);
    expect(reports).toHaveLength(1);
    expect(JSON.stringify(reports)).not.toContain("{not-json");
  });

  it("preserves the existing empty/malformed JSON fallback when no schema is given", async () => {
    mockFetch().mockResolvedValueOnce(makeResponse(200, undefined, { text: "" }));
    await expect(request("/api/v1/legacy")).resolves.toEqual({});

    mockFetch().mockResolvedValueOnce(makeResponse(200, undefined, { text: "{not-json" }));
    await expect(request("/api/v1/legacy")).resolves.toEqual({});
  });

  it("accepts an empty success body as {} when the schema allows it", async () => {
    mockFetch().mockResolvedValue(makeResponse(200, undefined, { text: "" }));

    await expect(
      apiClient.delete("/api/v1/projects/7", { schema: z.object({}) })
    ).resolves.toEqual({});
  });

  it("does not mask a non-2xx HTTP error with the success schema", async () => {
    mockFetch().mockResolvedValue(
      makeResponse(422, {
        error: "Datos invalidos",
        errors: ["identity"],
        code: "VALIDATION_ERROR",
      })
    );

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/users", { schema: projectSchema })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(422);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe("Datos invalidos");
    expect(error.errors).toEqual(["identity"]);
    expect(error.body).toEqual({
      error: "Datos invalidos",
      errors: ["identity"],
      code: "VALIDATION_ERROR",
    });
    expect(error.issues).toBeUndefined();
    expect(reports).toHaveLength(0);
  });

  it("keeps error-body parsing lenient when the error body is malformed", async () => {
    mockFetch().mockResolvedValue(
      makeResponse(500, undefined, { text: "<html>server error</html>" })
    );

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/projects", { schema: projectSchema })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(500);
    expect(error.code).toBeNull();
    expect(error.message).toBe("Something went wrong");
    expect(error.body).toEqual({});
    expect(reports).toHaveLength(0);
  });

  it("still signals unauthorized on 401 and never validates the error body", async () => {
    const listener = vi.fn();
    window.addEventListener("auth:unauthorized", listener);
    setAuthToken("current-token");
    mockFetch().mockResolvedValue(makeResponse(401, { error: "Unauthorized" }));

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/projects", { schema: projectSchema })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(401);
    expect(error.code).toBeNull();
    expect(error.message).toBe("Unauthorized");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(reports).toHaveLength(0);
    window.removeEventListener("auth:unauthorized", listener);
  });

  it("still returns non-ok raw Responses untouched in raw response mode", async () => {
    const raw = makeResponse(404, { error: "Not found" });
    mockFetch().mockResolvedValue(raw);

    const result: Response = await apiClient.get("/api/v1/historical_sales/1/evidence", {
      responseType: "response",
    });

    expect(result).toBe(raw as unknown as Response);
    expect(reports).toHaveLength(0);
  });

  it("returns the Blob in blob mode without validating it", async () => {
    const file = new Blob(["%PDF"], { type: "application/pdf" });
    mockFetch().mockResolvedValue(
      makeResponse(200, undefined, { blob: file, text: JSON.stringify({ id: "bad" }) })
    );

    const result: Blob = await apiClient.get("/api/v1/reports/1", {
      responseType: "blob",
    });

    expect(result).toBe(file);
    expect(result.type).toBe("application/pdf");
    expect(reports).toHaveLength(0);
  });

  it("rejects a failed blob request through the lenient ApiError path", async () => {
    mockFetch().mockResolvedValue(
      makeResponse(404, { error: "Archivo no encontrado", code: "FILE_NOT_FOUND" })
    );

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/reports/1", { responseType: "blob" })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(404);
    expect(error.code).toBe("FILE_NOT_FOUND");
    expect(error.message).toBe("Archivo no encontrado");
    expect(reports).toHaveLength(0);
  });

  it("returns no-content success without reading or parsing the body", async () => {
    const response = makeResponse(204, undefined, { text: "not-json" });
    const textSpy = vi.fn();
    response.text = textSpy as unknown as () => Promise<string>;
    mockFetch().mockResolvedValue(response);

    const result: void = await apiClient.post(
      "/api/v1/projects/7/publish",
      { published: true },
      { responseType: "none" }
    );

    expect(result).toBeUndefined();
    expect(textSpy).not.toHaveBeenCalled();
    expect(reports).toHaveLength(0);
  });

  it("keeps HTTP errors for no-content requests as ApiErrors", async () => {
    mockFetch().mockResolvedValue(
      makeResponse(409, { error: "Ya fue publicado", code: "ALREADY_PUBLISHED" })
    );

    const error = await schemaMismatch(
      await apiClient
        .post("/api/v1/projects/7/publish", {}, { responseType: "none" })
        .catch((err: unknown) => err)
    );

    expect(error.status).toBe(409);
    expect(error.code).toBe("ALREADY_PUBLISHED");
    expect(error.message).toBe("Ya fue publicado");
  });

  it("does not let a failing reporter mask the validation error", async () => {
    setApiValidationReporter(() => {
      throw new Error("reporter unavailable");
    });
    mockFetch().mockResolvedValue(makeResponse(200, { id: "bad", name: "Proyecto" }));

    const error = await schemaMismatch(
      await apiClient
        .get("/api/v1/projects/7", { schema: projectSchema })
        .catch((err: unknown) => err)
    );

    expect(error.code).toBe(INVALID_RESPONSE_CODE);
    expect(error.status).toBe(200);
  });
});

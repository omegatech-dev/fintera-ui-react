import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apiClient")>();
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

import { ApiError, apiClient } from "@/lib/apiClient";
import {
  setApiValidationReporter,
  type ApiValidationReport,
} from "@/lib/apiValidation";
import { evidenceFileName, sellerApi } from "./api";
import {
  acceptAssignmentResponseSchema,
  commissionExceptionsResponseSchema,
  commissionRulesMutationResponseSchema,
  commissionRulesResponseSchema,
  contractsResponseSchema,
  deleteCommissionExceptionResponseSchema,
  historicalEvidenceUploadResponseSchema,
  historicalImportResponseSchema,
  historicalSaleMutationResponseSchema,
  historicalSaleResponseSchema,
  historicalSalesResponseSchema,
  overrideScoreResponseSchema,
  pendingAssignmentsResponseSchema,
  referralReservationsResponseSchema,
  referralResponseSchema,
  sellersResponseSchema,
  upsertCommissionExceptionResponseSchema,
} from "./schemas";

type ApiMock = Mock<(endpoint: string, ...args: never[]) => Promise<unknown>>;

const getMock = apiClient.get as unknown as ApiMock;
const postMock = apiClient.post as unknown as ApiMock;

const callsOf = (mock: ApiMock): unknown[][] =>
  (mock as unknown as { mock: { calls: unknown[][] } }).mock.calls;

interface MakeResponseOptions {
  status?: number;
  contentType?: string;
  body?: unknown;
  blob?: Blob | null;
}

beforeEach(() => {
  Object.values(apiClient).forEach((mock) => (mock as unknown as ApiMock).mockReset());
});

afterEach(() => {
  setApiValidationReporter(null);
});

describe("seller referral endpoints", () => {
  it("reads the referral link and its reservations", async () => {
    await sellerApi.getReferral();
    await sellerApi.getReferralReservations();

    expect(apiClient.get).toHaveBeenNthCalledWith(
      1,
      "/api/v1/vendedor/referrals",
      { schema: referralResponseSchema }
    );
    expect(apiClient.get).toHaveBeenNthCalledWith(
      2,
      "/api/v1/vendedor/referrals/reservations",
      { params: undefined, schema: referralReservationsResponseSchema }
    );
  });
});

describe("seller contract endpoint", () => {
  it("requests the seller's contracts with response validation", async () => {
    getMock.mockResolvedValueOnce({ contracts: [] });

    await sellerApi.contracts();

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/contracts?page=1&per_page=200",
      { schema: contractsResponseSchema }
    );
  });

  it("normalizes the supported contract list wrappers to one page shape", async () => {
    const contract = { id: 16 };
    getMock
      .mockResolvedValueOnce([contract])
      .mockResolvedValueOnce({ contracts: null })
      .mockResolvedValueOnce({
        contracts: [contract],
        pagination: { page: 1, total: 1 },
      })
      .mockResolvedValueOnce({ data: [contract] })
      .mockResolvedValueOnce({ data: { contracts: [contract] } });

    await expect(sellerApi.contracts()).resolves.toEqual({
      contracts: [contract],
      pagination: null,
    });
    await expect(sellerApi.contracts()).resolves.toEqual({
      contracts: [],
      pagination: null,
    });
    await expect(sellerApi.contracts()).resolves.toEqual({
      contracts: [contract],
      pagination: { page: 1, total: 1 },
    });
    await expect(sellerApi.contracts()).resolves.toEqual({
      contracts: [contract],
      pagination: null,
    });
    await expect(sellerApi.contracts()).resolves.toEqual({
      contracts: [contract],
      pagination: null,
    });
  });
});

describe("seller assignment endpoints", () => {
  it("searches sellers", async () => {
    await sellerApi.listSellers({ search: "ana" });

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/sellers", {
      params: { search: "ana" },
      schema: sellersResponseSchema,
    });
  });

  it("lists pending assignments and accepts one", async () => {
    await sellerApi.listPendingAssignments();
    await sellerApi.acceptAssignment(4);

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/assignments/pending", {
      schema: pendingAssignmentsResponseSchema,
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/assignments/4/accept",
      {},
      {
        invalidate: ["/api/v1/assignments", "/api/v1/notifications"],
        schema: acceptAssignmentResponseSchema,
      }
    );
  });

  it("overrides a seller score", async () => {
    await sellerApi.overrideScore(9, { score: 80, reason: "Revisión" });

    expect(apiClient.patch).toHaveBeenCalledWith(
      "/api/v1/users/9/score",
      {
        score: 80,
        reason: "Revisión",
      },
      { schema: overrideScoreResponseSchema }
    );
  });
});

describe("historical sales endpoints", () => {
  it("lists, creates, updates, validates and rejects", async () => {
    await sellerApi.listHistoricalSales({ status: "pending" });
    await sellerApi.getHistoricalSale(3);
    await sellerApi.createHistoricalSale({ client_name: "Ana" });
    await sellerApi.updateHistoricalSale(3, { client_name: "Ana" });
    await sellerApi.validateHistoricalSale(3);
    await sellerApi.rejectHistoricalSale(4);

    expect(apiClient.get).toHaveBeenNthCalledWith(
      1,
      "/api/v1/historical_sales",
      {
        params: { status: "pending" },
        schema: historicalSalesResponseSchema,
      }
    );
    expect(apiClient.get).toHaveBeenNthCalledWith(
      2,
      "/api/v1/historical_sales/3",
      { schema: historicalSaleResponseSchema }
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      "/api/v1/historical_sales",
      { client_name: "Ana" },
      { schema: historicalSaleResponseSchema }
    );
    expect(apiClient.put).toHaveBeenCalledWith(
      "/api/v1/historical_sales/3",
      {
        client_name: "Ana",
      },
      { schema: historicalSaleResponseSchema }
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      "/api/v1/historical_sales/3/validate",
      {},
      { schema: historicalSaleMutationResponseSchema }
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      3,
      "/api/v1/historical_sales/4/reject",
      {},
      { schema: historicalSaleMutationResponseSchema }
    );
  });

  it("uploads a CSV with the import options", async () => {
    const file = new File(["client_name"], "historico.csv", {
      type: "text/csv",
    });

    await sellerApi.importHistoricalSales(file, {
      mark_historical: true,
      skip_duplicates: true,
      create_commission: false,
    });

    const call = callsOf(postMock)[0];
    if (!call) throw new Error("post was not called");
    const [url, body, options] = call;
    expect(url).toBe("/api/v1/historical_sales/import");
    expect(body).toBeInstanceOf(FormData);
    expect(options).toEqual({ schema: historicalImportResponseSchema });
    const form = body as FormData;
    expect(form.get("file")).toBe(file);
    expect(form.get("mark_historical")).toBe("true");
    expect(form.get("skip_duplicates")).toBe("true");
    expect(form.get("create_commission")).toBe("false");
  });
});

describe("commission rule endpoints", () => {
  it("reads and updates the rules", async () => {
    await sellerApi.getCommissionRules();
    await sellerApi.updateCommissionRules({ default_rate: 5 });

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/commissions/rules", {
      schema: commissionRulesResponseSchema,
    });
    expect(apiClient.put).toHaveBeenCalledWith("/api/v1/commissions/rules", {
      default_rate: 5,
    }, { schema: commissionRulesMutationResponseSchema });
  });

  it("manages per-seller exceptions", async () => {
    await sellerApi.listCommissionExceptions();
    await sellerApi.upsertCommissionException({ seller_id: 2, rate: 6 });
    await sellerApi.deleteCommissionException(7);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/commissions/exceptions",
      { schema: commissionExceptionsResponseSchema }
    );
    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/commissions/exceptions",
      { seller_id: 2, rate: 6 },
      { schema: upsertCommissionExceptionResponseSchema }
    );
    expect(apiClient.delete).toHaveBeenCalledWith(
      "/api/v1/commissions/exceptions/7",
      { schema: deleteCommissionExceptionResponseSchema }
    );
  });
});

describe("historical evidence endpoints", () => {
  const makeResponse = ({
    status = 200,
    contentType = "",
    body = null,
    blob = null,
  }: MakeResponseOptions = {}) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => contentType },
    json: async () => body,
    blob: async () => blob,
  });

  it("uploads evidence as multipart with only the file field", async () => {
    const file = new File(["bytes"], "respaldo.png", { type: "image/png" });
    postMock.mockResolvedValue({ historical_sale: { id: 7 } });

    await sellerApi.uploadHistoricalEvidence(7, file);

    const call = callsOf(postMock)[0];
    if (!call) throw new Error("post was not called");
    const [url, body, options] = call;
    expect(url).toBe("/api/v1/historical_sales/7/evidence");
    expect(body).toBeInstanceOf(FormData);
    expect(options).toEqual({ schema: historicalEvidenceUploadResponseSchema });
    const form = body as FormData;
    expect(form.get("file")).toBe(file);
    expect(form.has("evidence_file")).toBe(false);
  });

  it("normalizes a stored file response into a blob object URL", async () => {
    const createObjectURL = vi.fn(() => "blob:respaldo");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    const blob = new Blob(["bytes"], { type: "image/png" });
    getMock.mockResolvedValue(
      makeResponse({ contentType: "image/png", blob })
    );

    const result = await sellerApi.fetchHistoricalEvidence(7);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/historical_sales/7/evidence",
      { responseType: "response" }
    );
    expect(result).toEqual({
      kind: "file",
      url: "blob:respaldo",
      contentType: "image/png",
    });
    vi.unstubAllGlobals();
  });

  it("returns the external URL for legacy evidence", async () => {
    getMock.mockResolvedValue(
      makeResponse({
        contentType: "application/json",
        body: { evidence_url: "https://cdn.example.com/old.png" },
      })
    );

    const result = await sellerApi.fetchHistoricalEvidence(7);

    expect(result).toEqual({
      kind: "external",
      url: "https://cdn.example.com/old.png",
    });
  });

  it("rejects schema-invalid JSON evidence with a reported INVALID_RESPONSE ApiError", async () => {
    const reports: ApiValidationReport[] = [];
    setApiValidationReporter((report) => reports.push(report));
    getMock.mockResolvedValue(
      makeResponse({
        contentType: "application/json",
        body: { evidence_url: 42 },
      })
    );

    const failure: unknown = await sellerApi
      .fetchHistoricalEvidence(7)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({
      message: "Invalid response from the server",
      status: 200,
      code: "INVALID_RESPONSE",
    });
    const apiError = failure as ApiError;
    expect(apiError.issues?.length).toBeGreaterThan(0);
    expect(reports).toEqual([
      {
        code: "INVALID_RESPONSE",
        endpoint: "/api/v1/historical_sales/7/evidence",
        method: "GET",
        status: 200,
        issues: apiError.issues,
      },
    ]);
  });

  it("rejects malformed JSON evidence with a reported INVALID_RESPONSE ApiError", async () => {
    const reports: ApiValidationReport[] = [];
    setApiValidationReporter((report) => reports.push(report));
    getMock.mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => {
        throw new SyntaxError("Unexpected token");
      },
      blob: async () => null,
    });

    const failure: unknown = await sellerApi
      .fetchHistoricalEvidence(7)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({
      message: "Invalid response from the server",
      status: 200,
      code: "INVALID_RESPONSE",
      issues: [
        {
          code: "invalid_json",
          path: [],
          message: "Response body is not valid JSON",
        },
      ],
    });
    expect(reports).toEqual([
      {
        code: "INVALID_RESPONSE",
        endpoint: "/api/v1/historical_sales/7/evidence",
        method: "GET",
        status: 200,
        issues: [
          {
            code: "invalid_json",
            path: [],
            message: "Response body is not valid JSON",
          },
        ],
      },
    ]);
  });

  it("reports no evidence on 404", async () => {
    getMock.mockResolvedValue(
      makeResponse({ status: 404, body: { error: "sin evidencia" } })
    );

    await expect(sellerApi.fetchHistoricalEvidence(7)).resolves.toEqual({
      kind: "none",
    });
  });

  it("throws the backend error on other failures", async () => {
    getMock.mockResolvedValue(
      makeResponse({ status: 403, body: { error: "No autorizado" } })
    );

    await expect(sellerApi.fetchHistoricalEvidence(7)).rejects.toMatchObject({
      message: "No autorizado",
      status: 403,
    });
  });

  it("downloads the evidence with the download flag", async () => {
    const blob = new Blob(["bytes"], { type: "application/pdf" });
    getMock.mockResolvedValue(blob);

    await expect(sellerApi.downloadHistoricalEvidence(7)).resolves.toBe(blob);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/historical_sales/7/evidence?download=1",
      { responseType: "blob" }
    );
  });

  it("builds the download file name from the path or content type", () => {
    expect(evidenceFileName(7, "evidence/2026/11/a3f8.png")).toBe(
      "respaldo-7.png"
    );
    expect(evidenceFileName(7, "", "application/pdf")).toBe("respaldo-7.pdf");
    expect(evidenceFileName(7, "", "image/jpeg;charset=utf-8")).toBe(
      "respaldo-7.jpg"
    );
    expect(evidenceFileName(7, "", "")).toBe("respaldo-7.bin");
  });
});

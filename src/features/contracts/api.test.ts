import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { apiClient } from "../../lib/apiClient";
import { contractsApi } from "./api";
import {
  contractAssignmentsSchema,
  contractDeleteSchema,
  contractListSchema,
  contractMutationSchema,
  contractResponseSchema,
  contractStatsSchema,
  identityDocumentUploadSchema,
  identityDocumentsResponseSchema,
  moratoryUpdateSchema,
  paymentMutationSchema,
  reassignResponseSchema,
} from "./schemas";

describe("contractsApi identity documents", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
    vi.mocked(apiClient.get).mockResolvedValue({});
  });

  it("lists the identity documents of a contract by GUID", async () => {
    await contractsApi.listIdentityDocuments("guid-9");

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/contracts/guid-9/identity_documents",
      { schema: identityDocumentsResponseSchema }
    );
  });

  it("uploads an identity document for a person with its kind", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({});
    const file = new File(["x"], "dni.png", { type: "image/png" });

    await contractsApi.uploadIdentityDocumentForUser(7, "dni", file);

    const [url, rawBody, options] = vi.mocked(apiClient.post).mock.calls[0]!;
    expect(url).toBe("/api/v1/users/7/identity_documents");
    expect(rawBody).toBeInstanceOf(FormData);
    expect(options).toEqual({ schema: identityDocumentUploadSchema });
    if (!(rawBody instanceof FormData)) throw new Error("expected FormData body");
    const body = rawBody;
    expect(body.get("kind")).toBe("dni");
    expect(body.get("file")).toBe(file);
  });

  it("uploads an identity document through a contract in scope", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({});
    const file = new File(["x"], "rtn.png", { type: "image/png" });

    await contractsApi.uploadIdentityDocumentForContract("guid-9", "rtn", file);

    const [url, rawBody, options] = vi.mocked(apiClient.post).mock.calls[0]!;
    expect(url).toBe("/api/v1/contracts/guid-9/identity_documents");
    expect(rawBody).toBeInstanceOf(FormData);
    expect(options).toEqual({ schema: identityDocumentUploadSchema });
    if (!(rawBody instanceof FormData)) throw new Error("expected FormData body");
    const body = rawBody;
    expect(body.get("kind")).toBe("rtn");
    expect(body.get("file")).toBe(file);
  });

  it("fetches a content or preview URL as a blob", async () => {
    await contractsApi.fetchIdentityDocumentBlob(
      "/api/v1/identity_documents/3/preview"
    );

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/identity_documents/3/preview",
      { responseType: "blob" }
    );
  });
});

describe("contractsApi conditions adjustment", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
    vi.mocked(apiClient.patch).mockResolvedValue({});
  });

  it("sends the negotiated price and prima percentage by contract GUID", async () => {
    await contractsApi.updateContractConditions("guid-9", {
      lot_price: 400000,
      down_payment_percent: 50,
    });

    expect(apiClient.patch).toHaveBeenCalledWith(
      "/api/v1/contracts/guid-9/conditions",
      { lot_price: 400000, down_payment_percent: 50 },
      { schema: contractMutationSchema }
    );
  });
});

describe("contractsApi report downloads", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.get).mockResolvedValue(new Blob(["pdf"]));
  });

  it("downloads the customer record as a blob", async () => {
    await contractsApi.downloadCustomerRecord(16);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/reports/customer_record_pdf",
      { params: { contract_id: 16 }, responseType: "blob" }
    );
  });

  it("downloads a named contract document as a blob", async () => {
    await contractsApi.downloadDocument("user_promise_contract_pdf", {
      contract_id: 16,
      user_id: 7,
    });

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/reports/user_promise_contract_pdf",
      {
        params: { contract_id: 16, user_id: 7 },
        responseType: "blob",
      }
    );
  });
});


describe("contractsApi response schemas", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
    vi.mocked(apiClient.patch).mockReset();
    vi.mocked(apiClient.delete).mockReset();
    vi.mocked(apiClient.get).mockResolvedValue({});
    vi.mocked(apiClient.post).mockResolvedValue({});
    vi.mocked(apiClient.patch).mockResolvedValue({});
    vi.mocked(apiClient.delete).mockResolvedValue({});
  });

  it("passes the list schema with the list query params", async () => {
    await contractsApi.list({ page: 2, status: "approved" });

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/contracts", {
      params: { page: 2, status: "approved" },
      schema: contractListSchema,
    });
  });

  it("passes the contract schema for detail-by-guid and nested details", async () => {
    await contractsApi.getByGuid("guid-9");
    await contractsApi.getDetails(1, 2, 16);

    expect(apiClient.get).toHaveBeenNthCalledWith(
      1,
      "/api/v1/contracts/guid-9",
      { schema: contractResponseSchema }
    );
    expect(apiClient.get).toHaveBeenNthCalledWith(
      2,
      "/api/v1/projects/1/lots/2/contracts/16",
      { schema: contractResponseSchema }
    );
  });

  it("passes the stats schema with filtered params", async () => {
    await contractsApi.getStats({ sellerId: "7", projectId: undefined });

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/contracts/stats", {
      params: { sellerId: "7" },
      schema: contractStatsSchema,
    });
  });

  it("passes the assignments and reassignment schemas", async () => {
    await contractsApi.listAssignments("guid-9");
    await contractsApi.reassign("guid-9", { mode: "seller", seller_id: 7 });

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/contracts/guid-9/assignments",
      { schema: contractAssignmentsSchema }
    );
    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/contracts/guid-9/assignments",
      { mode: "seller", seller_id: 7 },
      { schema: reassignResponseSchema }
    );
  });

  it("validates contract mutations and deletes", async () => {
    await contractsApi.sendReminder("guid-9");
    await contractsApi.update(1, 2, 16, { contract: { note: "n" } });
    await contractsApi.updateNotes(1, 2, 16, "n");
    await contractsApi.approve(1, 2, 16, {});
    await contractsApi.reject(1, 2, 16, "reason");
    await contractsApi.cancel(1, 2, 16, "note");
    await contractsApi.repairSchedule(1, 2, 16);
    await contractsApi.delete(1, 2, 16);

    const mutationOptions = { schema: contractMutationSchema };
    const contractOptions = {
      invalidate: ["/api/v1/projects", "/api/v1/contracts"],
      schema: contractMutationSchema,
    };
    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      "/api/v1/contracts/guid-9/reminder",
      {},
      mutationOptions
    );
    expect(apiClient.patch).toHaveBeenNthCalledWith(
      1,
      "/api/v1/projects/1/lots/2/contracts/16",
      { contract: { note: "n" } },
      contractOptions
    );
    expect(apiClient.patch).toHaveBeenNthCalledWith(
      2,
      "/api/v1/projects/1/lots/2/contracts/16",
      { contract: { note: "n" } },
      contractOptions
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      "/api/v1/projects/1/lots/2/contracts/16/approve",
      {},
      contractOptions
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      3,
      "/api/v1/projects/1/lots/2/contracts/16/reject",
      { reason: "reason" },
      contractOptions
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      4,
      "/api/v1/projects/1/lots/2/contracts/16/cancel",
      { note: "note" },
      contractOptions
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      5,
      "/api/v1/projects/1/lots/2/contracts/16/schedule/repair",
      {},
      contractOptions
    );
    expect(apiClient.delete).toHaveBeenCalledWith(
      "/api/v1/projects/1/lots/2/contracts/16",
      {
        invalidate: ["/api/v1/projects", "/api/v1/contracts"],
        schema: contractDeleteSchema,
      }
    );
  });

  it("validates payment mutations and moratory updates", async () => {
    await contractsApi.undoPayment(5);
    await contractsApi.approvePayment(5, { amount: 100 });
    await contractsApi.capitalRepayment(1, 2, 16, 500);
    await contractsApi.updateMoratory(5, 25);

    const paymentOptions = {
      invalidate: ["/api/v1/payments", "/api/v1/contracts"],
      schema: paymentMutationSchema,
    };
    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      "/api/v1/payments/5/undo",
      undefined,
      paymentOptions
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      "/api/v1/payments/5/approve",
      { amount: 100 },
      paymentOptions
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      3,
      "/api/v1/projects/1/lots/2/contracts/16/capital_repayment",
      { capital_repayment_amount: 500 },
      {
        invalidate: [
          "/api/v1/projects",
          "/api/v1/contracts",
          "/api/v1/payments",
        ],
        schema: paymentMutationSchema,
      }
    );
    expect(apiClient.patch).toHaveBeenCalledWith(
      "/api/v1/payments/5/moratory",
      { moratory_amount: 25 },
      {
        invalidate: ["/api/v1/payments", "/api/v1/contracts"],
        schema: moratoryUpdateSchema,
      }
    );
  });

  it("keeps blob downloads without a schema", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(new Blob(["pdf"]));

    await contractsApi.downloadPdf(16);
    await contractsApi.downloadCustomerRecord(16);
    await contractsApi.downloadDocument("user_promise_contract_pdf", { contract_id: 16 });
    await contractsApi.fetchIdentityDocumentBlob("/api/v1/identity_documents/3/preview");

    for (const call of vi.mocked(apiClient.get).mock.calls) {
      expect(call[1]).toMatchObject({ responseType: "blob" });
      expect(call[1]).not.toHaveProperty("schema");
    }
  });
});

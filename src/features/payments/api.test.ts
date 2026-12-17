import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/apiClient";
import { paymentsApi } from "./api";
import {
    paymentListResponseSchema,
    paymentMutationResponseSchema,
    paymentStatsSchema,
} from "./schemas";

const mockedApiClient = vi.mocked(apiClient, true);

vi.mock("@/lib/apiClient", () => ({
    apiClient: {
        get: vi.fn(),
        post: vi.fn(),
    },
}));

describe("paymentsApi", () => {
    beforeEach(() => {
        vi.mocked(mockedApiClient.get).mockReset();
        vi.mocked(mockedApiClient.post).mockReset();
        vi.mocked(mockedApiClient.get).mockResolvedValue({});
        vi.mocked(mockedApiClient.post).mockResolvedValue({});
    });

    it("passes the list schema with query params", async () => {
        await paymentsApi.list({ status: "pending", page: 2 });

        expect(mockedApiClient.get).toHaveBeenCalledWith("/api/v1/payments", {
            params: { status: "pending", page: 2 },
            schema: paymentListResponseSchema,
        });
    });

    it("passes the stats schema", async () => {
        await paymentsApi.getStats();

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/payments/stats",
            { schema: paymentStatsSchema }
        );
    });

    it("passes the mutation schema and invalidations when approving", async () => {
        await paymentsApi.approve(11, { paid_amount: 95000 });

        expect(mockedApiClient.post).toHaveBeenCalledWith(
            "/api/v1/payments/11/approve",
            { paid_amount: 95000 },
            {
                invalidate: ["/api/v1/payments", "/api/v1/contracts"],
                schema: paymentMutationResponseSchema,
            }
        );
    });

    it("passes the mutation schema and invalidations when rejecting", async () => {
        await paymentsApi.reject(12, { reason: "invalid receipt" });

        expect(mockedApiClient.post).toHaveBeenCalledWith(
            "/api/v1/payments/12/reject",
            { reason: "invalid receipt" },
            {
                invalidate: ["/api/v1/payments", "/api/v1/contracts"],
                schema: paymentMutationResponseSchema,
            }
        );
    });

    it("passes the mutation schema for a receipt upload but keeps FormData", async () => {
        const formData = new FormData();
        await paymentsApi.uploadReceipt(13, formData);

        expect(mockedApiClient.post).toHaveBeenCalledWith(
            "/api/v1/payments/13/upload_receipt",
            formData,
            {
                invalidate: ["/api/v1/payments", "/api/v1/contracts"],
                schema: paymentMutationResponseSchema,
            }
        );
    });

    it("keeps the receipt download raw without a schema", async () => {
        await paymentsApi.downloadReceipt(13);

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/payments/13/download_receipt",
            { responseType: "blob" }
        );
    });
});

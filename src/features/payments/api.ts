import { apiClient } from "../../lib/apiClient";
import {
    paymentListResponseSchema,
    paymentMutationResponseSchema,
    paymentStatsSchema,
} from "./schemas";
import type {
    PaymentId,
    PaymentListParams,
    PaymentListResponse,
    PaymentMutationResponse,
    PaymentStats,
} from "./types";

export const paymentsApi = {
    list: (params: PaymentListParams): Promise<PaymentListResponse> =>
        apiClient.get("/api/v1/payments", { params, schema: paymentListResponseSchema }),
    getStats: (): Promise<PaymentStats> =>
        apiClient.get("/api/v1/payments/stats", { schema: paymentStatsSchema }),
    // Approvals and receipts move contract schedule/payment state, so both
    // resource prefixes are cleared.
    approve: (id: PaymentId, body: Record<string, unknown>): Promise<PaymentMutationResponse> =>
        apiClient.post(`/api/v1/payments/${id}/approve`, body, {
            invalidate: ["/api/v1/payments", "/api/v1/contracts"],
            schema: paymentMutationResponseSchema,
        }),
    reject: (id: PaymentId, body: Record<string, unknown>): Promise<PaymentMutationResponse> =>
        apiClient.post(`/api/v1/payments/${id}/reject`, body, {
            invalidate: ["/api/v1/payments", "/api/v1/contracts"],
            schema: paymentMutationResponseSchema,
        }),
    downloadReceipt: (id: PaymentId): Promise<Blob> =>
        apiClient.get<Blob>(`/api/v1/payments/${id}/download_receipt`, { responseType: "blob" }),
    uploadReceipt: (id: PaymentId, formData: FormData): Promise<PaymentMutationResponse> =>
        apiClient.post(`/api/v1/payments/${id}/upload_receipt`, formData, {
            invalidate: ["/api/v1/payments", "/api/v1/contracts"],
            schema: paymentMutationResponseSchema,
        }),
};

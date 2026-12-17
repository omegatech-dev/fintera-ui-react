import { apiClient, type RequestBody } from "../../lib/apiClient";
import {
    clientsPortfolioResponseSchema,
    messageResponseSchema,
    reassignClientsResponseSchema,
    userContractsResponseSchema,
    userListResponseSchema,
    userPaymentsResponseSchema,
    userResponseSchema,
    userStatsSchema,
    userSummarySchema,
    verifyRecoveryCodeResponseSchema,
} from "./schemas";
import type { QueryParams, UserId } from "./types";

export const usersApi = {
    getStats: () =>
        apiClient.get("/api/v1/users/stats", { schema: userStatsSchema }),
    list: (params: QueryParams = {}) => {
        const query = new URLSearchParams(
            Object.entries(params)
                .filter(([, value]) => value !== undefined && value !== null)
                .map(([key, value]) => [key, String(value)])
        ).toString();
        return apiClient.get(`/api/v1/users?${query}`, {
            schema: userListResponseSchema,
        });
    },
    // Callers already narrow the user payload themselves; keep the historical
    // unknown return type while the schema validates the response at runtime.
    get: (id: UserId): Promise<unknown> =>
        apiClient.get(`/api/v1/users/${id}`, { schema: userResponseSchema }),
    create: (data: RequestBody) =>
        apiClient.post("/api/v1/users", data, { schema: userResponseSchema }),
    update: (id: UserId, data: RequestBody) =>
        apiClient.put(`/api/v1/users/${id}`, data, {
            schema: userResponseSchema,
        }),
    delete: (id: UserId) =>
        apiClient.delete(`/api/v1/users/${id}`, {
            schema: messageResponseSchema,
        }),
    uploadPicture: (id: UserId, formData: FormData) =>
        apiClient.post(`/api/v1/users/${id}/picture`, formData, {
            schema: userResponseSchema,
        }),
    toggleStatus: (id: UserId) =>
        apiClient.put(`/api/v1/users/${id}/toggle_status`, undefined, {
            schema: userResponseSchema,
        }),
    resendConfirmation: (id: UserId) =>
        apiClient.post(`/api/v1/users/${id}/resend_confirmation`, undefined, {
            schema: messageResponseSchema,
        }),
    getSummary: (id: UserId) =>
        apiClient.get(`/api/v1/users/${id}/summary`, {
            schema: userSummarySchema,
        }),
    getContracts: (id: UserId) =>
        apiClient.get(`/api/v1/users/${id}/contracts`, {
            schema: userContractsResponseSchema,
        }),
    // Portfolio listing. Without sellerId it asks for every seller's clients.
    listClients: ({ sellerId, ...params }: QueryParams & { sellerId?: UserId | null } = {}) => {
        const query = new URLSearchParams(
            Object.entries(params)
                .filter(([, value]) => value !== undefined && value !== "")
                .map(([key, value]) => [key, String(value)])
        ).toString();
        const path = sellerId
            ? `/api/v1/users/${sellerId}/clients`
            : "/api/v1/users/clients";
        return apiClient.get(`${path}${query ? `?${query}` : ""}`, {
            schema: clientsPortfolioResponseSchema,
        });
    },
    getClients: (id: UserId, params: QueryParams = {}) => {
        const query = new URLSearchParams(
            Object.entries(params)
                .filter(([, value]) => value !== undefined && value !== null)
                .map(([key, value]) => [key, String(value)])
        ).toString();
        return apiClient.get(
            `/api/v1/users/${id}/clients${query ? `?${query}` : ""}`,
            { schema: clientsPortfolioResponseSchema }
        );
    },
    reassignClients: (id: UserId, data: RequestBody) =>
        apiClient.post(`/api/v1/users/${id}/clients/reassign`, data, {
            schema: reassignClientsResponseSchema,
        }),
    getPayments: (id: UserId) =>
        apiClient.get(`/api/v1/users/${id}/payments`, {
            schema: userPaymentsResponseSchema,
        }),
    changePassword: (id: UserId, data: RequestBody) =>
        apiClient.patch(`/api/v1/users/${id}/change_password`, data, {
            schema: messageResponseSchema,
        }),
    sendRecoveryCode: (email: string) =>
        apiClient.post(
            "/api/v1/users/send_recovery_code",
            { email },
            { schema: messageResponseSchema }
        ),
    verifyRecoveryCode: (email: string, code: string) =>
        apiClient.post(
            "/api/v1/users/verify_recovery_code",
            { email, code },
            { schema: verifyRecoveryCodeResponseSchema }
        ),
    updatePasswordWithCode: (data: RequestBody) =>
        apiClient.post("/api/v1/users/update_password_with_code", data, {
            schema: messageResponseSchema,
        }),
};

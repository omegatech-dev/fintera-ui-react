import { apiClient } from "../../lib/apiClient";
import type { IdentityDocumentsListing } from "./types";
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
    type PaymentMutationData,
} from "./schemas";

export type {
    ContractStatsData,
    PaymentMutationData,
} from "./schemas";

/** Identifier as it appears in API payloads and route params. */
export type Id = string | number;

interface ContractListParams {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    sellerId?: string;
    projectId?: string;
    lotId?: string;
    [key: string]: unknown;
}

interface ContractStatsParams {
    projectId?: string;
    sellerId?: string;
    [key: string]: unknown;
}

export interface ReassignPayload {
    mode?: string;
    seller_id?: number;
    accept?: boolean;
    exclude_current?: boolean;
    [key: string]: unknown;
}

export interface UpdateContractConditionsPayload {
    negotiatedPrice?: number;
    primaPercentage?: number;
    lot_price?: number;
    down_payment_percent?: number;
    reserve_amount?: number;
    payment_term?: number;
    [key: string]: unknown;
}

interface UpdateContractData {
    contract?: {
        note?: string;
        [key: string]: unknown;
    };
    [key: string]: unknown;
}

interface ApprovePayload {
    [key: string]: unknown;
}

interface ApprovePaymentData {
    [key: string]: unknown;
}

// Lifecycle writes are addressed through nested project routes, so they must
// explicitly invalidate both the project tree and contract reads.
const CONTRACT_INVALIDATION = ["/api/v1/projects", "/api/v1/contracts"];
// Payment writes also change the contract's schedule and totals.
const PAYMENT_INVALIDATION = ["/api/v1/payments", "/api/v1/contracts"];

export const contractsApi = {
    list: (params: ContractListParams = {}) => apiClient.get('/api/v1/contracts', { params, schema: contractListSchema }),
    getByGuid: (guid: string | undefined) => apiClient.get(`/api/v1/contracts/${guid}`, { schema: contractResponseSchema }),
    getStats: (params: ContractStatsParams = {}) => {
        const query = Object.fromEntries(
            Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
        );
        return apiClient.get('/api/v1/contracts/stats', { params: query, schema: contractStatsSchema });
    },
    downloadPdf: (contractId: Id) => apiClient.get<Blob>('/api/v1/reports/user_promise_contract_pdf', { params: { contract_id: contractId }, responseType: 'blob' }),
    downloadCustomerRecord: (contractId: Id) => apiClient.get<Blob>('/api/v1/reports/customer_record_pdf', { params: { contract_id: contractId }, responseType: 'blob' }),
    downloadDocument: (documentName: string, params: Record<string, unknown> = {}) => apiClient.get<Blob>(`/api/v1/reports/${documentName}`, { params, responseType: 'blob' }),
    sendReminder: async (guid: string | undefined): Promise<void> => {
        await apiClient.post(`/api/v1/contracts/${guid}/reminder`, {}, { schema: contractMutationSchema });
    },

    // Identity documents of the applicant: the DNI and the RTN slots plus the
    // contract attachments exposed as read-only legacy entries.
    listIdentityDocuments: (guid: string | undefined): Promise<{ identity_documents?: IdentityDocumentsListing | null }> =>
        apiClient.get(`/api/v1/contracts/${guid}/identity_documents`, { schema: identityDocumentsResponseSchema }),
    // The listing returns relative content/preview URLs; apiClient prefixes the
    // API origin and returns the bytes as a blob.
    fetchIdentityDocumentBlob: (relativeUrl: string) => apiClient.get<Blob>(relativeUrl, { responseType: 'blob' }),
    // Store or replace one kind of the applicant's identity documents. Admins
    // address the person directly; sellers go through a contract in scope.
    uploadIdentityDocumentForUser: (userId: Id, kind: string, file: File) => {
        const formData = new FormData();
        formData.append("kind", kind);
        formData.append("file", file);
        return apiClient.post(`/api/v1/users/${userId}/identity_documents`, formData, { schema: identityDocumentUploadSchema });
    },
    uploadIdentityDocumentForContract: (guid: string | undefined, kind: string, file: File) => {
        const formData = new FormData();
        formData.append("kind", kind);
        formData.append("file", file);
        return apiClient.post(`/api/v1/contracts/${guid}/identity_documents`, formData, { schema: identityDocumentUploadSchema });
    },

    getDetails: (projectId: Id, lotId: Id, contractId: Id) =>
        apiClient.get(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}`, { schema: contractResponseSchema }),

    listAssignments: (guid: string | undefined) => apiClient.get(`/api/v1/contracts/${guid}/assignments`, { schema: contractAssignmentsSchema }),
    reassign: (guid: string | undefined, payload: ReassignPayload) => apiClient.post(`/api/v1/contracts/${guid}/assignments`, payload, { schema: reassignResponseSchema }),

    // Recalculates the negotiated price and prima and regenerates the unpaid
    // schedule rows; the API keeps paid rows and writes the audit entry.
    updateContractConditions: (guid: string | undefined, payload: UpdateContractConditionsPayload) =>
        apiClient.patch(`/api/v1/contracts/${guid}/conditions`, payload, { schema: contractMutationSchema }),

    update: (projectId: Id, lotId: Id, contractId: Id, data: UpdateContractData) =>
        apiClient.patch(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}`, data, {
            invalidate: CONTRACT_INVALIDATION,
            schema: contractMutationSchema,
        }),

    updateNotes: (projectId: Id, lotId: Id, contractId: Id, notes: string) =>
        apiClient.patch(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}`, {
            contract: { note: notes }
        }, {
            invalidate: CONTRACT_INVALIDATION,
            schema: contractMutationSchema,
        }),

    delete: (projectId: Id, lotId: Id, contractId: Id) => apiClient.delete(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}`, {
        invalidate: CONTRACT_INVALIDATION,
        schema: contractDeleteSchema,
    }),
    approve: (projectId: Id, lotId: Id, contractId: Id, payload: ApprovePayload = {}) => apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}/approve`, payload, {
        invalidate: CONTRACT_INVALIDATION,
        schema: contractMutationSchema,
    }),
    reject: (projectId: Id, lotId: Id, contractId: Id, reason: string) => apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}/reject`, { reason }, {
        invalidate: CONTRACT_INVALIDATION,
        schema: contractMutationSchema,
    }),
    cancel: (projectId: Id, lotId: Id, contractId: Id, note: string) => apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}/cancel`, { note }, {
        invalidate: CONTRACT_INVALIDATION,
        schema: contractMutationSchema,
    }),

    // Rebuilds the missing schedule rows of an approved contract; the API is
    // idempotent and keeps the existing reservation payment.
    repairSchedule: (projectId: Id, lotId: Id, contractId: Id) =>
        apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}/schedule/repair`, {}, {
            invalidate: CONTRACT_INVALIDATION,
            schema: contractMutationSchema,
        }),

    undoPayment: (paymentId: Id) => apiClient.post(`/api/v1/payments/${paymentId}/undo`, undefined, {
        invalidate: PAYMENT_INVALIDATION,
        schema: paymentMutationSchema,
    }),

    approvePayment: (paymentId: Id, data: ApprovePaymentData): Promise<PaymentMutationData> => apiClient.post(`/api/v1/payments/${paymentId}/approve`, data, {
        invalidate: PAYMENT_INVALIDATION,
        schema: paymentMutationSchema,
    }),

    // Adjusts the moratory interest amount of one schedule row.
    updateMoratory: (paymentId: Id, amount: number) =>
        apiClient.patch(`/api/v1/payments/${paymentId}/moratory`, { moratory_amount: amount }, {
            invalidate: PAYMENT_INVALIDATION,
            schema: moratoryUpdateSchema,
        }),

    capitalRepayment: (projectId: Id, lotId: Id, contractId: Id, amount: number): Promise<PaymentMutationData> =>
        apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/contracts/${contractId}/capital_repayment`, { capital_repayment_amount: amount }, {
            invalidate: [...CONTRACT_INVALIDATION, "/api/v1/payments"],
            schema: paymentMutationSchema,
        }),
};

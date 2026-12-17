import { apiClient, type RequestOptions } from "../../lib/apiClient";
import {
    createContractResponseSchema,
    deleteResponseSchema,
    drawingMutationResponseSchema,
    drawingsResponseSchema,
    financingPreviewSchema,
    importResultSchema,
    lotGetResponseSchema,
    lotListResponseSchema,
    lotMutationResponseSchema,
    paymentInstructionMutationResponseSchema,
    paymentInstructionsResponseSchema,
    photoMutationResponseSchema,
    projectGetResponseSchema,
    projectListResponseSchema,
    projectPhotosResponseSchema,
    type CreateContractResponse,
    type DrawingsResponse,
    type ImportResult,
    type LotGetResponse,
    type LotListResponse,
    type PaymentInstructionsResponse,
    type ProjectGetResponse,
    type ProjectListResponse,
    type ProjectPhotosResponse,
} from "./schemas";

export type {
    CreateContractResponse,
    DrawingsResponse,
    ImportResult,
    LotGetResponse,
    LotListResponse,
    PaginationMeta,
    PaymentInstruction,
    PaymentInstructionsResponse,
    Project,
    ProjectDrawing,
    ProjectGetResponse,
    ProjectListResponse,
    ProjectLot,
    ProjectPhotosResponse,
} from "./schemas";

// Public pricing preview used by the reservation wizard. 400 responses carry
// the pricing error codes (e.g. DOWN_PAYMENT_BELOW_MINIMUM) plus min/max
// details, exposed through apiClient's `code` and `body` fields.
export type FinancingPreviewParams = Record<string, string | number | boolean | undefined>;

export const financingPreviewAPI = {
    preview: (
        params: FinancingPreviewParams,
        options: Omit<RequestOptions, "params" | "schema" | "responseType"> = {}
    ) =>
        apiClient.get("/api/v1/public/financing/preview", {
            ...options,
            params,
            schema: financingPreviewSchema,
        }),
};

// Project-level API types
export type ListParams = {
    page?: number;
    per_page?: number;
    search_term?: string;
    sort?: string;
    is_published?: string;
    guid?: string;
};

export type GetProjectId = string | number;

type ProjectInput = {
    name: string;
    guid?: string;
    code?: string | null;
    project_type?: string;
    address?: string;
    city?: string | null;
    measurement_unit?: string;
    price_per_square_unit?: number | string;
    delivery_date?: string | null;
    description?: string;
    lot_count?: number;
    interest_rate?: number;
    commission_rate_direct?: number;
    commission_rate_bank?: number;
    commission_rate_cash?: number;
    direct_financing_markup_percent?: number;
};

export type CreateProjectData = { project: ProjectInput };
export type UpdateProjectData = { project: ProjectInput };

export type ListLotsParams = {
    page?: number;
    per_page?: number;
    search_term?: string;
    status?: string;
    sort?: string;
    [key: string]: string | number | boolean | undefined;
};

type LotInput = {
    name: string;
    guid?: string;
    length?: number;
    width?: number;
    measurement_unit?: string;
    address?: string;
    registration_number?: string;
    note?: string;
    north?: string;
    east?: string;
    west?: string;
    south?: string;
    price?: number;
    area?: number;
    override_price?: number | null;
    override_area?: number | null;
};

export type CreateLotData = { lot: LotInput };
export type UpdateLotData = { lot: LotInput };

export type CreateContractData = FormData | Record<string, unknown>;

// Project media
export type UploadDrawingData = FormData;

export type UpdateDrawingData = {
    [key: string]: unknown;
};

export type UploadProjectPhotoData = FormData;

export type UpdateProjectPhotoData = {
    [key: string]: unknown;
};

export type UploadLotPhotoData = FormData;

export type UpdateLotPhotoData = {
    [key: string]: unknown;
};

// Project payment instructions (bank accounts)
type PaymentInstructionInput = {
    bank_name: string;
    beneficiary_name: string;
    account_number: string;
    account_type: string;
    currency: string;
    is_default?: boolean;
    notes?: string;
    position?: number;
};

export type CreatePaymentInstructionData = Partial<PaymentInstructionInput>;
export type UpdatePaymentInstructionData = Partial<PaymentInstructionInput>;

const toQueryString = (params: Record<string, unknown>): string =>
    new URLSearchParams(
        Object.entries(params).reduce<Record<string, string>>((result, [key, value]) => {
            if (value !== undefined) result[key] = String(value);
            return result;
        }, {})
    ).toString();

// Media edits are addressed by global id, so they must explicitly reach the
// project detail reads cached under /api/v1/projects/:id/....
const DRAWING_INVALIDATION = ["/api/v1/drawings", "/api/v1/projects"];
const PROJECT_PHOTO_INVALIDATION = ["/api/v1/project-photos", "/api/v1/projects"];
const LOT_PHOTO_INVALIDATION = ["/api/v1/photos", "/api/v1/projects"];

export const projectsApi = {
    list: (params: ListParams | URLSearchParams): Promise<ProjectListResponse> => {
        const query = params instanceof URLSearchParams ? params.toString() : toQueryString(params);
        return apiClient.get(`/api/v1/projects?${query}`, {
            schema: projectListResponseSchema,
        });
    },
    get: (id: GetProjectId): Promise<ProjectGetResponse> =>
        apiClient.get(`/api/v1/projects/${id}`, { schema: projectGetResponseSchema }),
    create: (data: CreateProjectData): Promise<ProjectGetResponse> =>
        apiClient.post("/api/v1/projects", data, { schema: projectGetResponseSchema }),
    update: (id: GetProjectId, data: UpdateProjectData): Promise<ProjectGetResponse> =>
        apiClient.put(`/api/v1/projects/${id}`, data, { schema: projectGetResponseSchema }),
    delete: (id: GetProjectId) =>
        apiClient.delete(`/api/v1/projects/${id}`, { schema: deleteResponseSchema }),
    publish: (id: GetProjectId): Promise<ProjectGetResponse> =>
        apiClient.post(`/api/v1/projects/${id}/publish`, {}, { schema: projectGetResponseSchema }),
    unpublish: (id: GetProjectId): Promise<ProjectGetResponse> =>
        apiClient.post(`/api/v1/projects/${id}/unpublish`, {}, { schema: projectGetResponseSchema }),
    import: (formData: FormData): Promise<ImportResult> =>
        apiClient.post("/api/v1/projects/import", formData, { schema: importResultSchema }),

    createLot: (projectId: GetProjectId, data: CreateLotData) =>
        apiClient.post(`/api/v1/projects/${projectId}/lots`, data, {
            schema: lotMutationResponseSchema,
        }),
    listLots: (
        projectId: GetProjectId,
        params: ListLotsParams | URLSearchParams
    ): Promise<LotListResponse> => {
        const query = params instanceof URLSearchParams ? params.toString() : toQueryString(params);
        return apiClient.get(`/api/v1/projects/${projectId}/lots?${query}`, {
            schema: lotListResponseSchema,
        });
    },
    getLot: (projectId: GetProjectId, lotId: GetProjectId): Promise<LotGetResponse> =>
        apiClient.get(`/api/v1/projects/${projectId}/lots/${lotId}`, {
            schema: lotGetResponseSchema,
        }),
    updateLot: (projectId: GetProjectId, lotId: GetProjectId, data: UpdateLotData) =>
        apiClient.put(`/api/v1/projects/${projectId}/lots/${lotId}`, data, {
            schema: lotMutationResponseSchema,
        }),
    createContract: (
        projectId: GetProjectId,
        lotId: GetProjectId,
        data: CreateContractData
    ): Promise<CreateContractResponse> =>
        apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/contracts`, data, {
            invalidate: ["/api/v1/projects", "/api/v1/contracts"],
            schema: createContractResponseSchema,
        }),

    // Project media
    listDrawings: (projectId: GetProjectId): Promise<DrawingsResponse> =>
        apiClient.get(`/api/v1/projects/${projectId}/drawings`, {
            schema: drawingsResponseSchema,
        }),
    uploadDrawings: (projectId: GetProjectId, formData: UploadDrawingData): Promise<DrawingsResponse> =>
        apiClient.post(`/api/v1/projects/${projectId}/drawings`, formData, {
            schema: drawingsResponseSchema,
        }),
    updateDrawing: (drawingId: GetProjectId, data: UpdateDrawingData) =>
        apiClient.patch(`/api/v1/drawings/${drawingId}`, data, {
            invalidate: DRAWING_INVALIDATION,
            schema: drawingMutationResponseSchema,
        }),
    deleteDrawing: (drawingId: GetProjectId) =>
        apiClient.delete(`/api/v1/drawings/${drawingId}`, {
            invalidate: DRAWING_INVALIDATION,
            schema: deleteResponseSchema,
        }),

    listProjectPhotos: (projectId: GetProjectId): Promise<ProjectPhotosResponse> =>
        apiClient.get(`/api/v1/projects/${projectId}/photos`, {
            schema: projectPhotosResponseSchema,
        }),
    uploadProjectPhotos: (projectId: GetProjectId, formData: UploadProjectPhotoData) =>
        apiClient.post(`/api/v1/projects/${projectId}/photos`, formData, {
            schema: projectPhotosResponseSchema,
        }),
    updateProjectPhoto: (photoId: GetProjectId, data: UpdateProjectPhotoData) =>
        apiClient.patch(`/api/v1/project-photos/${photoId}`, data, {
            invalidate: PROJECT_PHOTO_INVALIDATION,
            schema: photoMutationResponseSchema,
        }),
    deleteProjectPhoto: (photoId: GetProjectId) =>
        apiClient.delete(`/api/v1/project-photos/${photoId}`, {
            invalidate: PROJECT_PHOTO_INVALIDATION,
            schema: deleteResponseSchema,
        }),

    listLotPhotos: (
        projectId: GetProjectId,
        lotId: GetProjectId
    ): Promise<ProjectPhotosResponse> =>
        apiClient.get(`/api/v1/projects/${projectId}/lots/${lotId}/photos`, {
            schema: projectPhotosResponseSchema,
        }),
    uploadLotPhotos: (
        projectId: GetProjectId,
        lotId: GetProjectId,
        formData: UploadLotPhotoData
    ) =>
        apiClient.post(`/api/v1/projects/${projectId}/lots/${lotId}/photos`, formData, {
            schema: projectPhotosResponseSchema,
        }),
    updateLotPhoto: (photoId: GetProjectId, data: UpdateLotPhotoData) =>
        apiClient.patch(`/api/v1/photos/${photoId}`, data, {
            invalidate: LOT_PHOTO_INVALIDATION,
            schema: photoMutationResponseSchema,
        }),
    deleteLotPhoto: (photoId: GetProjectId) =>
        apiClient.delete(`/api/v1/photos/${photoId}`, {
            invalidate: LOT_PHOTO_INVALIDATION,
            schema: deleteResponseSchema,
        }),

    // Project payment instructions (bank accounts)
    listPaymentInstructions: (projectId: GetProjectId): Promise<PaymentInstructionsResponse> =>
        apiClient.get(`/api/v1/projects/${projectId}/payment-instructions`, {
            schema: paymentInstructionsResponseSchema,
        }),
    getPublicPaymentInstructions: (projectGuid: string): Promise<PaymentInstructionsResponse> =>
        apiClient.get(`/api/v1/public/projects/${projectGuid}/payment-instructions`, {
            schema: paymentInstructionsResponseSchema,
        }),
    createPaymentInstruction: (projectId: GetProjectId, data: CreatePaymentInstructionData) =>
        apiClient.post(`/api/v1/projects/${projectId}/payment-instructions`, data, {
            schema: paymentInstructionMutationResponseSchema,
        }),
    updatePaymentInstruction: (
        projectId: GetProjectId,
        instructionId: GetProjectId,
        data: UpdatePaymentInstructionData
    ) =>
        apiClient.patch(
            `/api/v1/projects/${projectId}/payment-instructions/${instructionId}`,
            data,
            { schema: paymentInstructionMutationResponseSchema }
        ),
    deletePaymentInstruction: (projectId: GetProjectId, instructionId: GetProjectId) =>
        apiClient.delete(
            `/api/v1/projects/${projectId}/payment-instructions/${instructionId}`,
            { schema: deleteResponseSchema }
        ),
};

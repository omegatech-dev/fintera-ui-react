import { apiClient, ApiError } from "@/lib/apiClient";
import {
  INVALID_RESPONSE_CODE,
  reportApiValidation,
  toValidationIssues,
  type ApiValidationIssue,
} from "@/lib/apiValidation";
import {
  acceptAssignmentResponseSchema,
  commissionExceptionsResponseSchema,
  commissionRulesMutationResponseSchema,
  commissionRulesResponseSchema,
  contractsResponseSchema,
  deleteCommissionExceptionResponseSchema,
  evidenceUrlResponseSchema,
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
import type {
  ContractsResponse,
  SellerContract,
  SellerContractPagination,
} from "./schemas";

const API = "/api/v1";

type SellerPayload = Record<string, unknown>;
type ImportOptions = Record<string, string | number | boolean | null | undefined>;
type ApiFailure = Error & { status?: number };

const toImportFormData = (file: File, options: ImportOptions = {}) => {
  const formData = new FormData();
  formData.append("file", file);
  Object.entries(options).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    formData.append(key, typeof value === "boolean" || typeof value === "number" ? String(value) : value);
  });
  return formData;
};

const CONTENT_TYPE_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "application/pdf": "pdf",
};

const extensionFromEvidencePath = (path: string | null | undefined) => {
  const match = /\.([a-z0-9]+)(?:$|[?#])/i.exec(String(path || ""));
  return match?.[1] ? match[1].toLowerCase() : "";
};

export const evidenceFileName = (saleId: string | number, evidencePath: string | null | undefined, contentType = "") => {
  const type = (String(contentType || "").split(";")[0] ?? "").trim().toLowerCase();
  const extension =
    extensionFromEvidencePath(evidencePath) ||
    CONTENT_TYPE_EXTENSIONS[type] ||
    "bin";
  return `respaldo-${saleId}.${extension}`;
};

const evidenceEndpoint = (id: string | number, query = "") =>
  `${API}/historical_sales/${id}/evidence${query}`;

const INVALID_RESPONSE_MESSAGE = "Invalid response from the server";

interface SellerContractsPage {
  contracts: SellerContract[];
  pagination?: SellerContractPagination | null;
}

const normalizeContractsResponse = (
  response: ContractsResponse
): SellerContractsPage => {
  if (Array.isArray(response)) {
    return { contracts: response, pagination: null };
  }

  let contracts: SellerContract[] = [];
  if (Array.isArray(response.contracts)) {
    contracts = response.contracts;
  } else if (Array.isArray(response.data)) {
    contracts = response.data;
  } else if (response.data?.contracts) {
    contracts = response.data.contracts;
  }

  return { contracts, pagination: response.pagination ?? null };
};

const invalidEvidenceResponse = (
  id: string | number,
  status: number,
  issues: readonly ApiValidationIssue[]
): ApiError => {
  reportApiValidation({
    code: INVALID_RESPONSE_CODE,
    endpoint: evidenceEndpoint(id),
    method: "GET",
    status,
    issues,
  });
  return new ApiError({
    message: INVALID_RESPONSE_MESSAGE,
    status,
    code: INVALID_RESPONSE_CODE,
    issues,
  });
};

export const sellerApi = {
  contracts: async () => {
    const response = await apiClient.get("/api/v1/contracts?page=1&per_page=200", {
      schema: contractsResponseSchema,
    });
    return normalizeContractsResponse(response);
  },

  getReferral: () =>
    apiClient.get(`${API}/vendedor/referrals`, {
      schema: referralResponseSchema,
    }),
  getReferralReservations: (params?: Record<string, unknown>) =>
    apiClient.get(`${API}/vendedor/referrals/reservations`, {
      params,
      schema: referralReservationsResponseSchema,
    }),

  listSellers: ({ search }: { search?: string } = {}) =>
    apiClient.get(`${API}/sellers`, {
      params: { search },
      schema: sellersResponseSchema,
    }),
  listPendingAssignments: () =>
    apiClient.get(`${API}/assignments/pending`, {
      schema: pendingAssignmentsResponseSchema,
    }),
  acceptAssignment: (id: string | number) =>
    apiClient.post(`${API}/assignments/${id}/accept`, {}, {
      // Accepting also resolves the bell's pending list and notifications.
      invalidate: [`${API}/assignments`, `${API}/notifications`],
      schema: acceptAssignmentResponseSchema,
    }),

  overrideScore: (userId: string | number, { score, reason }: { score?: number | null; reason?: string | null } = {}) =>
    apiClient.patch(
      `${API}/users/${userId}/score`,
      { score, reason },
      { schema: overrideScoreResponseSchema }
    ),

  listHistoricalSales: (params?: Record<string, unknown>) =>
    apiClient.get(`${API}/historical_sales`, {
      params,
      schema: historicalSalesResponseSchema,
    }),
  getHistoricalSale: (id: string | number) =>
    apiClient.get(`${API}/historical_sales/${id}`, {
      schema: historicalSaleResponseSchema,
    }),
  createHistoricalSale: (payload: SellerPayload) =>
    apiClient.post(`${API}/historical_sales`, payload, {
      schema: historicalSaleResponseSchema,
    }),
  updateHistoricalSale: (id: string | number, payload: SellerPayload) =>
    apiClient.put(`${API}/historical_sales/${id}`, payload, {
      schema: historicalSaleResponseSchema,
    }),
  importHistoricalSales: (file: File, options: ImportOptions) =>
    apiClient.post(
      `${API}/historical_sales/import`,
      toImportFormData(file, options),
      { schema: historicalImportResponseSchema }
    ),
  uploadHistoricalEvidence: (id: string | number, file: File) =>
    apiClient.post(evidenceEndpoint(id), toImportFormData(file), {
      schema: historicalEvidenceUploadResponseSchema,
    }),
  fetchHistoricalEvidence: async (id: string | number) => {
    const response = await apiClient.get<Response>(evidenceEndpoint(id), {
      responseType: "response",
    });
    if (response.status === 404) return { kind: "none" };
    if (!response.ok) {
      let message = "Something went wrong";
      try {
        const data: unknown = await response.json();
        if (data && typeof data === "object") {
          const errorData = data as Record<string, unknown>;
          message = typeof errorData.error === "string" ? errorData.error : typeof errorData.message === "string" ? errorData.message : message;
        }
      } catch {
        // Keep the fallback message when the body is not JSON.
      }
      const error: ApiFailure = new Error(message);
      error.status = response.status;
      throw error;
    }
    const contentType = (
      response.headers?.get("content-type") || ""
    ).toLowerCase();
    if (contentType.includes("application/json")) {
      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw invalidEvidenceResponse(id, response.status, [
          {
            code: "invalid_json",
            path: [],
            message: "Response body is not valid JSON",
          },
        ]);
      }
      const parsed = evidenceUrlResponseSchema.safeParse(data);
      if (!parsed.success) {
        throw invalidEvidenceResponse(
          id,
          response.status,
          toValidationIssues(parsed.error.issues)
        );
      }
      return { kind: "external", url: parsed.data.evidence_url };
    }
    const blob = await response.blob();
    return {
      kind: "file",
      url: URL.createObjectURL(blob),
      contentType: blob.type || contentType,
    };
  },
  downloadHistoricalEvidence: (id: string | number) =>
    apiClient.get(evidenceEndpoint(id, "?download=1"), {
      responseType: "blob",
    }),
  validateHistoricalSale: (id: string | number) =>
    apiClient.post(`${API}/historical_sales/${id}/validate`, {}, {
      schema: historicalSaleMutationResponseSchema,
    }),
  rejectHistoricalSale: (id: string | number) =>
    apiClient.post(`${API}/historical_sales/${id}/reject`, {}, {
      schema: historicalSaleMutationResponseSchema,
    }),

  getCommissionRules: () =>
    apiClient.get(`${API}/commissions/rules`, {
      schema: commissionRulesResponseSchema,
    }),
  updateCommissionRules: (payload: SellerPayload) =>
    apiClient.put(`${API}/commissions/rules`, payload, {
      schema: commissionRulesMutationResponseSchema,
    }),
  listCommissionExceptions: () =>
    apiClient.get(`${API}/commissions/exceptions`, {
      schema: commissionExceptionsResponseSchema,
    }),
  upsertCommissionException: (payload: SellerPayload) =>
    apiClient.post(`${API}/commissions/exceptions`, payload, {
      schema: upsertCommissionExceptionResponseSchema,
    }),
  deleteCommissionException: (id: string | number) =>
    apiClient.delete(`${API}/commissions/exceptions/${id}`, {
      schema: deleteCommissionExceptionResponseSchema,
    }),
};

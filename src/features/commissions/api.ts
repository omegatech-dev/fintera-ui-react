import { apiClient } from "@/lib/apiClient";
import { projectsApi } from "@/features/projects/api";
import type { UpdateProjectData } from "@/features/projects/api";
import {
  commissionsReportSchema,
  markPaidResponseSchema,
  payoutPreviewSchema,
} from "./schemas";
import type {
  CommissionsReportResponse,
  PayoutPreview,
  PayoutResult,
} from "./types";

const periodQuery = (startDate: string | null | undefined, endDate: string | null | undefined) =>
  `?start_date=${encodeURIComponent(startDate || "")}&end_date=${encodeURIComponent(endDate || "")}`;

interface PageQueryOptions {
  page?: number;
  perPage?: number;
  sellerId?: string;
  search?: string;
  creditsPage?: number;
  creditsPerPage?: number;
}

const pageQuery = ({
  page,
  perPage,
  sellerId,
  search,
  creditsPage,
  creditsPerPage,
}: PageQueryOptions = {}) => {
  const params = new URLSearchParams();
  if (sellerId) params.set("seller_id", sellerId);
  if (search) params.set("search", search);
  if (page) params.set("page", String(page));
  if (perPage) params.set("per_page", String(perPage));
  if (creditsPage) params.set("credits_page", String(creditsPage));
  if (creditsPerPage) params.set("credits_per_page", String(creditsPerPage));
  const query = params.toString();
  return query ? `&${query}` : "";
};

export const commissionsApi = {
  list: (
    startDate: string | null | undefined,
    endDate: string | null | undefined,
    options?: PageQueryOptions
  ): Promise<CommissionsReportResponse> =>
    apiClient.get(
      `/api/v1/reports/commissions${periodQuery(startDate, endDate)}${pageQuery(options)}`,
      { schema: commissionsReportSchema }
    ),
  download: (
    startDate: string | null | undefined,
    endDate: string | null | undefined,
    format = "csv",
    { sellerId }: { sellerId?: string } = {}
  ): Promise<Blob> => {
    const seller = sellerId ? `&seller_id=${encodeURIComponent(sellerId)}` : "";
    return apiClient.get<Blob>(
      `/api/v1/reports/commissions_export${periodQuery(startDate, endDate)}${seller}&format=${format}`,
      {
        responseType: "blob",
      }
    );
  },
  markPaid: (contractGuid: string): Promise<{ payout?: PayoutResult }> =>
    apiClient.patch(
      `/api/v1/contracts/${contractGuid}/commission/pay`,
      undefined,
      { schema: markPaidResponseSchema }
    ),
  previewPayout: (contractGuid: string): Promise<PayoutPreview> =>
    apiClient.get(
      `/api/v1/contracts/${contractGuid}/commission/payout-preview`,
      { schema: payoutPreviewSchema }
    ),
  getProject: (projectId: string | number) => projectsApi.get(projectId),
  updateProject: (projectId: string | number, project: Record<string, unknown>) =>
    projectsApi.update(
      projectId,
      { project } as unknown as UpdateProjectData
    ),
};

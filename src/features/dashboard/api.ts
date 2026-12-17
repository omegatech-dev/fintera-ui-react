import { apiClient } from "../../lib/apiClient";
import { commissionsReportSchema } from "../commissions/schemas";
import type { CommissionsReportResponse } from "../commissions/types";
import type { SellerStats } from "./types";
import { sellerStatsSchema } from "./schemas";

export const dashboardApi = {
    getSellerStats: (month: number | string, year: number | string): Promise<SellerStats> =>
        apiClient.get(`/api/v1/dashboard/seller?month=${month}&year=${year}`, {
            schema: sellerStatsSchema,
        }),
    getCommissions: (startDate: string | null | undefined, endDate: string | null | undefined): Promise<CommissionsReportResponse> =>
        apiClient.get(`/api/v1/reports/commissions?start_date=${startDate}&end_date=${endDate}`, {
            schema: commissionsReportSchema,
        }),
    downloadCommissions: (startDate: string | null | undefined, endDate: string | null | undefined, format = 'csv'): Promise<Blob> =>
        apiClient.get<Blob>(`/api/v1/reports/commissions_export?start_date=${startDate}&end_date=${endDate}&format=${format}`, { responseType: "blob" }),
};

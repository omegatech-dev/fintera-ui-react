import { apiClient } from "../../lib/apiClient";
import type { AnalyticsQueryParams } from "./types";
import {
    analyticsOverviewSchema,
    distributionSchema,
    performanceListSchema,
    sellerPerformanceListSchema,
} from "./schemas";

type QueryParams = AnalyticsQueryParams;

const toQuery = (params: QueryParams) =>
    new URLSearchParams(
        Object.entries(params)
            .filter(([, value]) => value !== undefined)
            .map(([key, value]) => [key, String(value)])
    ).toString();

export const analyticsApi = {
    getOverview: (params: QueryParams) => {
        const query = toQuery(params);
        return apiClient.get(`/api/v1/analytics/overview?${query}`, {
            schema: analyticsOverviewSchema,
        });
    },
    getDistribution: (params: QueryParams) => {
        const query = toQuery(params);
        return apiClient.get(`/api/v1/analytics/distribution?${query}`, {
            schema: distributionSchema,
        });
    },
    getPerformance: (params: QueryParams) => {
        const query = toQuery(params);
        return apiClient.get(`/api/v1/analytics/performance?${query}`, {
            schema: performanceListSchema,
        });
    },
    getSellers: (params: QueryParams) => {
        const query = toQuery(params);
        return apiClient.get(`/api/v1/analytics/sellers?${query}`, {
            schema: sellerPerformanceListSchema,
        });
    },
    exportReport: (params: QueryParams) => {
        const query = toQuery(params);
        return apiClient.get<Blob>(`/api/v1/reports/operations_export?${query}`, { responseType: "blob" });
    }
};

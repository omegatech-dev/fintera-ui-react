import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/apiClient";
import { analyticsApi } from "./api";
import {
    analyticsOverviewSchema,
    distributionSchema,
    performanceListSchema,
    sellerPerformanceListSchema,
} from "./schemas";

const mockedApiClient = vi.mocked(apiClient, true);

vi.mock("@/lib/apiClient", () => ({
    apiClient: { get: vi.fn() },
}));

describe("analyticsApi", () => {
    beforeEach(() => {
        vi.mocked(mockedApiClient.get).mockReset();
        vi.mocked(mockedApiClient.get).mockResolvedValue({});
    });

    it("passes the overview schema and the query string", async () => {
        await analyticsApi.getOverview({
            project_id: 7,
            start_date: "2026-01-01",
            end_date: "2026-01-31",
            year: 2026,
        });

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/analytics/overview?project_id=7&start_date=2026-01-01&end_date=2026-01-31&year=2026",
            { schema: analyticsOverviewSchema }
        );
    });

    it("passes the distribution schema", async () => {
        await analyticsApi.getDistribution({ start_date: "2026-01-01" });

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/analytics/distribution?start_date=2026-01-01",
            { schema: distributionSchema }
        );
    });

    it("passes the performance list schema", async () => {
        await analyticsApi.getPerformance({ year: 2026 });

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/analytics/performance?year=2026",
            { schema: performanceListSchema }
        );
    });

    it("passes the seller performance list schema", async () => {
        await analyticsApi.getSellers({ year: 2026 });

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/analytics/sellers?year=2026",
            { schema: sellerPerformanceListSchema }
        );
    });

    it("keeps the blob export raw without a schema", async () => {
        await analyticsApi.exportReport({ year: 2026 });

        const [url, config] = vi.mocked(mockedApiClient.get).mock.calls[0]!;
        expect(url).toBe("/api/v1/reports/operations_export?year=2026");
        expect(config).toEqual({ responseType: "blob" });
    });
});

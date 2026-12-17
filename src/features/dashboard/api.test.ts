import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/apiClient";
import { commissionsReportSchema } from "../commissions/schemas";
import { dashboardApi } from "./api";
import { sellerStatsSchema } from "./schemas";

const mockedApiClient = vi.mocked(apiClient, true);

vi.mock("@/lib/apiClient", () => ({
    apiClient: { get: vi.fn() },
}));

describe("dashboardApi", () => {
    beforeEach(() => {
        vi.mocked(mockedApiClient.get).mockReset();
        vi.mocked(mockedApiClient.get).mockResolvedValue({});
    });

    it("passes the seller stats schema with month and year", async () => {
        await dashboardApi.getSellerStats(11, 2026);

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/dashboard/seller?month=11&year=2026",
            { schema: sellerStatsSchema }
        );
    });

    it("passes the commissions report schema", async () => {
        await dashboardApi.getCommissions("2026-11-01", "2026-11-30");

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/reports/commissions?start_date=2026-11-01&end_date=2026-11-30",
            { schema: commissionsReportSchema }
        );
    });

    it("keeps the commissions download raw without a schema", async () => {
        await dashboardApi.downloadCommissions(
            "2026-11-01",
            "2026-11-30",
            "xlsx"
        );

        expect(mockedApiClient.get).toHaveBeenCalledWith(
            "/api/v1/reports/commissions_export?start_date=2026-11-01&end_date=2026-11-30&format=xlsx",
            { responseType: "blob" }
        );
    });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

import { apiClient } from "../../lib/apiClient";
import { reportsApi } from "./reports";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("reportsApi", () => {
  it("downloads the user balance PDF as a raw blob without a schema", async () => {
    const blob = new Blob(["pdf"]);
    vi.mocked(apiClient.get).mockResolvedValueOnce(blob);

    const result = await reportsApi.downloadUserBalancePDF(7);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/reports/user_balance_pdf?user_id=7",
      { responseType: "blob" }
    );
    expect(result).toBe(blob);
  });

  it("downloads a formatted report as a raw blob without a schema", async () => {
    const blob = new Blob(["csv"]);
    vi.mocked(apiClient.get).mockResolvedValueOnce(blob);

    const result = await reportsApi.downloadReport(42, {
      start_date: "2026-01-01",
      ignored: undefined,
    });

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/reports/42?start_date=2026-01-01&ignored=undefined&format=csv",
      { responseType: "blob" }
    );
    expect(result).toBe(blob);
  });
});

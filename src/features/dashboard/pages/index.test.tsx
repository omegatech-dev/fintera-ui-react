import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter } from "react-router-dom";

import Home from "./index";
import AuthContext, { type AuthContextValue } from "@/contexts/AuthContext";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/features/payments/api", () => ({
  paymentsApi: {
    getStats: vi.fn(),
    list: vi.fn(),
  },
}));

vi.mock("@/features/contracts/api", () => ({
  contractsApi: {
    getStats: vi.fn(),
  },
}));

vi.mock("@/features/analytics/api", () => ({
  analyticsApi: {
    getOverview: vi.fn(),
  },
}));

vi.mock("@/features/audits/api", () => ({
  auditsApi: {
    list: vi.fn(),
  },
}));

vi.mock("@/contexts/LocaleContext", () => {
  const t = (key: string): string => key;
  return { useLocale: () => ({ t, locale: "en" }) };
});

const { paymentsApi } = await import("@/features/payments/api");
const { contractsApi } = await import("@/features/contracts/api");
const { analyticsApi } = await import("@/features/analytics/api");
const { auditsApi } = await import("@/features/audits/api");

const mockedPaymentsApi = vi.mocked(paymentsApi, true);
const mockedContractsApi = vi.mocked(contractsApi, true);
const mockedAnalyticsApi = vi.mocked(analyticsApi, true);
const mockedAuditsApi = vi.mocked(auditsApi, true);

const renderHome = (role: string) =>
  render(
    <AuthContext.Provider
      value={{ user: { id: 5, role } } as unknown as AuthContextValue}
    >
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
    pending_this_month: 0,
    collected_this_month: 0,
    total_overdue: 0,
    pending_count: 2,
  });
  vi.mocked(mockedPaymentsApi.list).mockResolvedValue({
    payments: [],
    pagination: { page: 1, per_page: 100, total: 0, total_pages: 1 },
  });
  vi.mocked(mockedContractsApi.getStats).mockResolvedValue({ pending: 1 });
  vi.mocked(mockedAnalyticsApi.getOverview).mockResolvedValue({
    total_revenue: 0,
    active_contracts: 0,
    reservations_count: 0,
    average_payment: null,
    revenue_trend: [],
    occupancy_rate: 80,
  });
  vi.mocked(mockedAuditsApi.list).mockResolvedValue({ audits: [] });
});

describe("Collaborator dashboard", () => {
  it("renders the action center without analytics or audit widgets", async () => {
    renderHome("collaborator");

    expect(await screen.findByText("dashboard.attentionTitle")).toBeInTheDocument();
    expect(screen.getByText("dashboard.cardPendingPayments")).toBeInTheDocument();
    expect(screen.queryByText("dashboard.occupancy")).not.toBeInTheDocument();
    expect(screen.queryByText("dashboard.recentActivity")).not.toBeInTheDocument();
    expect(mockedAnalyticsApi.getOverview).not.toHaveBeenCalled();
    expect(mockedAuditsApi.list).not.toHaveBeenCalled();
  });
});

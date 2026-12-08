import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter } from "react-router-dom";

import Home from "./index";
import AuthContext from "@/contexts/AuthContext";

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
  const t = (key) => key;
  return { useLocale: () => ({ t, locale: "en" }) };
});

const { paymentsApi } = await import("@/features/payments/api");
const { contractsApi } = await import("@/features/contracts/api");
const { analyticsApi } = await import("@/features/analytics/api");
const { auditsApi } = await import("@/features/audits/api");

const renderHome = (role) =>
  render(
    <AuthContext.Provider value={{ user: { id: 5, role } }}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  paymentsApi.getStats.mockResolvedValue({ pending_count: 2 });
  paymentsApi.list.mockResolvedValue({ payments: [] });
  contractsApi.getStats.mockResolvedValue({ pending: 1 });
  analyticsApi.getOverview.mockResolvedValue({ occupancy_rate: 80 });
  auditsApi.list.mockResolvedValue({ audits: [] });
});

describe("Collaborator dashboard", () => {
  it("renders the action center without analytics or audit widgets", async () => {
    renderHome("collaborator");

    expect(await screen.findByText("dashboard.attentionTitle")).toBeInTheDocument();
    expect(screen.getByText("dashboard.cardPendingPayments")).toBeInTheDocument();
    expect(screen.queryByText("dashboard.occupancy")).not.toBeInTheDocument();
    expect(screen.queryByText("dashboard.recentActivity")).not.toBeInTheDocument();
    expect(analyticsApi.getOverview).not.toHaveBeenCalled();
    expect(auditsApi.list).not.toHaveBeenCalled();
  });
});

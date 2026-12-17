import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";
import { ApiError } from "@/lib/apiClient";
import {
  userPaymentsResponseSchema,
  userSummarySchema,
} from "@/features/users/schemas";
import Summary from "./index";

expect.extend(matchers);
afterEach(cleanup);

const apiGetMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apiClient")>();
  return {
    ...actual,
    apiClient: { ...actual.apiClient, get: apiGetMock },
  };
});

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

vi.mock("../../components/HeroSection", () => ({
  default: ({
    balance,
    currency,
  }: {
    balance?: unknown;
    currency?: string | null;
  }) => (
    <div data-testid="hero">
      {String(balance)}|{String(currency)}
    </div>
  ),
}));

vi.mock("../../components/StatsOverview", () => ({
  default: ({
    totalAmount,
    totalPaid,
  }: {
    totalAmount: number;
    totalPaid: number;
  }) => (
    <div data-testid="stats">
      {totalAmount}|{totalPaid}
    </div>
  ),
}));

vi.mock("../../components/NextPaymentCard", () => ({
  default: ({ payments }: { payments: unknown[] }) => (
    <div data-testid="next" data-count={payments.length} />
  ),
}));

vi.mock("../../components/PaymentTimeline", () => ({
  default: ({
    payments,
    onPaymentSuccess,
  }: {
    payments: unknown[];
    onPaymentSuccess?: () => void | Promise<void>;
  }) => (
    <div data-testid="timeline" data-count={payments.length}>
      <button type="button" onClick={() => void onPaymentSuccess?.()}>
        reload
      </button>
    </div>
  ),
}));

const SUMMARY = { balance: 1250, currency: "HNL" };
const PAYMENTS = {
  payments: [
    {
      id: 1,
      amount: 100,
      interest_amount: 20,
      paid_amount: 50,
      due_date: "2026-12-01",
      status: "upcoming",
    },
  ],
};

const renderSummary = () =>
  render(
    <AuthContext.Provider
      value={{ user: { id: 7, full_name: "Ana" } } as unknown as AuthContextValue}
    >
      <MemoryRouter initialEntries={["/financing/user/7"]}>
        <Routes>
          <Route path="/financing/user/:userId" element={<Summary />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

const summaryCalls = () =>
  apiGetMock.mock.calls.filter(
    ([url]) => String(url) === "/api/v1/users/7/summary"
  );

beforeEach(() => {
  vi.clearAllMocks();
  apiGetMock.mockReset();
  apiGetMock.mockImplementation(async (url: string) => {
    const path = String(url).split("?")[0];
    if (path === "/api/v1/users/7/summary") return SUMMARY;
    if (path === "/api/v1/users/7/payments") return PAYMENTS;
    throw new Error(`Unexpected GET ${url}`);
  });
});

describe("Financing summary", () => {
  it("loads summary and payments in parallel with their schemas", async () => {
    renderSummary();

    expect(await screen.findByTestId("hero")).toHaveTextContent("1250|HNL");
    expect(screen.getByTestId("timeline")).toHaveAttribute("data-count", "1");
    expect(screen.getByTestId("stats")).toHaveTextContent("120|50");
    expect(apiGetMock).toHaveBeenCalledWith(
      "/api/v1/users/7/summary",
      expect.objectContaining({ schema: userSummarySchema })
    );
    expect(apiGetMock).toHaveBeenCalledWith(
      "/api/v1/users/7/payments",
      expect.objectContaining({ schema: userPaymentsResponseSchema })
    );
    expect(apiGetMock).toHaveBeenCalledTimes(2);
  });

  it("shows the error state and retries both reads", async () => {
    apiGetMock.mockRejectedValueOnce(new ApiError({ message: "boom", status: 400 }));

    renderSummary();

    expect(await screen.findByText(/boom/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "common.retry" }));

    await waitFor(() =>
      expect(screen.getByTestId("hero")).toHaveTextContent("1250|HNL")
    );
    expect(summaryCalls()).toHaveLength(2);
  });

  it("revalidates both reads after a payment succeeds", async () => {
    renderSummary();
    await screen.findByTestId("hero");
    expect(apiGetMock).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "reload" }));

    await waitFor(() => expect(apiGetMock).toHaveBeenCalledTimes(4));
    expect(summaryCalls()).toHaveLength(2);
  });
});

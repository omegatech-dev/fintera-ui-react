import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import en from "../../../locales/en.json";
import Analytics from "./index";
import { analyticsApi } from "../api";
import { projectsApi } from "@/features/projects/api";
import { paymentsApi } from "../../payments/api";

const mockedAnalyticsApi = vi.mocked(analyticsApi, true);
const mockedProjectsApi = vi.mocked(projectsApi, true);
const mockedPaymentsApi = vi.mocked(paymentsApi, true);

expect.extend(matchers);

const mockShowToast = vi.fn();

const getValue = (object: unknown, path: string): unknown =>
  path
    .split(".")
    .reduce<unknown>(
      (current, key) =>
        current && typeof current === "object"
          ? (current as Record<string, unknown>)[key]
          : undefined,
      object
    );

const t = (key: string, params: Record<string, unknown> = {}): string => {
  const value = String(getValue(en, key) ?? key);
  return Object.entries(params).reduce(
    (text, [name, replacement]) =>
      text.replaceAll(`{${name}}`, String(replacement)),
    value
  );
};

vi.mock("../api", () => ({
  analyticsApi: {
    getOverview: vi.fn(),
    getDistribution: vi.fn(),
    getPerformance: vi.fn(),
    getSellers: vi.fn(),
  },
}));

vi.mock("../../payments/api", () => {
  const getStats = vi.fn();
  return {
    paymentsApi: {
      getStats,
    },
  };
});

vi.mock("@/features/projects/api", () => ({
  projectsApi: { list: vi.fn(), get: vi.fn() },
}));

vi.mock("react-chartjs-2", () => ({
  Line: () => null,
  Bar: () => null,
  Doughnut: () => null,
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

vi.mock("../components/ExportDropdown", () => ({
  default: ({ startDate, endDate }: { startDate?: string; endDate?: string }) => (
    <div data-testid="export-props" data-start={startDate} data-end={endDate} />
  ),
}));

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t, locale: "en" }),
}));

beforeEach(() => {
  vi.mocked(mockedAnalyticsApi.getOverview).mockResolvedValue({
    total_revenue: 0,
    active_contracts: 0,
    reservations_count: 0,
    average_payment: null,
    revenue_trend: [],
  });
  vi.mocked(mockedAnalyticsApi.getDistribution).mockResolvedValue({
    total_lots: 0,
    available: 0,
    reserved: 0,
    financed: 0,
    fully_paid: 0,
  });
  vi.mocked(mockedAnalyticsApi.getPerformance).mockResolvedValue([]);
  vi.mocked(mockedAnalyticsApi.getSellers).mockResolvedValue([]);
  vi.mocked(mockedProjectsApi.list).mockResolvedValue({
    projects: [{ id: 1, name: "Altos del Valle" }],
    pagination: { total: 1 },
  });
  vi.mocked(mockedProjectsApi.get).mockResolvedValue({ project: { id: 1, name: "Altos del Valle" } });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Analytics project filter", () => {
  it("does not request 100 projects on load", async () => {
    render(<MemoryRouter><Analytics /></MemoryRouter>);

    await waitFor(() => expect(mockedAnalyticsApi.getOverview).toHaveBeenCalled());

    const requested = vi.mocked(mockedProjectsApi.list).mock.calls.map(([params]) => params);
    expect(
      requested.some((params) =>
        params instanceof URLSearchParams
          ? params.get("per_page") === "100"
          : params.per_page === 100
      )
    ).toBe(false);
  });

  it("loads projects on demand in pages of 20 when the filter opens", async () => {
    render(<MemoryRouter><Analytics /></MemoryRouter>);

    await waitFor(() => expect(mockedAnalyticsApi.getOverview).toHaveBeenCalled());
    expect(projectsApi.list).not.toHaveBeenCalled();

    const projectButton = screen.getAllByRole("button", {
      name: t("analytics.allProjects"),
    })[0]!!;
    if (!projectButton) throw new Error("missing project filter button");
    fireEvent.click(projectButton);

    expect(
      await screen.findByRole("option", { name: "Altos del Valle" })
    ).toBeInTheDocument();
    expect(mockedProjectsApi.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 20,
      search_term: "",
    });
  });
});

describe("Analytics period orchestration", () => {
  it("fetches the current and previous-year overviews plus growth and sellers once", async () => {
    render(<MemoryRouter><Analytics /></MemoryRouter>);

    await waitFor(() =>
      expect(mockedAnalyticsApi.getOverview).toHaveBeenCalledTimes(2)
    );
    expect(mockedAnalyticsApi.getPerformance).toHaveBeenCalledTimes(1);
    expect(mockedAnalyticsApi.getSellers).toHaveBeenCalledTimes(1);
    expect(mockedAnalyticsApi.getDistribution).toHaveBeenCalledTimes(1);

    const currentCall = vi.mocked(mockedAnalyticsApi.getOverview).mock.calls[0];
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    expect(currentCall?.[0]).toMatchObject({
      start_date: `${now.getFullYear()}-01-01`,
      end_date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
        now.getDate()
      )}`,
      year: now.getFullYear(),
    });
    const previousCall = vi.mocked(mockedAnalyticsApi.getOverview).mock.calls[1];
    expect(previousCall?.[0]?.start_date).toBe(`${now.getFullYear() - 1}-01-01`);
  });

  it("refetches period surfaces but not snapshots when the range changes", async () => {
    render(<MemoryRouter><Analytics /></MemoryRouter>);
    await waitFor(() =>
      expect(mockedAnalyticsApi.getOverview).toHaveBeenCalledTimes(2)
    );

    fireEvent.click(screen.getByLabelText(t("analytics.periodLabel")));
    fireEvent.click(
      screen.getByRole("menuitem", { name: t("analytics.periodMonth") })
    );

    await waitFor(() =>
      expect(mockedAnalyticsApi.getOverview).toHaveBeenCalledTimes(4)
    );
    expect(mockedAnalyticsApi.getDistribution).toHaveBeenCalledTimes(1);
    expect(mockedPaymentsApi.getStats).toHaveBeenCalledTimes(1);
  });

  it("renders neutral cards when the overview request rejects", async () => {
    vi.mocked(mockedAnalyticsApi.getOverview).mockRejectedValueOnce(new Error("boom"));
    vi.mocked(mockedAnalyticsApi.getOverview).mockRejectedValueOnce(new Error("boom"));
    render(<MemoryRouter><Analytics /></MemoryRouter>);

    await waitFor(() =>
      expect(mockedAnalyticsApi.getOverview).toHaveBeenCalledTimes(2)
    );
    expect(
      screen.getAllByText(t("analytics.noPrevious")).length
    ).toBeGreaterThan(0);
  });

  it("exports the same derived range the period surfaces use", async () => {
    render(<MemoryRouter><Analytics /></MemoryRouter>);
    await waitFor(() =>
      expect(mockedAnalyticsApi.getOverview).toHaveBeenCalledTimes(2)
    );

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const expectedEnd = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate()
    )}`;

    const exportNode = screen.getByTestId("export-props");
    expect(exportNode.getAttribute("data-start")).toBe(
      `${now.getFullYear()}-01-01`
    );
    expect(exportNode.getAttribute("data-end")).toBe(expectedEnd);
    expect(vi.mocked(mockedAnalyticsApi.getOverview).mock.calls[0]?.[0]?.end_date).toBe(
      expectedEnd
    );
  });
});

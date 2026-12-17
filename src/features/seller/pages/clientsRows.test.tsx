import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import en from "../../../locales/en.json";
import SellerWorkspace from "./index";

expect.extend(matchers);

const getValue = (object: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[key];
  }, object);

const t = (key: string, params: Record<string, string | number> = {}) => {
  const value = getValue(en, key) ?? key;
  return Object.entries(params).reduce<string>(
    (text, [name, replacement]) =>
      text.replaceAll(`{${name}}`, String(replacement)),
    String(value)
  );
};

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));
const authState = vi.hoisted(() => ({ role: "admin" }));

vi.mock("../api", () => ({
  sellerApi: {
    contracts: vi.fn(),
    listHistoricalSales: vi.fn(),
    validateHistoricalSale: vi.fn(),
    rejectHistoricalSale: vi.fn(),
  },
}));

vi.mock("@/features/contracts/api", () => ({
  contractsApi: { getByGuid: vi.fn() },
}));

vi.mock("@/features/payments/api", () => {
  const getStats = vi.fn();
  return {
    paymentsApi: {
      getStats,
      uploadReceipt: vi.fn(),
    },
  };
});

vi.mock("@/features/commissions/api", () => ({
  commissionsApi: { list: vi.fn() },
}));

vi.mock("@/shared/api/reports", () => ({
  reportsApi: { downloadUserBalancePDF: vi.fn() },
}));

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t, locale: "en" }),
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("@/contexts/AuthContext", async () => {
  const { createContext } = await import("react");
  return {
    default: createContext({
      user: {
        id: 1,
        get role() {
          return authState.role;
        },
      },
      loading: false,
    }),
  };
});

import { sellerApi } from "../api";
import { contractsApi } from "@/features/contracts/api";
import { paymentsApi } from "@/features/payments/api";
import { commissionsApi } from "@/features/commissions/api";

const contracts = [
  {
    guid: "contract-1",
    id: 16,
    applicant_user_id: 7,
    applicant_name: "Milton Perez",
    applicant_phone: "9999-0000",
    applicant_identity: "0801-1990-00001",
    amount: 500000,
    balance: 450000,
    status: "approved",
    project_name: "Altos del Valle",
    lot_name: "Lote 011",
    created_at: "2026-10-01T10:00:00Z",
  },
];

const historicalSales = [
  {
    id: 91,
    full_name: "Sergio Peralta",
    identity: "0801-1990-00003",
    phone: "7777-0000",
    project_name: "Altos del Valle",
    lot_label: "Lote 014",
    sale_price: 300000,
    sale_date: "2023-06-10",
    payment_mode: "financed",
    sale_status: "installments",
    rate: null,
    commission_amount: null,
    validation_status: "pending",
  },
];

function renderWorkspace(path = "/vendedor/clientes") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SellerWorkspace />
    </MemoryRouter>
  );
}

beforeEach(() => {
  authState.role = "admin";
  Object.values(sellerApi).forEach((mock) => {
    vi.mocked(mock as () => Promise<unknown>).mockReset();
  });
  vi.mocked(contractsApi.getByGuid).mockReset();
  vi.mocked(paymentsApi.getStats).mockReset();
  vi.mocked(commissionsApi.list).mockReset();

  vi.mocked(sellerApi.contracts).mockResolvedValue({ contracts });
  vi.mocked(sellerApi.listHistoricalSales).mockResolvedValue({
    historical_sales: historicalSales,
  });
  vi.mocked(sellerApi.validateHistoricalSale).mockResolvedValue({});
  vi.mocked(sellerApi.rejectHistoricalSale).mockResolvedValue({});
  vi.mocked(paymentsApi.getStats).mockResolvedValue({
    pending_this_month: 0,
    collected_this_month: 0,
    total_overdue: 0,
  });
  vi.mocked(commissionsApi.list).mockResolvedValue({
    commissions: [],
    totals: {
      commission: 0,
      amount: 0,
      paid: 0,
      pending: 0,
      paid_count: 0,
      average_rate: 0,
      net_pending: 0,
    },
    pagination: { page: 1, per_page: 20, total: 0, total_pages: 0 },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("historical rows in seller clients (21b)", () => {
  it("shows the HISTÓRICO chip, the sale label and no next payment", async () => {
    renderWorkspace();

    expect((await screen.findAllByText("Sergio Peralta")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("HISTORICAL").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Sale 2023 · no contract").length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Historical · pending validation").length
    ).toBeGreaterThan(0);
    expect(screen.getByText("Next payment")).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /My clients\s*2/ })
    ).toBeInTheDocument();
  });

  it("does not count the historical sale as portfolio or as a reservation", async () => {
    renderWorkspace();

    await screen.findAllByText("Sergio Peralta");
    expect(screen.getAllByText("L 500,000").length).toBeGreaterThan(0);
    expect(screen.queryByText("L 800,000")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: /Collections/ }));

    await screen.findAllByText("Milton Perez");
    expect(screen.queryByText("Sergio Peralta")).toBeNull();
    expect(contractsApi.getByGuid).not.toHaveBeenCalled();
  });

  it("lets an admin validate or reject a pending historical record", async () => {
    renderWorkspace();

    await screen.findAllByText("Sergio Peralta");
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Validate" }));

    await waitFor(() =>
      expect(sellerApi.validateHistoricalSale).toHaveBeenCalledWith(91)
    );
    expect(showToast).toHaveBeenCalledWith(
      "Historical record validated.",
      "success"
    );

    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Reject" }));

    await waitFor(() =>
      expect(sellerApi.rejectHistoricalSale).toHaveBeenCalledWith(91)
    );
    expect(showToast).toHaveBeenCalledWith(
      "Historical record rejected.",
      "success"
    );
  });

  it("lets a seller edit a pending historical record", async () => {
    authState.role = "seller";
    renderWorkspace();

    await screen.findAllByText("Sergio Peralta");
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));

    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Validate" })).toBeNull();
  });

  it("lets an admin edit a pending historical record", async () => {
    renderWorkspace();

    await screen.findAllByText("Sergio Peralta");
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));

    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Validate" })).toBeInTheDocument();
  });

  it("merges a historical client with their contract when they share a user", async () => {
    vi.mocked(sellerApi.listHistoricalSales).mockResolvedValue({
      historical_sales: [
        {
          id: 92,
          full_name: "Milton Perez",
          identity: "0801-1990-00001",
          client_user_id: 7,
          sale_price: 300000,
          sale_date: "2023-06-10",
          rate: null,
          commission_amount: null,
          validation_status: "pending",
        },
      ],
    });

    renderWorkspace();

    await screen.findAllByText("Milton Perez");
    expect(screen.getAllByText("HISTORICAL").length).toBeGreaterThan(0);
    expect(screen.getAllByText("L 500,000").length).toBeGreaterThan(0);
    expect(screen.queryByText("L 300,000")).toBeNull();
  });

  it("opens the CSV import sheet from the clients toolbar", async () => {
    renderWorkspace();

    await screen.findAllByText("Sergio Peralta");
    fireEvent.click(screen.getByRole("button", { name: "Import CSV" }));

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Import historical clients (CSV)",
      })
    ).toBeInTheDocument();
  });
});

describe("sparse contract responses", () => {
  it.each(["/vendedor/clientes", "/vendedor/cobros"])(
    "renders a contract without its optional descriptive fields on %s",
    async (path) => {
      vi.mocked(sellerApi.contracts).mockResolvedValue({
        contracts: [
          {
            id: 16,
            status: "approved",
            amount: 500000,
            balance: 450000,
            applicant_name: "Sparse Client",
            payment_schedule: null,
          },
        ],
      });
      vi.mocked(sellerApi.listHistoricalSales).mockResolvedValue({
        historical_sales: [],
      });

      renderWorkspace(path);

      expect((await screen.findAllByText("Sparse Client")).length).toBeGreaterThan(0);
      expect(screen.queryByText("We couldn't load your contracts.")).toBeNull();
    }
  );
});

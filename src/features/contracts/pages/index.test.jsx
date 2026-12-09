import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import AuthContext from "@/contexts/AuthContext";
import ContractsPage from "./index";
import { contractsApi } from "../api";
import { sellerApi } from "@/features/seller/api";

expect.extend(matchers);

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));

vi.mock("../api", () => ({
  contractsApi: {
    list: vi.fn(),
    getStats: vi.fn(),
    approve: vi.fn(),
    getByGuid: vi.fn(),
    reject: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key) => key, locale: "en" }),
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("@/features/seller/api", () => ({
  sellerApi: {
    listSellers: vi.fn(),
  },
}));

vi.mock("@/features/banks/hooks/useFinancingBanks", () => ({
  useFinancingBanks: () => ({
    banks: [
      { id: 4, name: "BAC Credomatic" },
      { id: 5, name: "Banco Atlántida" },
    ],
    loading: false,
    error: null,
  }),
}));

vi.mock("@/hooks/useDebounce", () => ({
  default: (value) => value,
}));

const pendingContract = {
  id: 21,
  guid: "pending-guid",
  project_id: 3,
  lot_id: 18,
  status: "pending",
  applicant_name: "Milton Perez",
  applicant_identity: "0801-1990-00001",
  lot_name: "Lote 008",
  project_name: "Residencial Costamar",
  financing_type: "direct",
  amount: 400000,
  down_payment: 200000,
  reserve_amount: 120000,
  payment_term: 12,
  balance: -400000,
  created_at: "2026-11-01T10:00:00Z",
  next_payment: {
    id: 88,
    amount: 50000,
    due_date: "2026-11-20T00:00:00Z",
    payment_type: "reservation",
    label: "Reserva",
    status: "pending",
  },
};

const renderPage = () =>
  render(
    <AuthContext.Provider value={{ user: { role: "admin" } }}>
      <MemoryRouter initialEntries={["/contracts"]}>
        <ContractsPage />
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  contractsApi.list.mockReset();
  contractsApi.getStats.mockReset();
  contractsApi.approve.mockReset();
  contractsApi.getByGuid.mockReset();
  contractsApi.getByGuid.mockResolvedValue({ contract: pendingContract });
  showToast.mockReset();

  contractsApi.list.mockResolvedValue({
    contracts: [pendingContract],
    pagination: { page: 1, per_page: 12, total: 1, total_pages: 1 },
  });
  contractsApi.getStats.mockResolvedValue({
    total: 1,
    pending: 1,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    active: 0,
  });
  contractsApi.approve.mockResolvedValue({ contract: pendingContract });
  sellerApi.listSellers.mockReset();
  sellerApi.listSellers.mockResolvedValue({
    sellers: [
      { id: 2, full_name: "Cristofer Hernandez" },
      { id: 5, full_name: "Daniela Núñez" },
    ],
  });
});

afterEach(cleanup);

describe("Contracts list approval", () => {
  it("exposes approve as a direct row action and refreshes on success", async () => {
    renderPage();

    const approveButtons = await screen.findAllByRole("button", {
      name: "contracts.approve",
    });
    expect(approveButtons.length).toBeGreaterThan(0);

    fireEvent.click(approveButtons[0]);

    await screen.findByRole("dialog");
    fireEvent.submit(screen.getByRole("dialog").querySelector("form"));

    await waitFor(() => {
      expect(contractsApi.approve).toHaveBeenCalledWith(
        3,
        18,
        21,
        expect.objectContaining({
          lot_price: 400000,
          down_payment_percent: 50,
          reserve_amount: 120000,
          payment_term: 12,
        })
      );
    });
    expect(showToast).toHaveBeenCalledWith("contracts.approvedSuccess", "success");
    await waitFor(() => {
      expect(contractsApi.list).toHaveBeenCalledTimes(2);
    });
  });

  it("shows the next collection amount instead of the contract balance", async () => {
    renderPage();

    expect(await screen.findAllByText("L 50,000")).not.toHaveLength(0);
    expect(screen.getByText("contracts.nextPayment")).toBeInTheDocument();
  });

  it("shows an error toast when the approval fails", async () => {
    contractsApi.approve.mockRejectedValueOnce(
      new Error("cannot approve contract")
    );
    renderPage();

    const approveButtons = await screen.findAllByRole("button", {
      name: "contracts.approve",
    });
    fireEvent.click(approveButtons[0]);

    await screen.findByRole("dialog");
    fireEvent.submit(screen.getByRole("dialog").querySelector("form"));

    await waitFor(() => {
      expect(
        screen.getByText("cannot approve contract")
      ).toBeInTheDocument();
    });
  });
});

describe("Contracts list bank display and filter", () => {
  const bankContract = {
    ...pendingContract,
    id: 22,
    guid: "bank-guid",
    financing_type: "bank",
    bank_id: 4,
    bank_name: "BAC Credomatic",
  };

  beforeEach(() => {
    contractsApi.list.mockResolvedValue({
      contracts: [bankContract],
      pagination: { page: 1, per_page: 12, total: 1, total_pages: 1 },
    });
  });

  it("shows the financing bank in the list", async () => {
    renderPage();

    expect(await screen.findAllByText("BAC Credomatic")).not.toHaveLength(0);
    expect(screen.getByText("contracts.bank")).toBeInTheDocument();
  });

  it("filters the list by bank", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "common.filter" }));
    fireEvent.change(
      await screen.findByRole("combobox", {
        name: "contracts.filters.financingTypeLabel",
      }),
      { target: { value: "bank" } }
    );
    const select = await screen.findByRole("combobox", {
      name: "contracts.filters.bankLabel",
    });
    fireEvent.change(select, { target: { value: "4" } });

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({
          bank_id: "4",
          bank_name: "BAC Credomatic",
        })
      )
    );
    expect(
      await screen.findByRole("button", { name: "contracts.filters.clearBank" })
    ).toBeInTheDocument();
  });
});

describe("Contracts list seller filter", () => {
  const renderAt = (entry) =>
    render(
      <AuthContext.Provider value={{ user: { role: "admin" } }}>
        <MemoryRouter initialEntries={[entry]}>
          <ContractsPage />
        </MemoryRouter>
      </AuthContext.Provider>
    );

  it("applies a seller_id deep link to the list and to the stats", async () => {
    renderAt("/contracts?seller_id=2");

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ seller_id: "2" })
      )
    );
    await waitFor(() =>
      expect(contractsApi.getStats).toHaveBeenCalledWith({ seller_id: "2" })
    );
    expect(
      await screen.findByRole("button", { name: "contracts.filters.clearSeller" })
    ).toBeInTheDocument();
  });

  it("filters from the advanced panel and shows a removable chip", async () => {
    renderAt("/contracts");

    fireEvent.click(await screen.findByRole("button", { name: "common.filter" }));
    const select = await screen.findByRole("combobox", {
      name: "contracts.filters.sellerLabel",
    });
    fireEvent.change(select, { target: { value: "5" } });

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ seller_id: "5" })
      )
    );
    expect(
      await screen.findByRole("button", { name: "contracts.filters.clearSeller" })
    ).toBeInTheDocument();
  });

  it("clears the filter and drops it from the request", async () => {
    renderAt("/contracts?seller_id=2");
    const clear = await screen.findByRole("button", {
      name: "contracts.filters.clearSeller",
    });

    fireEvent.click(clear);

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.not.objectContaining({ seller_id: expect.anything() })
      )
    );
    await waitFor(() => expect(contractsApi.getStats).toHaveBeenCalledWith({}));
    expect(
      screen.queryByRole("button", { name: "contracts.filters.clearSeller" })
    ).not.toBeInTheDocument();
  });

  it("keeps the seller filter out of the seller role", async () => {
    render(
      <AuthContext.Provider value={{ user: { role: "seller" } }}>
        <MemoryRouter initialEntries={["/contracts?seller_id=2"]}>
          <ContractsPage />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    fireEvent.click(await screen.findByRole("button", { name: "common.filter" }));
    expect(
      screen.queryByRole("combobox", { name: "contracts.filters.sellerLabel" })
    ).not.toBeInTheDocument();
    expect(contractsApi.list).toHaveBeenCalledWith(
      expect.not.objectContaining({ seller_id: expect.anything() })
    );
  });
});

describe("Contracts list financing filters", () => {
  const renderAt = (entry) =>
    render(
      <AuthContext.Provider value={{ user: { role: "admin" } }}>
        <MemoryRouter initialEntries={[entry]}>
          <ContractsPage />
        </MemoryRouter>
      </AuthContext.Provider>
    );

  it("applies a financing_type deep link to the list and to the stats", async () => {
    renderAt("/contracts?financing_type=bank");

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ financing_type: "bank" })
      )
    );
    await waitFor(() =>
      expect(contractsApi.getStats).toHaveBeenCalledWith({
        financing_type: "bank",
      })
    );
    expect(
      await screen.findByRole("button", {
        name: "contracts.filters.clearFinancingType",
      })
    ).toBeInTheDocument();
  });

  it("shows the registry bank selector only for bank financing and filters by it", async () => {
    renderAt("/contracts");

    fireEvent.click(await screen.findByRole("button", { name: "common.filter" }));
    expect(
      screen.queryByRole("combobox", { name: "contracts.filters.bankLabel" })
    ).not.toBeInTheDocument();

    const select = await screen.findByRole("combobox", {
      name: "contracts.filters.financingTypeLabel",
    });
    fireEvent.change(select, { target: { value: "bank" } });

    const bank = await screen.findByRole("combobox", {
      name: "contracts.filters.bankLabel",
    });
    fireEvent.change(bank, { target: { value: "5" } });

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({
          financing_type: "bank",
          bank_id: "5",
          bank_name: "Banco Atlántida",
        })
      )
    );
    expect(
      await screen.findByRole("button", { name: "contracts.filters.clearBank" })
    ).toBeInTheDocument();
  });

  it("clears the bank and financing filters and drops them from the request", async () => {
    renderAt("/contracts?financing_type=bank&bank_name=Atl%C3%A1ntida");

    fireEvent.click(
      await screen.findByRole("button", { name: "contracts.filters.clearBank" })
    );
    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.not.objectContaining({ bank_name: expect.anything() })
      )
    );
    expect(
      screen.queryByRole("button", { name: "contracts.filters.clearBank" })
    ).not.toBeInTheDocument();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "contracts.filters.clearFinancingType",
      })
    );
    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.not.objectContaining({ financing_type: expect.anything() })
      )
    );
    await waitFor(() => expect(contractsApi.getStats).toHaveBeenCalledWith({}));
  });

  it("does not apply bank_name for non-bank financing", async () => {
    renderAt("/contracts?financing_type=cash&bank_name=Atl%C3%A1ntida");

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ financing_type: "cash" })
      )
    );
    expect(contractsApi.list).toHaveBeenCalledWith(
      expect.not.objectContaining({ bank_name: expect.anything() })
    );
  });
});

describe("Contracts list search normalization", () => {
  it("sends the contract number without the leading #", async () => {
    renderPage();

    const search = await screen.findByRole("searchbox", {
      name: "contracts.searchPlaceholder",
    });
    fireEvent.change(search, { target: { value: "#125" } });

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ search_term: "125" })
      )
    );
  });

  it("detects a pasted guid even with the leading #", async () => {
    renderPage();

    const search = await screen.findByRole("searchbox", {
      name: "contracts.searchPlaceholder",
    });
    fireEvent.change(search, {
      target: { value: "#ab00d37c-c2bc-41c8-a848-717d1cf23181" },
    });

    await waitFor(() =>
      expect(contractsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({
          guid: "ab00d37c-c2bc-41c8-a848-717d1cf23181",
        })
      )
    );
  });
});

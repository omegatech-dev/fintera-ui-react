import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";

import FinancingBanks from "./FinancingBanks";
import { financingBanksApi } from "../api";
import { useFinancingBanks } from "../hooks/useFinancingBanks";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    locale: "en",
  }),
}));

const showToast = vi.fn();
vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("../hooks/useFinancingBanks", () => ({
  useFinancingBanks: vi.fn(),
}));

vi.mock("../api", () => ({
  financingBanksApi: {
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
  },
}));

const banks = [
  {
    id: 1,
    name: "BAC Credomatic",
    reference_down_payment_percent: 10,
    active: true,
  },
  {
    id: 2,
    name: "Banco Atlántida",
    reference_down_payment_percent: 15,
    active: true,
  },
];

const mockHook = (overrides: Record<string, unknown> = {}) =>
  vi.mocked(useFinancingBanks).mockReturnValue({
    banks,
    status: "ready",
    error: null,
    loading: false,
    isEmpty: false,
    retry: vi.fn(),
    refresh: vi.fn(),
    ...overrides,
  } as ReturnType<typeof useFinancingBanks>);

beforeEach(() => {
  vi.clearAllMocks();
  mockHook();
  vi.mocked(financingBanksApi.create).mockResolvedValue(null);
  vi.mocked(financingBanksApi.update).mockResolvedValue(null);
});

describe("FinancingBanks", () => {
  it("lists the bank name, reference percentage and active state", () => {
    render(<FinancingBanks />);

    expect(screen.getAllByText("BAC Credomatic").length).toBeGreaterThan(0);
    expect(screen.getAllByText("10%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Banco Atlántida").length).toBeGreaterThan(0);
    expect(screen.getAllByText("15%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("settings.banks.active").length).toBeGreaterThan(
      0
    );
  });

  it("creates a bank with the form", async () => {
    render(<FinancingBanks />);

    fireEvent.click(screen.getByRole("button", { name: "settings.banks.create" }));
    fireEvent.change(screen.getByLabelText(/settings\.banks\.name/), {
      target: { value: "Banco Ficohsa" },
    });
    fireEvent.change(
      screen.getByLabelText(/settings\.banks\.referencePercent/),
      { target: { value: "12.5" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "settings.banks.save" }));

    await waitFor(() =>
      expect(financingBanksApi.create).toHaveBeenCalledWith({
        name: "Banco Ficohsa",
        reference_down_payment_percent: 12.5,
        active: true,
      })
    );
    expect(showToast).toHaveBeenCalledWith("settings.banks.created", "success");
  });

  it("blocks a duplicate name before calling the API", () => {
    render(<FinancingBanks />);

    fireEvent.click(screen.getByRole("button", { name: "settings.banks.create" }));
    fireEvent.change(screen.getByLabelText(/settings\.banks\.name/), {
      target: { value: "bac credomatic" },
    });
    fireEvent.change(
      screen.getByLabelText(/settings\.banks\.referencePercent/),
      { target: { value: "10" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "settings.banks.save" }));

    expect(financingBanksApi.create).not.toHaveBeenCalled();
    expect(
      screen.getByText("settings.banks.errorNameDuplicate")
    ).toBeInTheDocument();
  });

  it("blocks an invalid reference percentage", () => {
    render(<FinancingBanks />);

    fireEvent.click(screen.getByRole("button", { name: "settings.banks.create" }));
    fireEvent.change(screen.getByLabelText(/settings\.banks\.name/), {
      target: { value: "Nuevo Banco" },
    });
    fireEvent.change(
      screen.getByLabelText(/settings\.banks\.referencePercent/),
      { target: { value: "101" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "settings.banks.save" }));

    expect(financingBanksApi.create).not.toHaveBeenCalled();
    expect(
      screen.getByText("settings.banks.errorReferencePercent")
    ).toBeInTheDocument();
  });

  it("deactivates a bank through the active toggle", async () => {
    render(<FinancingBanks />);

    fireEvent.click(
      screen.getAllByRole("switch", {
        name: "settings.banks.activeLabel: BAC Credomatic",
      })[0]!
    );

    await waitFor(() =>
      expect(financingBanksApi.update).toHaveBeenCalledWith(1, {
        active: false,
      })
    );
    expect(showToast).toHaveBeenCalledWith(
      "settings.banks.deactivated",
      "success"
    );
  });
});

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import AuthContext, { type AuthContextValue } from "@/contexts/AuthContext";
import PaymentsPage from "./index";
import { paymentsApi } from "../api";

const mockedPaymentsApi = vi.mocked(paymentsApi, true);

expect.extend(matchers);

vi.mock("../api", () => {
  const getStats = vi.fn();
  return {
    paymentsApi: {
      list: vi.fn(),
      getStats,
      approve: vi.fn(),
      reject: vi.fn(),
      downloadReceipt: vi.fn(),
      uploadReceipt: vi.fn(),
    },
  };
});

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/hooks/useDebounce", () => ({
  default: (value: unknown) => value,
}));

vi.mock("@/features/banks/hooks/useFinancingBanks", () => ({
  useFinancingBanks: () => ({
    banks: [{ id: 4, name: "BAC Credomatic" }],
    loading: false,
    error: null,
  }),
}));

vi.mock("framer-motion", () => {
  const Motion = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  return {
    motion: new Proxy({}, { get: () => Motion }),
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
      <>{children}</>
    ),
  };
});

const pendingPayment = {
  id: 11,
  amount: 5000,
  status: "pending",
  payment_type: "installment",
  due_date: "2026-11-01T00:00:00Z",
  description: "Installment 1",
  applicant_name: "Ana Test",
  contract_status: "approved",
};

function renderPage(user: { role?: string } = { role: "admin" }) {
  return render(
    <MemoryRouter initialEntries={["/payments"]}>
      <AuthContext.Provider value={{ user } as unknown as AuthContextValue}>
        <PaymentsPage />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe("Payments page payment ID", () => {
  beforeEach(() => {
    vi.mocked(mockedPaymentsApi.list).mockReset();
    vi.mocked(mockedPaymentsApi.getStats).mockReset();
    vi.mocked(mockedPaymentsApi.approve).mockReset();

    vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
      pending_this_month: 0,
      collected_this_month: 0,
      total_overdue: 0,
      total_count: 1,
      pending_count: 0,
      overdue_count: 1,
      paid_count: 0,
    });
    vi.mocked(mockedPaymentsApi.list).mockResolvedValue({
      payments: [pendingPayment],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the payment ID column", async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getAllByText("#11").length).toBeGreaterThan(0)
    );
    expect(
      screen.getByRole("columnheader", { name: /payments.paymentIdShort/ })
    ).toBeInTheDocument();
  });

  it("searches payment numbers shorter than three characters", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("common.search"), {
      target: { value: "#11" },
    });

    await waitFor(() =>
      expect(mockedPaymentsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ search_term: "#11" })
      )
    );
  });
});

describe("Payments page declared collection approval", () => {
  const declaredPayment = {
    ...pendingPayment,
    status: "submitted",
    amount: 195000,
    interest_amount: 5000,
    declared_amount: 95000,
  };

  beforeEach(() => {
    vi.mocked(mockedPaymentsApi.list).mockReset();
    vi.mocked(mockedPaymentsApi.getStats).mockReset();
    vi.mocked(mockedPaymentsApi.approve).mockReset();

    vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
      pending_this_month: 0,
      collected_this_month: 0,
      total_overdue: 0,
      total_count: 1,
      pending_count: 0,
      overdue_count: 0,
      paid_count: 0,
    });
    vi.mocked(mockedPaymentsApi.list).mockResolvedValue({
      payments: [declaredPayment],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    });
    vi.mocked(mockedPaymentsApi.approve).mockResolvedValue({});
  });

  afterEach(() => {
    cleanup();
  });

  it("shows approve and reject actions to collaborators", async () => {
    renderPage({ role: "collaborator" });

    await waitFor(() => expect(screen.getAllByText("#11").length).toBeGreaterThan(0));
    expect(
      screen.getAllByRole("button", { name: "payments.approve" }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "payments.reject" }).length
    ).toBeGreaterThan(0);
  });

  it("preloads and approves the amount declared by the seller", async () => {
    renderPage();

    await waitFor(() => expect(screen.getAllByText("#11").length).toBeGreaterThan(0));

    fireEvent.click(screen.getAllByRole("button", { name: "payments.approve" })[0]!!);

    const [amountInput, interestInput] = screen.getAllByRole("spinbutton");
    expect(amountInput).toHaveValue(95000);
    expect(interestInput).toHaveValue(0);

    fireEvent.click(screen.getByRole("button", { name: "payments.approvePayment" }));

    await waitFor(() =>
      expect(mockedPaymentsApi.approve).toHaveBeenCalledWith(11, { paid_amount: 95000 })
    );
  });
});

describe("Payments overdue age filter", () => {
  beforeEach(() => {
    vi.mocked(mockedPaymentsApi.list).mockReset();
    vi.mocked(mockedPaymentsApi.getStats).mockReset();
    vi.mocked(mockedPaymentsApi.approve).mockReset();

    vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
      pending_this_month: 0,
      collected_this_month: 0,
      total_overdue: 0,
      total_count: 1,
      pending_count: 0,
      overdue_count: 1,
      paid_count: 0,
    });
    vi.mocked(mockedPaymentsApi.list).mockResolvedValue({
      payments: [pendingPayment],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("requests the selected bucket and selects the overdue tab", async () => {
    renderPage();
    await waitFor(() => expect(mockedPaymentsApi.list).toHaveBeenCalled());

    fireEvent.click(
      screen.getByRole("radio", { name: "payments.overdueAge30" })
    );

    await waitFor(() =>
      expect(mockedPaymentsApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          overdue_bucket: "30",
          status: "overdue",
          page: 1,
        })
      )
    );
    expect(
      screen.getByRole("radio", { name: "payments.overdueAge30" })
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("tab", { name: /payments\.tabs\.overdue/ })
    ).toHaveAttribute("aria-selected", "true");
  });

  it("restores the bucket from the URL", async () => {
    render(
      <MemoryRouter initialEntries={["/payments?status=overdue&mora=90"]}>
        <AuthContext.Provider
          value={{ user: { role: "admin" } } as unknown as AuthContextValue}
        >
          <PaymentsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("radio", { name: "payments.overdueAge90Plus" })
    ).toHaveAttribute("aria-checked", "true");
    await waitFor(() =>
      expect(mockedPaymentsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ overdue_bucket: "90", status: "overdue" })
      )
    );
  });

  it("clears the bucket when switching status tabs", async () => {
    renderPage();

    fireEvent.click(
      screen.getByRole("radio", { name: "payments.overdueAge60" })
    );
    await waitFor(() =>
      expect(mockedPaymentsApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ overdue_bucket: "60" })
      )
    );

    fireEvent.click(
      screen.getByRole("tab", { name: /payments\.tabs\.approved/ })
    );

    await waitFor(() => {
      const lastParams = vi.mocked(mockedPaymentsApi.list).mock.calls.at(-1)?.[0];
      expect(lastParams).toEqual(expect.objectContaining({ status: "paid" }));
      expect(lastParams).not.toHaveProperty("overdue_bucket");
    });
    expect(
      screen.getByRole("radio", { name: "payments.overdueAgeAll" })
    ).toHaveAttribute("aria-checked", "true");
  });
});

describe("Payments page bank filter", () => {
  beforeEach(() => {
    vi.mocked(mockedPaymentsApi.list).mockReset();
    vi.mocked(mockedPaymentsApi.getStats).mockReset();

    vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
      pending_this_month: 0,
      collected_this_month: 0,
      total_overdue: 0,
      total_count: 1,
      pending_count: 0,
      overdue_count: 0,
      paid_count: 0,
    });
    vi.mocked(mockedPaymentsApi.list).mockResolvedValue({
      payments: [pendingPayment],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("filters the payment list by receipt bank", async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getAllByText("#11").length).toBeGreaterThan(0)
    );

    fireEvent.change(
      screen.getByRole("combobox", { name: "payments.bankFilter" }),
      { target: { value: "4" } }
    );

    await waitFor(() => {
      const lastParams = vi.mocked(mockedPaymentsApi.list).mock.calls.at(-1)?.[0];
      expect(lastParams).toEqual(expect.objectContaining({ bank_id: "4" }));
    });
  });
});

describe("Payments page apply shortcut", () => {
  beforeEach(() => {
    vi.mocked(mockedPaymentsApi.list).mockReset();
    vi.mocked(mockedPaymentsApi.getStats).mockReset();
    vi.mocked(mockedPaymentsApi.approve).mockReset();

    vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
      pending_this_month: 0,
      collected_this_month: 0,
      total_overdue: 0,
      total_count: 1,
      pending_count: 0,
      overdue_count: 1,
      paid_count: 0,
    });
    vi.mocked(mockedPaymentsApi.list).mockResolvedValue({
      payments: [pendingPayment],
      pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    });
    vi.mocked(mockedPaymentsApi.approve).mockResolvedValue({});
  });

  afterEach(() => {
    cleanup();
  });

  it("requires the receipt bank when the admin attaches a new receipt", async () => {
    vi.mocked(mockedPaymentsApi.uploadReceipt).mockResolvedValue({});
    renderPage();

    await waitFor(() =>
      expect(screen.getAllByText("#11").length).toBeGreaterThan(0)
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "payments.viewPayment" })[0]!!
    );
    fireEvent.click(
      screen.getByRole("button", { name: "payments.applyPayment" })
    );

    const fileInput = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!fileInput) throw new Error("missing file input");
    fireEvent.change(fileInput, {
      target: {
        files: [new File(["receipt"], "receipt.png", { type: "image/png" })],
      },
    });

    const apply = screen.getAllByRole("button", {
      name: "payments.applyPayment",
    }).at(-1);
    if (!apply) throw new Error("missing apply button");
    expect(apply).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/receiptBank.label/), {
      target: { value: "4" },
    });
    expect(apply).toBeEnabled();
    fireEvent.click(apply);

    await waitFor(() => expect(mockedPaymentsApi.uploadReceipt).toHaveBeenCalled());
    const uploadCall = vi.mocked(mockedPaymentsApi.uploadReceipt).mock.calls[0];
    if (!uploadCall) throw new Error("uploadReceipt was not called");
    const [, formData] = uploadCall;
    expect(formData.get("bank_id")).toBe("4");
    expect(formData.get("receipt")).toBeInstanceOf(File);
  });

  it("warns and applies a pending payment from the review modal", async () => {
    renderPage();

    await waitFor(() => expect(screen.getAllByText("#11").length).toBeGreaterThan(0));

    fireEvent.click(screen.getAllByRole("button", { name: "payments.viewPayment" })[0]!!);

    expect(screen.getByText("payments.willMarkAsPaid")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "payments.applyPayment" }));

    expect(screen.getByText("payments.applyWillMarkPaid")).toBeInTheDocument();

    const applyButton = screen
      .getAllByRole("button", { name: "payments.applyPayment" })
      .at(-1);
    if (!applyButton) throw new Error("missing apply button");
    fireEvent.click(applyButton);

    await waitFor(() =>
      expect(mockedPaymentsApi.approve).toHaveBeenCalledWith(11, { paid_amount: 5000 })
    );
  });
});

describe("Payments page status count fallback", () => {
  beforeEach(() => {
    vi.mocked(mockedPaymentsApi.list).mockReset();
    vi.mocked(mockedPaymentsApi.getStats).mockReset();

    vi.mocked(mockedPaymentsApi.getStats).mockResolvedValue({
      pending_this_month: 100,
      collected_this_month: 200,
      total_overdue: 300,
    });
    vi.mocked(mockedPaymentsApi.list).mockImplementation(async (params = {}) => {
      if (params.per_page === 1) {
        const totals: Record<string, number> = {
          all: 9,
          submitted: 3,
          overdue: 2,
          paid: 4,
        };
        return {
          payments: [],
          pagination: { total: totals[params.status || "all"] ?? 0 },
        };
      }
      return {
        payments: [pendingPayment],
        pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
      };
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("loads each missing status total with its own SWR read", async () => {
    renderPage();

    await waitFor(() => {
      expect(mockedPaymentsApi.list).toHaveBeenCalledWith({
        page: 1,
        per_page: 1,
      });
      expect(mockedPaymentsApi.list).toHaveBeenCalledWith({
        page: 1,
        per_page: 1,
        status: "submitted",
      });
      expect(mockedPaymentsApi.list).toHaveBeenCalledWith({
        page: 1,
        per_page: 1,
        status: "overdue",
      });
      expect(mockedPaymentsApi.list).toHaveBeenCalledWith({
        page: 1,
        per_page: 1,
        status: "paid",
      });
    });

    await waitFor(() => {
      expect(
        screen.getByRole("tab", { name: /payments\.tabs\.pending/ })
      ).toHaveTextContent("3");
      expect(
        screen.getByRole("tab", { name: /payments\.tabs\.overdue/ })
      ).toHaveTextContent("2");
      expect(
        screen.getByRole("tab", { name: /payments\.tabs\.approved/ })
      ).toHaveTextContent("4");
    });
  });
});

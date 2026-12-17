// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";
import type { Contract } from "../../types";
import ContractDetail from "./index";
import { contractsApi } from "../../api";
import { projectsApi } from "@/features/projects/api";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";
import en from "@/locales/en.json";
import es from "@/locales/es.json";

expect.extend(matchers);

const getDialogForm = (): HTMLFormElement => {
  const form = screen.getByRole("dialog").querySelector("form");
  if (!form) throw new Error("form not found");
  return form;
};

const baseContract: Contract = {
  id: 16,
  guid: "contract-guid",
  project_id: 1,
  lot_id: 2,
  status: "approved",
  amount: 400000,
  total_paid: 15000,
  balance: -385000,
  payment_term: 12,
  interest_rate: 0,
  financing_type: "direct",
  applicant_name: "Milton Perez",
  applicant_identity: "0506********999",
  applicant_phone: "3184-9999",
  lot_name: "Lote 011",
  project_name: "Residencial Costamar",
  lot_area: 300,
  lot_width: 10,
  lot_length: 30,
  lot_measurement_unit: "m2",
  lot_price: 380000,
  lot_status: "financed",
  lot_address: "Calle Principal, Sector Norte",
  payment_schedule: [
    {
      id: 1,
      status: "pending",
      description: "Cuota 1 de 12",
      due_date: "2026-12-10",
      amount: 3710,
      installment_number: 1,
    },
  ],
  ledger_entries: [],
};

const lotDetails = {
  id: 2,
  project_name: "Residencial Costamar",
  name: "Lote 011",
  status: "financed",
  width: 10,
  length: 30,
  measurement_unit: "m2",
  area: 300,
  price: 380000,
};

const contract = { ...baseContract };

vi.mock("@/contexts/LocaleContext", async () => {
  const { default: en } = await import("@/locales/en.json");
  return {
    useLocale: () => ({
      t: (key: string) =>
        key === "contracts.cancelDescription"
          ? en.contracts.cancelDescription
          : key,
    }),
  };
});

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/shared/ui/ConfirmProvider", () => ({
  confirmDialog: vi.fn(() => Promise.resolve(false)),
}));

const apiGetMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apiClient")>();
  return {
    ...actual,
    apiClient: { ...actual.apiClient, get: apiGetMock },
  };
});

vi.mock("../../api", () => ({
  contractsApi: {
    getByGuid: vi.fn(),
    getDetails: vi.fn(),
    listAssignments: vi.fn(),
    downloadPdf: vi.fn(),
    sendReminder: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    cancel: vi.fn(),
    update: vi.fn(),
    repairSchedule: vi.fn(),
    updateContractConditions: vi.fn(),
  },
}));

vi.mock("@/features/projects/api", () => ({
  projectsApi: {
    getLot: vi.fn(),
    listLotPhotos: vi.fn(async () => ({ photos: [] })),
  },
}));

vi.mock("../../components/ContractDetails/tabs/DocumentsTab", () => ({
  default: () => <div>documents-tab</div>,
}));

function renderDetail({
  role = "admin",
  value = contract,
}: {
  role?: string;
  value?: Contract;
} = {}) {
  vi.mocked(contractsApi.getByGuid).mockResolvedValue({ contract: value });
  vi.mocked(contractsApi.getDetails).mockResolvedValue({ contract: value });
  return render(
    <AuthContext.Provider value={{ user: { role } } as unknown as AuthContextValue}>
      <MemoryRouter initialEntries={["/contracts/contract-guid"]}>
        <Routes>
          <Route path="/contracts/:guid" element={<ContractDetail />} />
          <Route path="/projects/:id" element={<div>project-media</div>} />
          <Route path="/users/:id/edit" element={<div>user-edit</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  apiGetMock.mockImplementation(async (url: string) => {
    const requestUrl = String(url);
    const toId = (value: string) =>
      /^\d+$/.test(value) ? Number(value) : value;
    const detailsMatch = requestUrl.match(
      /^\/api\/v1\/projects\/([^/]+)\/lots\/([^/]+)\/contracts\/([^/?]+)$/
    );
    if (detailsMatch) {
      return contractsApi.getDetails(
        toId(detailsMatch[1]!), toId(detailsMatch[2]!), toId(detailsMatch[3]!)
      );
    }
    const lotMatch = requestUrl.match(
      /^\/api\/v1\/projects\/([^/]+)\/lots\/([^/?]+)$/
    );
    if (lotMatch) {
      return projectsApi.getLot(toId(lotMatch[1]!), toId(lotMatch[2]!));
    }
    const assignmentsMatch = requestUrl.match(
      /^\/api\/v1\/contracts\/([^/]+)\/assignments$/
    );
    if (assignmentsMatch) {
      return contractsApi.listAssignments(assignmentsMatch[1]);
    }
    const contractMatch = requestUrl.match(
      /^\/api\/v1\/contracts\/([^/?]+)$/
    );
    if (contractMatch) {
      return contractsApi.getByGuid(contractMatch[1]);
    }
    throw new Error(`Unexpected GET ${requestUrl}`);
  });
  vi.mocked(contractsApi.getByGuid).mockResolvedValue({ contract });
  vi.mocked(contractsApi.getDetails).mockResolvedValue({ contract });
  vi.mocked(contractsApi.listAssignments).mockResolvedValue({ assignments: [] });
  vi.mocked(contractsApi.downloadPdf).mockResolvedValue(new Blob(["pdf"]));
  vi.mocked(contractsApi.sendReminder).mockResolvedValue(undefined);
  vi.mocked(contractsApi.approve).mockResolvedValue({});
  vi.mocked(contractsApi.reject).mockResolvedValue({});
  vi.mocked(contractsApi.cancel).mockResolvedValue({});
  vi.mocked(contractsApi.update).mockResolvedValue({});
  vi.mocked(contractsApi.repairSchedule).mockResolvedValue({});
  vi.mocked(contractsApi.updateContractConditions).mockResolvedValue({});
  vi.mocked(confirmDialog).mockResolvedValue(false);
  vi.mocked(projectsApi.getLot).mockResolvedValue({
    ...lotDetails,
    lot: lotDetails,
  });
  window.URL.createObjectURL = vi.fn(() => "blob:contract");
  window.URL.revokeObjectURL = vi.fn();
  HTMLAnchorElement.prototype.click = vi.fn();
});

afterEach(() => {
  cleanup();
});

describe("ContractDetail actions", () => {
  it("downloads the contract PDF from the actions menu", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "contracts.downloadPdf" }));

    await waitFor(() => {
      expect(contractsApi.downloadPdf).toHaveBeenCalledWith(16);
    });
  });

  it("sends a reminder from the actions menu", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "contracts.sendReminder" }));

    await waitFor(() => {
      expect(contractsApi.sendReminder).toHaveBeenCalledWith("contract-guid");
    });
  });

  it("does not offer a contract-wide register payment action", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    expect(
      screen.queryByRole("button", { name: "contracts.registerPayment" })
    ).not.toBeInTheDocument();
  });

  it("applies payments only from the schedule rows", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("tab", { name: "contracts.scheduleTab" }));

    expect(
      await screen.findByRole("button", { name: "paymentSchedule.applyPayment" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "contracts.capitalPayment" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "contracts.registerPayment" })
    ).not.toBeInTheDocument();
  });

  it("shows receipt reference, origin account and the view action in the schedule tab", async () => {
    const paidContract = {
      ...contract,
      payment_schedule: [
        {
          ...contract.payment_schedule![0]!,
          status: "paid",
          has_receipt: true,
          receipt_url: "/receipts/payment-1.jpg",
          is_pdf: false,
          authorization_number: "AUTH-778899",
          payer_account_name: "BAC Credomatic ****1234",
          paid_at: "2026-11-05",
        },
      ],
    };
    renderDetail({ value: paidContract });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("tab", { name: "contracts.scheduleTab" }));

    const viewButtons = await screen.findAllByRole("button", {
      name: "paymentSchedule.viewReceipt",
    });
    expect(viewButtons.length).toBeGreaterThan(0);

    fireEvent.click(viewButtons[0]!);

    expect(await screen.findByText("AUTH-778899")).toBeInTheDocument();
    expect(screen.getByText("BAC Credomatic ****1234")).toBeInTheDocument();
  });

  it("keeps the schedule read-only for sellers while allowing receipt review", async () => {
    const pendingWithReceipt = {
      ...contract,
      payment_schedule: [
        {
          ...contract.payment_schedule![0]!,
          has_receipt: true,
          receipt_url: "/receipts/payment-1.jpg",
        },
      ],
    };
    renderDetail({ role: "seller", value: pendingWithReceipt });
    await screen.findByText("contracts.contractNumber");

    expect(
      screen.queryByRole("button", { name: "contracts.registerPayment" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "contracts.scheduleTab" }));

    expect(
      await screen.findByRole("button", { name: "paymentSchedule.viewReceipt" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "paymentSchedule.applyPayment" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "contracts.capitalPayment" })
    ).not.toBeInTheDocument();
  });

  it("renders the lot card with project, area, dimensions, price and status", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    expect(screen.getByText("contracts.lotCard")).toBeInTheDocument();
    expect(screen.getByText("Lote 011")).toBeInTheDocument();
    expect(screen.getByText("Residencial Costamar")).toBeInTheDocument();
    expect(screen.getByText("300 m²")).toBeInTheDocument();
    expect(screen.getByText("10 × 30 m")).toBeInTheDocument();
    expect(screen.getByText("L 380,000")).toBeInTheDocument();
    expect(screen.getByText("financed")).toBeInTheDocument();
    expect(screen.getByText("Calle Principal, Sector Norte")).toBeInTheDocument();
  });

  it("opens the conditions sheet before approving and submits the negotiated values", async () => {
    const pendingContract = {
      ...contract,
      status: "pending",
      payment_schedule: [],
      down_payment: 200000,
      reserve_amount: 120000,
      payment_term: 12,
    };
    renderDetail({ value: pendingContract });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "contracts.approve" }));

    await screen.findByRole("dialog");
    fireEvent.submit(getDialogForm());

    await waitFor(() => {
      expect(contractsApi.approve).toHaveBeenCalledWith(
        1,
        2,
        16,
        expect.objectContaining({
          lot_price: 400000,
          down_payment_percent: 50,
          reserve_amount: 120000,
          payment_term: 12,
        })
      );
    });
    expect(contractsApi.getByGuid).toHaveBeenCalledTimes(2);
  });

  it("lets collaborators approve and reject a pending contract", async () => {
    const pendingContract = {
      ...contract,
      status: "pending",
      payment_schedule: [],
      down_payment: 200000,
      reserve_amount: 120000,
      payment_term: 12,
    };
    renderDetail({ role: "collaborator", value: pendingContract });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "contracts.approve" }));
    await screen.findByRole("dialog");
    fireEvent.submit(getDialogForm());
    await waitFor(() => {
      expect(contractsApi.approve).toHaveBeenCalledWith(
        1,
        2,
        16,
        expect.objectContaining({
          lot_price: 400000,
          down_payment_percent: 50,
          reserve_amount: 120000,
          payment_term: 12,
        })
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    expect(
      screen.getByRole("menuitem", { name: "contracts.reject" })
    ).toBeInTheDocument();
  });

  it("keeps lifecycle actions read-only for sellers", async () => {
    const pendingContract = {
      ...contract,
      status: "pending",
      payment_schedule: [],
    };
    renderDetail({ role: "seller", value: pendingContract });
    await screen.findByText("contracts.contractNumber");

    expect(
      screen.queryByRole("button", { name: "contracts.approve" })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    expect(
      screen.queryByRole("menuitem", { name: "contracts.reject" })
    ).not.toBeInTheDocument();
  });

  it("opens the rejection dialog for a pending contract", async () => {
    const pendingContract = { ...contract, status: "pending" };
    renderDetail({ value: pendingContract });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "contracts.reject" }));

    expect(
      await screen.findByRole("dialog", { name: "contracts.rejectContract" })
    ).toBeInTheDocument();
  });

  it("opens the project media tab from the lot plan action", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "contracts.viewPlan" }));

    expect(await screen.findByText("project-media")).toBeInTheDocument();
  });

  it("opens the client edit surface from the client card pencil", async () => {
    renderDetail({ value: { ...contract, applicant_user_id: 7 } });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "contracts.editClient" }));

    expect(await screen.findByText("user-edit")).toBeInTheDocument();
  });

  it("opens the lot detail sheet from the contract without leaving the page", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "contracts.viewLotShort" }));

    await waitFor(() => {
      expect(projectsApi.getLot).toHaveBeenCalledWith(1, 2);
    });
    expect(
      await screen.findByRole("heading", { name: "projects.lotDetails" })
    ).toBeInTheDocument();
  });

  it.each(["approved", "signed"])(
    "offers the cancel action for a %s contract",
    async (status) => {
      renderDetail({ value: { ...contract, status } });
      await screen.findByText("contracts.contractNumber");

      fireEvent.click(screen.getByRole("button", { name: "common.actions" }));

      expect(
        screen.getByRole("menuitem", { name: "contracts.cancelContract" })
      ).toBeInTheDocument();
    }
  );

  it("explains the cancel consequences in the confirmation", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: "contracts.cancelContract" })
    );

    await waitFor(() => {
      expect(confirmDialog).toHaveBeenCalledTimes(1);
    });
    const options = vi.mocked(confirmDialog).mock.calls[0]![0];
    expect(options.title).toBe("contracts.cancelTitle");
    expect(options.description).toBe(en.contracts.cancelDescription);
    expect(options.description).toMatch(/future installments/i);
    expect(options.description).toMatch(/refunded in the ledger/i);
    expect(options.description).toMatch(/lot will be released/i);
    expect(options.description).toMatch(/commission credit/i);
  });

  it("keeps the same cancel consequences in the Spanish copy", () => {
    expect(es.contracts.cancelDescription).toMatch(/cuotas futuras/i);
    expect(es.contracts.cancelDescription).toMatch(/libro mayor/i);
    expect(es.contracts.cancelDescription).toMatch(/lote quedará liberado/i);
    expect(es.contracts.cancelDescription).toMatch(/crédito de comisión/i);
  });

  it("cancels an approved contract after confirmation and refreshes it", async () => {
    vi.mocked(confirmDialog).mockResolvedValue(true);
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: "contracts.cancelContract" })
    );

    await waitFor(() => {
      expect(contractsApi.cancel).toHaveBeenCalledWith(
        1,
        2,
        16,
        "contracts.cancelNote"
      );
    });
    expect(contractsApi.getByGuid).toHaveBeenCalledTimes(2);
  });

  it.each(["cancelled", "closed"])(
    "does not offer reopen on a %s contract",
    async (status) => {
      renderDetail({ value: { ...contract, status } });
      await screen.findByText("contracts.contractNumber");

      fireEvent.click(screen.getByRole("button", { name: "common.actions" }));

      expect(
        screen.queryByRole("menuitem", { name: /reopen|reabrir/i })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("menuitem", {
          name: "paymentSchedule.reopenContract",
        })
      ).not.toBeInTheDocument();
    }
  );
});

describe("ContractDetail conditions adjustment", () => {
  it("opens the adjustment sheet from the Conditions pencil", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(
      screen.getByRole("button", { name: "contracts.conditions.edit" })
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByLabelText("contracts.adjustConditions.priceLabel")
    ).toHaveValue(400000);
    expect(
      screen.getByLabelText("contracts.adjustConditions.primaAmountLabel")
    ).toHaveValue(200000);
  });

  it("opens the adjustment sheet from the actions menu", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("button", { name: "common.actions" }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: "contracts.adjustConditions.open" })
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("saves the negotiated price and prima and reloads the contract", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(
      screen.getByRole("button", { name: "contracts.conditions.edit" })
    );
    await screen.findByRole("dialog");

    fireEvent.change(
      screen.getByLabelText("contracts.adjustConditions.priceLabel"),
      { target: { value: "420000" } }
    );
    fireEvent.change(
      screen.getByLabelText("contracts.adjustConditions.primaAmountLabel"),
      { target: { value: "168000" } }
    );
    fireEvent.submit(getDialogForm());

    await waitFor(() => {
      expect(contractsApi.updateContractConditions).toHaveBeenCalledWith(
        "contract-guid",
        {
          lot_price: 420000,
          down_payment_percent: 40,
          reserve_amount: 100000,
          payment_term: 12,
        }
      );
    });
    expect(contractsApi.getByGuid).toHaveBeenCalledTimes(2);
  });

  it("blocks a prima below the configured minimum", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(
      screen.getByRole("button", { name: "contracts.conditions.edit" })
    );
    await screen.findByRole("dialog");

    const percentInput = screen.getByLabelText(
      "contracts.adjustConditions.primaAmountLabel"
    );
    fireEvent.change(percentInput, { target: { value: "5000" } });
    expect(percentInput).toHaveValue(5000);
    fireEvent.submit(getDialogForm());

    expect(contractsApi.updateContractConditions).not.toHaveBeenCalled();
    expect(
      screen.getByText("contracts.adjustConditions.percentError")
    ).toBeInTheDocument();
  });

  it("keeps the sheet open when the schedule has payments in review", async () => {
    vi.mocked(contractsApi.updateContractConditions).mockRejectedValueOnce({
      code: "PAYMENTS_IN_REVIEW",
      status: 409,
    });
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(
      screen.getByRole("button", { name: "contracts.conditions.edit" })
    );
    await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", { name: "contracts.adjustConditions.save" })
    );

    expect(
      await screen.findByText("contracts.adjustConditions.paymentsInReview")
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("hides the adjustment entry for cancelled contracts and sellers", async () => {
    const { unmount } = renderDetail({
      value: { ...contract, status: "cancelled" },
    });
    await screen.findByText("contracts.contractNumber");
    expect(
      screen.queryByRole("button", { name: "contracts.conditions.edit" })
    ).not.toBeInTheDocument();
    unmount();

    renderDetail({ role: "seller" });
    await screen.findByText("contracts.contractNumber");
    expect(
      screen.queryByRole("button", { name: "contracts.conditions.edit" })
    ).not.toBeInTheDocument();
  });
});

describe("ContractDetail paid progress", () => {
  it("shows the paid progress on an active contract", async () => {
    renderDetail();
    await screen.findByText("contracts.contractNumber");

    expect(
      screen.getByRole("img", { name: "contracts.paidProgress" })
    ).toBeInTheDocument();
  });

  it("hides the paid progress when the contract is not active", async () => {
    renderDetail({ value: { ...contract, status: "cancelled" } });
    await screen.findByText("contracts.contractNumber");

    expect(
      screen.queryByRole("img", { name: "contracts.paidProgress" })
    ).not.toBeInTheDocument();
  });
});

describe("ContractDetail bank and cash specifics", () => {
  const bankContract = {
    ...baseContract,
    financing_type: "bank",
    bank_id: 4,
    bank_name: "BAC Credomatic",
    down_payment: 90000,
    reserve_amount: 45000,
    max_payment_date: "2027-02-01",
  };

  it("shows the conditional bank row and the prima percentage in the conditions card", async () => {
    renderDetail({ value: { ...bankContract, bank_name: "Banpaís" } });
    await screen.findByText("contracts.contractNumber");

    expect(screen.getByText("contracts.conditions.bank")).toBeInTheDocument();
    expect(screen.getByText("Banpaís")).toBeInTheDocument();
    expect(screen.getByText("contracts.downPayment")).toBeInTheDocument();
    expect(screen.getByText("L 90,000")).toBeInTheDocument();
    expect(screen.getByText("· 23%")).toBeInTheDocument();
    expect(screen.queryByText("contracts.rate")).not.toBeInTheDocument();
    expect(screen.queryByText("contracts.primaBalance")).not.toBeInTheDocument();
    expect(screen.queryByText("contracts.financed")).not.toBeInTheDocument();
  });

  it("keeps zero-prima legacy bank contracts without a prima row", async () => {
    renderDetail({ value: { ...bankContract, down_payment: 0 } });
    await screen.findByText("contracts.contractNumber");

    expect(screen.queryByText("contracts.primaBalance")).not.toBeInTheDocument();
    expect(screen.queryByText("contracts.financed")).not.toBeInTheDocument();
  });

  it("shows the recorded payment date for bank and cash contracts", async () => {
    renderDetail({ value: bankContract });
    await screen.findByText("contracts.contractNumber");

    expect(screen.getByText("contracts.maxPaymentDate")).toBeInTheDocument();
    const dateRow = screen
      .getByText("contracts.maxPaymentDate")
      .closest("div");
    if (!dateRow) throw new Error("date row not found");
    expect(dateRow.textContent).toMatch(/2027/);
  });

  it("offers the repair action for an approved contract with only the reservation payment", async () => {
    renderDetail({
      value: {
        ...bankContract,
        payment_schedule: [
          {
            id: 1,
            status: "pending",
            description: "Pago de Reserva",
            payment_type: "reservation",
            due_date: "2026-12-10",
            amount: 45000,
          },
        ],
      },
    });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("tab", { name: "contracts.scheduleTab" }));

    const repair = await screen.findByRole("button", {
      name: "contracts.repairSchedule",
    });
    fireEvent.click(repair);

    await waitFor(() => {
      expect(contractsApi.repairSchedule).toHaveBeenCalledWith(1, 2, 16);
    });
    expect(contractsApi.getByGuid).toHaveBeenCalledTimes(2);
  });

  it("hides the repair action when the schedule has payments beyond the reservation", async () => {
    renderDetail({ value: bankContract });
    await screen.findByText("contracts.contractNumber");

    fireEvent.click(screen.getByRole("tab", { name: "contracts.scheduleTab" }));
    await screen.findByRole("button", { name: "paymentSchedule.applyPayment" });

    expect(
      screen.queryByRole("button", { name: "contracts.repairSchedule" })
    ).not.toBeInTheDocument();
  });
});

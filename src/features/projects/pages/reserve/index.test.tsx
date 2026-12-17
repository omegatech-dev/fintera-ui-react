import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { Mock } from "vitest";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter } from "react-router-dom";
import { addMonths, format } from "date-fns";
import en from "../../../../locales/en.json";
import Reserve from "./index";
import { projectsApi } from "../../api";
import { paymentsApi } from "../../../payments/api";
import { sellerApi } from "../../../seller/api";
import { usersApi } from "../../../users/api";
import { DEFAULT_GENERAL_SETTINGS } from "@/contexts/generalSettings";

expect.extend(matchers);

const DRAFT_KEY = "fintera:reserve-draft:14:239";

type AnyMock = Mock<(...args: never[]) => unknown>;
const mock = (fn: unknown): AnyMock => fn as AnyMock;

/** Read a labelled form control as an input so `.value` is typed. */
const asInput = (element: HTMLElement): HTMLInputElement =>
  element as HTMLInputElement;

// The wizard derives the cash due date from the chosen months the same way.
const cashDate = (months: number) => format(addMonths(new Date(), months), "yyyy-MM-dd");

const deferred = () => {
  let resolve!: (value: unknown) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<unknown>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const processingKey = (name: string) =>
  `reservations.sellerWizard.processing.${name}`;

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

const navigateMock = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => ({ showToast: vi.fn() }));
const settingsHolder = vi.hoisted(() => ({
  settings: null as Record<string, unknown> | null,
}));

vi.mock("react-router-dom", async () => {
  const { MemoryRouter } = await import("react-router-dom");
  return {
    useParams: () => ({ id: "14", lot_id: "239" }),
    useNavigate: () => navigateMock,
    Link: ({ to, children }: { to: string; children?: ReactNode }) => (
      <a href={to}>{children}</a>
    ),
    MemoryRouter,
  };
});

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t, locale: "en" }),
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => toastMock,
}));

vi.mock("@/contexts/generalSettings", async (importOriginal) => {
  const actual = (await importOriginal()) as {
    DEFAULT_GENERAL_SETTINGS: Record<string, unknown>;
  };
  return {
    ...actual,
    useGeneralSettings: () => ({
      settings: settingsHolder.settings ?? actual.DEFAULT_GENERAL_SETTINGS,
      loading: false,
      update: vi.fn(),
      refresh: vi.fn(),
    }),
  };
});

vi.mock("@/shared/editor/MessageEditor", () => ({
  default: () => <div data-testid="message-editor" />,
}));

vi.mock("framer-motion", () => {
  const Motion = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  );
  return {
    motion: new Proxy({}, { get: () => Motion }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => (
      <>{children}</>
    ),
  };
});

vi.mock("../../api", () => ({
  projectsApi: {
    getLot: vi.fn(),
    get: vi.fn(),
    createContract: vi.fn(),
    listPaymentInstructions: vi.fn(),
  },
  financingPreviewAPI: {
    preview: vi.fn(),
  },
}));

const apiGetMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apiClient")>();
  return {
    ...actual,
    apiClient: { ...actual.apiClient, get: apiGetMock },
  };
});

vi.mock("../../../payments/api", () => ({
  paymentsApi: { uploadReceipt: vi.fn() },
}));

vi.mock("../../../seller/api", () => ({
  sellerApi: { listSellers: vi.fn() },
}));

vi.mock("../../../users/api", () => ({
  usersApi: { list: vi.fn() },
}));

vi.mock("@/features/banks/hooks/useFinancingBanks", () => ({
  useFinancingBanks: () => ({
    banks: [
      {
        id: 1,
        name: "BAC Credomatic",
        reference_down_payment_percent: 10,
        active: true,
      },
    ],
    loading: false,
    error: null,
    retry: vi.fn(),
  }),
}));

import { financingPreviewAPI } from "../../api";

const lot = {
  name: "Lote 3",
  status: "available",
  price: 750000,
};

beforeEach(() => {
  localStorage.clear();
  settingsHolder.settings = {
    ...DEFAULT_GENERAL_SETTINGS,
    down_payment_default_percent: 20,
    require_identity_document: false,
    require_tax_document: false,
  };
  mock(projectsApi.getLot).mockResolvedValue({ lot });
  mock(projectsApi.get).mockResolvedValue({
    project: {
      name: "Portal Mar de Plata",
      direct_financing_markup_percent: 0,
    },
  });
  mock(projectsApi.listPaymentInstructions).mockResolvedValue({
    payment_instructions: [
      {
        id: 3,
        bank_name: "Banco Atlántida",
        beneficiary_name: "Portal Mar de Plata",
        account_number: "741-209-4321",
        account_type: "savings",
        currency: "HNL",
        is_default: false,
      },
      {
        id: 7,
        bank_name: "BAC Credomatic",
        beneficiary_name: "Portal Mar de Plata",
        account_number: "000-102-9988",
        account_type: "checking",
        currency: "HNL",
        is_default: true,
      },
    ],
  });
  mock(sellerApi.listSellers).mockResolvedValue({
    sellers: [{ id: 1, full_name: "Cristofer Mejía", address: "Omoa", sales_count: 12 }],
  });
  mock(usersApi.list).mockResolvedValue({ users: [], pagination: {} });
  mock(financingPreviewAPI.preview).mockRejectedValue({ message: "offline" });
  mock(paymentsApi.uploadReceipt).mockResolvedValue({});
});

beforeEach(() => {
  apiGetMock.mockImplementation(async (url: string) => {
    const match = /^\/api\/v1\/projects\/([^/?]+)\/payment-instructions/.exec(
      String(url)
    );
    if (!match) throw new Error(`Unexpected GET ${String(url)}`);
    return projectsApi.listPaymentInstructions(match[1]!);
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

const renderReserve = () =>
  render(
    <MemoryRouter initialEntries={["/projects/14/lots/239/contracts/create"]}>
      <Reserve />
    </MemoryRouter>
  );

const fillClient = () => {
  fireEvent.click(screen.getByRole("radio", { name: "New" }));
  fireEvent.change(screen.getByLabelText(/Full Name/), {
    target: { value: "Karla Mejía" },
  });
  fireEvent.change(screen.getByLabelText(/Phone/), {
    target: { value: "9999-0000" },
  });
  fireEvent.change(screen.getByLabelText(/Identity/), {
    target: { value: "0801-1990-00001" },
  });
  fireEvent.change(screen.getByLabelText(/RTN/), {
    target: { value: "0801-1990-00999-0" },
  });
};

const reachDocuments = async () => {
  await screen.findByText("Omoa · 12 sales");
  fillClient();
  fireEvent.click(
    screen.getByRole("button", { name: "Continue to financing" })
  );
  await screen.findByRole("heading", { name: "Financing plan" });
  await waitFor(() =>
    expect(asInput(screen.getByLabelText("Initial down payment")).value).toBe("150000")
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Continue to documents" })
  );
  await screen.findByRole("heading", { name: "Documents" });
};

const completeAndSubmit = async () => {
  await reachDocuments();
  fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));
};

const attachReceipt = () => {
  fireEvent.change(screen.getByLabelText("Reservation receipt"), {
    target: {
      files: [new File(["transfer"], "receipt.png", { type: "image/png" })],
    },
  });
  fireEvent.change(screen.getByLabelText(/Originating bank/), {
    target: { value: "1" },
  });
};

describe("Reserve page submit errors", () => {
  it("shows the dedicated message when the API has no active sellers", async () => {
    mock(projectsApi.createContract).mockRejectedValue({
      message: "No hay vendedores activos",
      status: 503,
      code: "NO_ACTIVE_SELLERS",
    });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(
        screen.getByText(t("reservations.errorNoSellers"))
      ).toBeInTheDocument()
    );
    expect(screen.queryByText(t("reservations.errorCreatingContract"))).toBeNull();
  });

  it("falls back to the generic message for other rejections", async () => {
    mock(projectsApi.createContract).mockRejectedValue({
      message: "El lote ya no está disponible",
      status: 422,
    });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(screen.getByText("El lote ya no está disponible")).toBeInTheDocument()
    );
  });

  it("clears the saved draft after a successful create", async () => {
    mock(projectsApi.createContract).mockResolvedValue({ contract: { id: 1 } });
    renderReserve();

    await screen.findByText("Omoa · 12 sales");
    fillClient();
    fireEvent.click(screen.getAllByRole("button", { name: "Save draft" })[0]!);
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();

    await completeAndSubmit();

    await waitFor(() =>
      expect(projectsApi.createContract).toHaveBeenCalledTimes(1)
    );
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("maps IDENTITY_DOCUMENTS_REQUIRED rejections to inline row errors", async () => {
    mock(projectsApi.createContract).mockRejectedValue({
      message: "Faltan documentos",
      status: 422,
      code: "IDENTITY_DOCUMENTS_REQUIRED",
      body: { missing: ["dni", "rtn"] },
    });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(
        screen.getByText(t("reservations.sellerWizard.documentsRequired.identity"))
      ).toBeInTheDocument()
    );
    expect(
      screen.getByText(t("reservations.sellerWizard.documentsRequired.rtn"))
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Faltan documentos")
    ).not.toBeInTheDocument();
    expect(toastMock.showToast).not.toHaveBeenCalled();
  });

  it("keeps the generic banner when the missing kinds are unknown", async () => {
    mock(projectsApi.createContract).mockRejectedValue({
      message: "Faltan documentos",
      status: 422,
      code: "IDENTITY_DOCUMENTS_REQUIRED",
      body: { missing: [] },
    });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(screen.getByText("Faltan documentos")).toBeInTheDocument()
    );
  });

  it("blocks the request before the API when the policy requires documents", async () => {
    settingsHolder.settings = {
      ...DEFAULT_GENERAL_SETTINGS,
    down_payment_default_percent: 20,
      require_identity_document: true,
      require_tax_document: false,
    };
    renderReserve();

    await reachDocuments();

    expect(screen.getByText("Required")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));

    expect(projectsApi.createContract).not.toHaveBeenCalled();
    expect(
      screen.getByText(t("reservations.sellerWizard.documentsRequired.identity"))
    ).toBeInTheDocument();
  });
});

describe("Reserve page reservation receipt upload", () => {
  it("uploads the receipt after the contract is created", async () => {
    mock(projectsApi.createContract).mockResolvedValue({
      contract: { id: 5, reservation_payment: { id: 42 } },
    });
    renderReserve();

    await reachDocuments();
    attachReceipt();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));

    await waitFor(() => expect(paymentsApi.uploadReceipt).toHaveBeenCalledTimes(1));
    const [paymentId, formData] = mock(paymentsApi.uploadReceipt).mock.calls[0]! as unknown as [
      unknown,
      FormData
    ];
    expect(paymentId).toBe(42);
    expect(formData).toBeInstanceOf(FormData);
    expect((formData.get("receipt") as File).name).toBe("receipt.png");
    expect(toastMock.showToast).toHaveBeenCalledWith(
      t("reservations.contractCreatedSuccess"),
      "success"
    );
    await waitFor(
      () => expect(navigateMock).toHaveBeenCalledWith("/projects/14/lots"),
      { timeout: 2500 }
    );
  });

  it("reads the reservation payment id from the top-level payload", async () => {
    mock(projectsApi.createContract).mockResolvedValue({
      reservation_payment: { id: 77 },
    });
    renderReserve();

    await reachDocuments();
    attachReceipt();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));

    await waitFor(() => expect(paymentsApi.uploadReceipt).toHaveBeenCalledTimes(1));
    expect(mock(paymentsApi.uploadReceipt).mock.calls[0]![0]).toBe(77);
  });

  it("keeps the reservation and warns when the receipt upload fails", async () => {
    mock(projectsApi.createContract).mockResolvedValue({
      contract: { id: 5, reservation_payment: { id: 42 } },
    });
    mock(paymentsApi.uploadReceipt).mockRejectedValue({ message: "boom" });
    renderReserve();

    await reachDocuments();
    attachReceipt();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));

    await waitFor(() =>
      expect(toastMock.showToast).toHaveBeenCalledWith(
        t("reservations.receiptUploadWarning"),
        "warning"
      )
    );
    expect(toastMock.showToast).not.toHaveBeenCalledWith(
      t("reservations.contractCreatedSuccess"),
      "success"
    );
    await waitFor(
      () => expect(navigateMock).toHaveBeenCalledWith("/projects/14/lots"),
      { timeout: 2500 }
    );
    expect(projectsApi.createContract).toHaveBeenCalledTimes(1);
  });

  it("skips the upload silently when no payment id is exposed", async () => {
    mock(projectsApi.createContract).mockResolvedValue({ contract: { id: 5 } });
    renderReserve();

    await reachDocuments();
    attachReceipt();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));

    await waitFor(() =>
      expect(toastMock.showToast).toHaveBeenCalledWith(
        t("reservations.contractCreatedSuccess"),
        "success"
      )
    );
    expect(paymentsApi.uploadReceipt).not.toHaveBeenCalled();
    await waitFor(
      () => expect(navigateMock).toHaveBeenCalledWith("/projects/14/lots"),
      { timeout: 2500 }
    );
  });

  it("skips the upload when no receipt was attached", async () => {
    mock(projectsApi.createContract).mockResolvedValue({
      contract: { id: 5, reservation_payment: { id: 42 } },
    });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(toastMock.showToast).toHaveBeenCalledWith(
        t("reservations.contractCreatedSuccess"),
        "success"
      )
    );
    expect(paymentsApi.uploadReceipt).not.toHaveBeenCalled();
  });
});

describe("Reserve page processing overlay", () => {
  it("moves from creating to receipt and then opens the created contract", async () => {
    const create = deferred();
    const upload = deferred();
    mock(projectsApi.createContract).mockReturnValue(create.promise);
    mock(paymentsApi.uploadReceipt).mockReturnValue(upload.promise);
    renderReserve();

    await reachDocuments();
    attachReceipt();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));

    const creatingDialog = await screen.findByRole("dialog");
    expect(
      within(creatingDialog).getByText(t(processingKey("title")))
    ).toBeInTheDocument();
    expect(
      within(creatingDialog)
        .getByText(t(processingKey("stepCreate")))
        .closest("li")
    ).toHaveAttribute("data-state", "active");
    expect(
      within(creatingDialog).queryByText(t(processingKey("stepReceipt")))
    ).not.toBeInTheDocument();

    create.resolve({
      contract: {
        id: 5,
        guid: "contract-5",
        reservation_payment: { id: 42 },
      },
    });

    await waitFor(() =>
      expect(
        within(screen.getByRole("dialog"))
          .getByText(t(processingKey("stepReceipt")))
          .closest("li")
      ).toHaveAttribute("data-state", "active")
    );
    expect(paymentsApi.uploadReceipt).toHaveBeenCalledWith(
      42,
      expect.any(FormData)
    );
    expect(
      within(screen.getByRole("dialog"))
        .getByText(t(processingKey("stepCreate")))
        .closest("li")
    ).toHaveAttribute("data-state", "done");

    upload.resolve({});

    expect(
      await screen.findByText(t(processingKey("successTitle")))
    ).toBeInTheDocument();
    await waitFor(
      () => expect(navigateMock).toHaveBeenCalledWith("/contracts/contract-5"),
      { timeout: 2500 }
    );
  });

  it("falls back to the lots list when the created contract has no guid", async () => {
    mock(projectsApi.createContract).mockResolvedValue({ contract: { id: 5 } });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(projectsApi.createContract).toHaveBeenCalledTimes(1)
    );
    expect(
      await screen.findByText(t(processingKey("successTitle")))
    ).toBeInTheDocument();
    await waitFor(
      () => expect(navigateMock).toHaveBeenCalledWith("/projects/14/lots"),
      { timeout: 2500 }
    );
  });

  it("closes the overlay and keeps the wizard when creation fails", async () => {
    const create = deferred();
    mock(projectsApi.createContract).mockReturnValue(create.promise);
    renderReserve();

    await reachDocuments();
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));
    await screen.findByRole("dialog");

    create.reject({ message: "El lote ya no está disponible", status: 422 });

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(
      await screen.findByText("El lote ya no está disponible")
    ).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(navigateMock).not.toHaveBeenCalled();
  });
});

describe("Reserve page financing payload", () => {
  const reachFinancingStep = async () => {
    await screen.findByText("Omoa · 12 sales");
    fillClient();
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to financing" })
    );
    await screen.findByRole("heading", { name: "Financing plan" });
  };

  const reachDocumentsStep = async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to documents" })
    );
    await screen.findByRole("heading", { name: "Documents" });
    fireEvent.click(screen.getByRole("button", { name: "Create reservation" }));
  };

  it("sends the bank down payment without a payment date", async () => {
    mock(projectsApi.createContract).mockResolvedValue({ contract: { id: 1 } });
    renderReserve();

    await reachFinancingStep();
    fireEvent.click(screen.getByRole("radio", { name: "Bank" }));
    fireEvent.change(screen.getByLabelText(/Financing bank/), {
      target: { value: "1" },
    });
    await reachDocumentsStep();

    await waitFor(() =>
      expect(projectsApi.createContract).toHaveBeenCalledTimes(1)
    );
    const [, , formData] = (mock(projectsApi.createContract).mock.calls[0] ?? []) as unknown as [unknown, unknown, FormData];
    expect(formData.get("contract[financing_type]")).toBe("bank");
    expect(formData.get("contract[bank_id]")).toBe("1");
    expect(formData.get("contract[down_payment]")).toBe("75000");
    expect(formData.get("contract[reserve_amount]")).toBe("75000");
    expect(formData.has("contract[max_payment_date]")).toBe(false);
  });

  it("sends the declared prima and the derived date from the configured cash window", async () => {
    settingsHolder.settings = {
      ...DEFAULT_GENERAL_SETTINGS,
    down_payment_default_percent: 20,
      require_identity_document: false,
      require_tax_document: false,
      cash_payment_due_months: 9,
    };
    mock(projectsApi.createContract).mockResolvedValue({ contract: { id: 1 } });
    renderReserve();

    await reachFinancingStep();
    fireEvent.click(screen.getByRole("radio", { name: "Cash" }));
    await reachDocumentsStep();

    await waitFor(() =>
      expect(projectsApi.createContract).toHaveBeenCalledTimes(1)
    );
    const [, , formData] = (mock(projectsApi.createContract).mock.calls[0] ?? []) as unknown as [unknown, unknown, FormData];
    expect(formData.get("contract[financing_type]")).toBe("cash");
    expect(formData.get("contract[down_payment]")).toBe("150000");
    expect(formData.get("contract[reserve_amount]")).toBe("100000");
    // The date is derived from the setting, never typed or chosen by the seller.
    expect(formData.get("contract[max_payment_date]")).toBe(cashDate(9));
  });
});

describe("Reserve page client identity and payment accounts", () => {
  it("sends the identity and RTN as digits only", async () => {
    mock(projectsApi.createContract).mockResolvedValue({ contract: { id: 1 } });
    renderReserve();

    await completeAndSubmit();

    await waitFor(() =>
      expect(projectsApi.createContract).toHaveBeenCalledTimes(1)
    );
    const [, , formData] = (mock(projectsApi.createContract).mock.calls[0] ?? []) as unknown as [unknown, unknown, FormData];
    expect(formData.get("user[identity]")).toBe("0801199000001");
    expect(formData.get("user[rtn]")).toBe("08011990009990");
  });

  it("lists the project payment accounts with the default first and copies their details", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    renderReserve();

    await reachDocuments();

    expect(
      screen.getByText(t("reservations.sellerWizard.paymentAccountsTitle"))
    ).toBeInTheDocument();
    const list = screen
      .getByText(t("reservations.sellerWizard.paymentAccountsTitle"))
      .closest("section")!;
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText("BAC Credomatic")).toBeInTheDocument();
    expect(within(items[1]!).getByText("Banco Atlántida")).toBeInTheDocument();

    fireEvent.click(
      within(items[0]!).getByRole("button", { name: "Copy details" })
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = String(writeText.mock.calls[0]![0]);
    expect(copied).toContain("000-102-9988");
    expect(toastMock.showToast).toHaveBeenCalledWith(
      "Copied to clipboard",
      "success"
    );
  });
});

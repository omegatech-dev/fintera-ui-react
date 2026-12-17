import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import Upload from "./index";
import { paymentsApi } from "../../../payments/api";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("react-router-dom", () => ({
  useParams: () => ({ paymentId: "42" }),
  useNavigate: () => vi.fn(),
}));

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

vi.mock("@/features/banks/hooks/useFinancingBanks", () => ({
  useFinancingBanks: () => ({
    banks: [{ id: 1, name: "BAC Credomatic" }],
    loading: false,
    error: null,
  }),
}));

vi.mock("../../../payments/api", () => ({
  paymentsApi: { uploadReceipt: vi.fn() },
}));

const uploadReceiptMock = vi.mocked(paymentsApi.uploadReceipt);

beforeEach(() => {
  vi.clearAllMocks();
  uploadReceiptMock.mockResolvedValue({ message: "ok" });
});

describe("financing receipt upload", () => {
  it("requires the originating bank before uploading", async () => {
    render(<Upload />);

    fireEvent.change(screen.getByLabelText("payments.receiptFileLabel"), {
      target: {
        files: [new File(["receipt"], "receipt.pdf", { type: "application/pdf" })],
      },
    });

    const submit = screen.getByRole("button", {
      name: "payments.uploadReceipt",
    });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/receiptBank.label/), {
      target: { value: "1" },
    });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() =>
      expect(paymentsApi.uploadReceipt).toHaveBeenCalledTimes(1)
    );
    const [paymentId, formData] = uploadReceiptMock.mock.calls[0]!;
    expect(paymentId).toBe("42");
    expect(formData.get("bank_id")).toBe("1");
    expect(formData.get("receipt")).toBeInstanceOf(File);
  });

  it("sends the free-text name for an other bank", async () => {
    render(<Upload />);

    fireEvent.change(screen.getByLabelText("payments.receiptFileLabel"), {
      target: {
        files: [new File(["receipt"], "receipt.pdf", { type: "application/pdf" })],
      },
    });
    fireEvent.change(screen.getByLabelText(/receiptBank.label/), {
      target: { value: "other" },
    });
    fireEvent.change(screen.getByLabelText(/receiptBank.otherName/), {
      target: { value: "Banco del Pacífico" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "payments.uploadReceipt" })
    );

    await waitFor(() =>
      expect(paymentsApi.uploadReceipt).toHaveBeenCalledTimes(1)
    );
    const [, formData] = uploadReceiptMock.mock.calls[0]!;
    expect(formData.get("bank_name")).toBe("Banco del Pacífico");
    expect(formData.has("bank_id")).toBe(false);
  });
});

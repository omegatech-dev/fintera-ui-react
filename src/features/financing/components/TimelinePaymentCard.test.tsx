import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import TimelinePaymentCard from "./TimelinePaymentCard";
import { paymentsApi } from "@/features/payments/api";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/features/banks/hooks/useFinancingBanks", () => ({
  useFinancingBanks: () => ({
    banks: [{ id: 1, name: "BAC Credomatic" }],
    loading: false,
    error: null,
  }),
}));

vi.mock("@/features/payments/api", () => ({
  paymentsApi: { uploadReceipt: vi.fn() },
}));

const uploadReceiptMock = vi.mocked(paymentsApi.uploadReceipt);

const payment = {
  id: 42,
  amount: 50000,
  due_date: "2027-01-10",
  status: "pending",
  description: "Cuota 1 de 12",
  contract: { currency: "HNL" },
};

beforeEach(() => {
  vi.clearAllMocks();
  uploadReceiptMock.mockResolvedValue({ message: "ok" });
});

describe("TimelinePaymentCard receipt bank", () => {
  it("blocks the upload until the originating bank is selected", async () => {
    render(<TimelinePaymentCard payment={payment} />);

    fireEvent.click(
      screen.getByRole("button", { name: "payments.uploadReceipt" })
    );

    const fileInput = document.getElementById("receipt-upload")!;
    fireEvent.change(fileInput, {
      target: {
        files: [new File(["receipt"], "receipt.pdf", { type: "application/pdf" })],
      },
    });

    const confirm = screen.getByRole("button", { name: "payments.confirm" });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/receiptBank.label/), {
      target: { value: "1" },
    });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(paymentsApi.uploadReceipt).toHaveBeenCalledTimes(1)
    );
    const [paymentId, formData] = uploadReceiptMock.mock.calls[0]!;
    expect(paymentId).toBe(42);
    expect(formData.get("bank_id")).toBe("1");
    expect(formData.get("receipt")).toBeInstanceOf(File);
  });
});

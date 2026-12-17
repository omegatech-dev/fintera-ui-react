import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import ReceiptBankField from "./ReceiptBankField";
import { isReceiptBankValid, resolveReceiptBank } from "./receiptBank";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

const banks = [
  { id: 1, name: "BAC Credomatic" },
  { id: 2, name: "Banco Atlántida" },
];

describe("receipt bank rules", () => {
  it("requires a registry bank or a free-text name", () => {
    expect(isReceiptBankValid("", "")).toBe(false);
    expect(isReceiptBankValid("other", "")).toBe(false);
    expect(isReceiptBankValid("other", "Banco del Pacífico")).toBe(true);
    expect(isReceiptBankValid("1", "")).toBe(true);
  });

  it("never sends both references", () => {
    expect(resolveReceiptBank("1", "Banco del Pacífico")).toEqual({
      bank_id: "1",
    });
    expect(resolveReceiptBank("other", " Banco del Pacífico ")).toEqual({
      bank_name: "Banco del Pacífico",
    });
  });
});

describe("ReceiptBankField", () => {
  it("lists the registry banks plus Other", () => {
    render(
      <ReceiptBankField banks={banks} onChange={vi.fn()} required />
    );

    expect(screen.getByRole("option", { name: "BAC Credomatic" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Banco Atlántida" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "receiptBank.other" })).toBeInTheDocument();
  });

  it("reveals the free-text name when Other is selected", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ReceiptBankField banks={banks} onChange={onChange} required />
    );

    fireEvent.change(screen.getByLabelText(/receiptBank.label/), {
      target: { value: "other" },
    });
    expect(onChange).toHaveBeenCalledWith({ bankId: "other", bankName: "" });

    rerender(
      <ReceiptBankField
        banks={banks}
        bankId="other"
        bankName=""
        onChange={onChange}
        required
      />
    );
    fireEvent.change(screen.getByLabelText(/receiptBank\.otherName/), {
      target: { value: "Banco del Pacífico" },
    });
    expect(onChange).toHaveBeenCalledWith({
      bankId: "other",
      bankName: "Banco del Pacífico",
    });
  });

  it("renders the inline error", () => {
    render(
      <ReceiptBankField
        banks={banks}
        onChange={vi.fn()}
        error="receiptBank.required"
        required
      />
    );

    expect(screen.getByText("receiptBank.required")).toBeInTheDocument();
  });
});

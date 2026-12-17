import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import AdjustConditionsSheet from "./AdjustConditionsSheet";
import en from "@/locales/en.json";
import type { Contract } from "../types";

const getValue = (object: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((current, key) => {
    if (current && typeof current === "object") {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, object);

const t = (key: string, params: Record<string, unknown> = {}): string => {
  const value = getValue(en, key) ?? key;
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    typeof value === "string" ? value : key
  );
};

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t, locale: "en" }),
}));

const contract: Contract = {
  id: 16,
  guid: "contract-guid",
  status: "approved",
  financing_type: "direct",
  payment_term: 12,
  amount: 400000,
  lot_price: 400000,
  down_payment: 200000,
  reserve_amount: 15000,
  lot_name: "Lote 011",
  payment_schedule: [
    { id: 1, status: "paid", payment_type: "reservation", amount: 15000, due_date: "2026-11-10" },
    { id: 2, status: "pending", payment_type: "installment", installment_number: 1, amount: 17539, due_date: "2026-12-01" },
    { id: 3, status: "pending", payment_type: "installment", installment_number: 2, amount: 17539, due_date: "2027-01-01" },
  ],
};

const getForm = (): HTMLFormElement => {
  const form = screen.getByRole("dialog").querySelector("form");
  if (!form) throw new Error("form not found");
  return form;
};

const renderSheet = (props: Record<string, unknown> = {}) =>
  render(
    <AdjustConditionsSheet
      open
      contract={contract}
      onClose={vi.fn()}
      onSubmit={vi.fn()}
      {...props}
    />
  );

describe("AdjustConditionsSheet", () => {
  it("previews the recalculated direct plan", () => {
    renderSheet();

    expect(
      screen.getByLabelText("Lot price")
    ).toHaveValue(400000);
    expect(
      screen.getByLabelText("Down payment amount (L)")
    ).toHaveValue(200000);
    expect(screen.getByText("Monthly installment")).toBeInTheDocument();
    expect(screen.getAllByText(/16,666\.67/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/pending installments are regenerated/)
    ).toBeInTheDocument();
  });

  it("warns without blocking when the negotiated price equals the cash price", () => {
    const onSubmit = vi.fn();
    renderSheet({ onSubmit });

    const warning = screen.getByText(/negotiated price/i);
    expect(warning.closest("[role='status']")).not.toBeNull();
    expect(warning).toHaveTextContent(/400,000/);

    fireEvent.submit(getForm());
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ lot_price: 400000 })
    );
  });

  it("warns when the negotiated price is below the cash price", () => {
    renderSheet();

    fireEvent.change(screen.getByLabelText("Lot price"), {
      target: { value: "380000" },
    });

    expect(
      screen.getByText(/negotiated price .* at or below the lot's cash price/i)
    ).toBeInTheDocument();
  });

  it("does not warn when the negotiated price is above the cash price", () => {
    renderSheet();

    fireEvent.change(screen.getByLabelText("Lot price"), {
      target: { value: "420000" },
    });

    expect(
      screen.queryByText(/negotiated price .* at or below the lot's cash price/i)
    ).not.toBeInTheDocument();
  });

  it("moves the down payment range in 5,000 steps and keeps it in sync", () => {
    renderSheet();

    const slider = screen.getByRole("slider", { name: /Down payment range/ });
    expect(slider).toHaveAttribute("min", "40000");
    expect(slider).toHaveAttribute("max", "320000");
    expect(slider).toHaveAttribute("step", "5000");

    fireEvent.change(slider, { target: { value: "150000" } });

    expect(
      screen.getByLabelText("Down payment amount (L)")
    ).toHaveValue(150000);
    expect(screen.getByText("37.5%")).toBeInTheDocument();
  });

  it("shows the paid amount and regenerated count in the warning", () => {
    renderSheet();

    const warning = screen.getByText(/pending installments are regenerated/);
    expect(warning.closest("[role='alert']")!.textContent).toMatch(/15,000/);
    expect(warning.closest("[role='alert']")!.textContent).toMatch(/2/);
  });

  it("uses a non-reference range from the settings for validation", () => {
    const onSubmit = vi.fn();
    renderSheet({ minPercent: 25, maxPercent: 75, onSubmit });

    const amount = screen.getByLabelText("Down payment amount (L)");
    fireEvent.change(amount, { target: { value: "90000" } });
    fireEvent.submit(getForm());

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(/must sit between 25% and 75%/)
    ).toBeInTheDocument();
  });

  it("submits the negotiated price and percentage as numbers", () => {
    const onSubmit = vi.fn();
    renderSheet({ onSubmit });

    fireEvent.change(
      screen.getByLabelText("Lot price"),
      { target: { value: "420000" } }
    );
    fireEvent.change(
      screen.getByLabelText("Down payment amount (L)"),
      { target: { value: "168000" } }
    );
    fireEvent.submit(getForm());

    expect(onSubmit).toHaveBeenCalledWith({
      lot_price: 420000,
      down_payment_percent: 40,
      payment_term: 12,
    });
  });

  it("shows the bank plan shape without an installment row", () => {
    renderSheet({ contract: { ...contract, financing_type: "bank" } });

    expect(
      screen.queryByText("Monthly installment")
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("2 pending payments")
    ).toBeInTheDocument();
  });

  it("approves with the negotiated reserve and term", () => {
    const onSubmit = vi.fn();
    renderSheet({
      mode: "approve",
      onSubmit,
      contract: { ...contract, payment_schedule: [] },
    });

    fireEvent.change(screen.getByLabelText("Reservation"), {
      target: { value: "100000" },
    });
    fireEvent.change(screen.getByLabelText("Term"), {
      target: { value: "18" },
    });
    fireEvent.submit(getForm());

    expect(onSubmit).toHaveBeenCalledWith({
      lot_price: 400000,
      down_payment_percent: 50,
      reserve_amount: 100000,
      payment_term: 18,
    });
  });

  it("blocks a reservation below its share of the prima", () => {
    const onSubmit = vi.fn();
    renderSheet({
      mode: "approve",
      onSubmit,
      contract: { ...contract, payment_schedule: [] },
    });
    fireEvent.change(screen.getByLabelText("Reservation"), {
      target: { value: "50000" },
    });
    fireEvent.submit(getForm());

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText(/must be at least 50% of the down payment/)
    ).toBeInTheDocument();
  });

  it("locks the reservation when its payment is already paid", () => {
    renderSheet({
      mode: "approve",
      contract: {
        ...contract,
        payment_schedule: [
          {
            id: 1,
            status: "paid",
            payment_type: "reservation",
            amount: 15000,
            due_date: "2026-11-10",
          },
        ],
      },
    });

    expect(screen.getByLabelText("Reservation")).toBeDisabled();
  });

  it("does not offer a term input for bank financing", () => {
    renderSheet({
      mode: "approve",
      contract: { ...contract, financing_type: "bank" },
    });

    expect(screen.queryByLabelText("Term")).not.toBeInTheDocument();
    expect(
      screen.getByText("The schedule is generated when you approve with these conditions.")
    ).toBeInTheDocument();
  });

  it("keeps the save error visible", () => {
    renderSheet({ submitError: "payments in review" });

    expect(screen.getByText("payments in review")).toBeInTheDocument();
  });
});

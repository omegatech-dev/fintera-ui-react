import { describe, it, expect } from "vitest";
import {
  computeConditionsPlan,
  firstPendingDueDate,
  paidScheduleAmount,
  pendingScheduleRows,
} from "./conditionsPlan";

describe("computeConditionsPlan", () => {
  it("recalculates a direct plan without interest", () => {
    const plan = computeConditionsPlan({
      lotPrice: 400000,
      downPaymentPercent: 50,
      paymentTerm: 12,
      financingType: "direct",
    });

    expect(plan.prima).toBe(200000);
    expect(plan.financed).toBe(200000);
    expect(plan.installment).toBeCloseTo(16666.67, 2);
    expect(plan.direct).toBe(true);
  });

  it("rounds the installment to cents", () => {
    const plan = computeConditionsPlan({
      lotPrice: 400000,
      downPaymentPercent: 33,
      paymentTerm: 12,
      financingType: "direct",
    });

    expect(plan.prima).toBe(132000);
    expect(plan.financed).toBe(268000);
    expect(plan.installment).toBeCloseTo(22333.33, 2);
  });

  it("does not produce an installment series for bank or cash", () => {
    const bank = computeConditionsPlan({
      lotPrice: 400000,
      downPaymentPercent: 50,
      paymentTerm: 6,
      financingType: "bank",
    });

    expect(bank.direct).toBe(false);
    expect(bank.installment).toBeNull();
    expect(bank.prima).toBe(200000);
    expect(bank.financed).toBe(200000);
  });

  it("clamps the percentage and ignores zero or negative prices", () => {
    expect(
      computeConditionsPlan({ lotPrice: 0, downPaymentPercent: 50 }).prima
    ).toBe(0);
    expect(
      computeConditionsPlan({
        lotPrice: 100000,
        downPaymentPercent: 140,
        financingType: "direct",
        paymentTerm: 10,
      }).prima
    ).toBe(100000);
  });
});

describe("schedule helpers", () => {
  const schedule = [
    { id: 1, status: "paid", payment_type: "reservation", amount: 15000, due_date: "2026-11-10" },
    { id: 2, status: "pending", payment_type: "down_payment", amount: 185000, due_date: "2026-11-25" },
    { id: 3, status: "overdue", payment_type: "installment", amount: 17539, due_date: "2026-12-01" },
    { id: 4, status: "cancelled", payment_type: "installment", amount: 17539, due_date: "2027-01-01" },
  ];

  it("counts only unpaid rows", () => {
    expect(pendingScheduleRows(schedule).map((row) => row.id)).toEqual([2, 3]);
  });

  it("sums paid rows", () => {
    expect(paidScheduleAmount(schedule)).toBe(15000);
  });

  it("returns the first pending due date", () => {
    expect(firstPendingDueDate(schedule)).toBe("2026-11-25");
    expect(firstPendingDueDate([])).toBeNull();
  });
});

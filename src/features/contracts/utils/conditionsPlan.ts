import type { NumericInput, PaymentScheduleRow } from "../types";

export interface ConditionsPlanInput {
  lotPrice: NumericInput;
  downPaymentPercent: NumericInput;
  paymentTerm?: NumericInput;
  financingType?: unknown;
}

export interface ConditionsPlan {
  price: number;
  percent: number;
  prima: number;
  financed: number;
  term: number;
  direct: boolean;
  installment: number | null;
}

const round2 = (value: NumericInput): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const normalizePercent = (value: NumericInput): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(Math.max(parsed, 0), 100);
};

export const computeConditionsPlan = ({
  lotPrice,
  downPaymentPercent,
  paymentTerm,
  financingType,
}: ConditionsPlanInput): ConditionsPlan => {
  const price = Math.max(Number(lotPrice) || 0, 0);
  const percent = normalizePercent(downPaymentPercent);
  const prima = round2((price * percent) / 100);
  const financed = Math.max(round2(price - prima), 0);
  const term = Math.max(Math.trunc(Number(paymentTerm) || 0), 0);
  const direct = String(financingType || "").toLowerCase() === "direct";
  const installment = direct && term > 0 ? round2(financed / term) : null;

  return { price, percent, prima, financed, term, direct, installment };
};

export const pendingScheduleRows = (
  schedule: readonly PaymentScheduleRow[] | null | undefined
): PaymentScheduleRow[] =>
  (Array.isArray(schedule) ? schedule : []).filter((row) => {
    const status = String(row?.status || "pending").toLowerCase();
    return status !== "paid" && status !== "cancelled" && status !== "canceled";
  });

export const paidScheduleAmount = (
  schedule: readonly PaymentScheduleRow[] | null | undefined
): number =>
  (Array.isArray(schedule) ? schedule : []).reduce((sum, row) => {
    if (String(row?.status || "").toLowerCase() !== "paid") return sum;
    return sum + Number(row.paid_amount ?? row.amount ?? 0);
  }, 0);

export const firstPendingDueDate = (
  schedule: readonly PaymentScheduleRow[] | null | undefined
): string | null => {
  const dates = pendingScheduleRows(schedule)
    .map((row) => row?.due_date)
    .filter((date): date is string => Boolean(date))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  return dates[0] || null;
};

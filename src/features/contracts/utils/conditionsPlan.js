const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const normalizePercent = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(Math.max(parsed, 0), 100);
};

export const computeConditionsPlan = ({
  lotPrice,
  downPaymentPercent,
  paymentTerm,
  financingType,
}) => {
  const price = Math.max(Number(lotPrice) || 0, 0);
  const percent = normalizePercent(downPaymentPercent);
  const prima = round2((price * percent) / 100);
  const financed = Math.max(round2(price - prima), 0);
  const term = Math.max(Math.trunc(Number(paymentTerm) || 0), 0);
  const direct = String(financingType || "").toLowerCase() === "direct";
  const installment = direct && term > 0 ? round2(financed / term) : null;

  return { price, percent, prima, financed, term, direct, installment };
};

export const pendingScheduleRows = (schedule) =>
  (Array.isArray(schedule) ? schedule : []).filter((row) => {
    const status = String(row?.status || "pending").toLowerCase();
    return status !== "paid" && status !== "cancelled" && status !== "canceled";
  });

export const paidScheduleAmount = (schedule) =>
  (Array.isArray(schedule) ? schedule : []).reduce((sum, row) => {
    if (String(row?.status || "").toLowerCase() !== "paid") return sum;
    return sum + Number(row.paid_amount ?? row.amount ?? 0);
  }, 0);

export const firstPendingDueDate = (schedule) => {
  const dates = pendingScheduleRows(schedule)
    .map((row) => row?.due_date)
    .filter(Boolean)
    .sort((a, b) => new Date(a) - new Date(b));
  return dates[0] || null;
};

import { addDays, addMonths } from "date-fns";

export const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export const clampValue = (value, min, max) => {
  const number = Number(value);
  const floor = Number.isFinite(Number(min)) ? Number(min) : 0;
  const ceiling = Number.isFinite(Number(max)) ? Number(max) : floor;
  if (!Number.isFinite(number)) return floor;
  if (ceiling < floor) return floor;
  return Math.min(Math.max(number, floor), ceiling);
};

export const roundToNearest = (value, step) => {
  const number = Number(value);
  const size = Number(step);
  if (!Number.isFinite(number) || !Number.isFinite(size) || size <= 0) {
    return 0;
  }
  return Math.round(number / size) * size;
};

/**
 * Direct financing adds the project markup to the lot's list price and rounds
 * to the nearest 1,000, matching the API's pricing rule.
 */
export const applyDirectMarkup = (listPrice, markupPercent) => {
  const price = Number(listPrice);
  const markup = Number(markupPercent);
  if (!Number.isFinite(price) || price <= 0) return 0;
  const percent = Number.isFinite(markup) ? markup : 0;
  return roundToNearest(price * (1 + percent / 100), 1000);
};

/**
 * Direct installments are rounded to the nearest 100 and the last one absorbs
 * the remainder so the rows sum to the financed amount. A rounded-to-zero base
 * falls back to the exact division for tiny plans.
 */
export const installmentAmounts = (financedAmount, term) => {
  const total = Math.max(toNumber(financedAmount), 0);
  const months = Math.round(toNumber(term));
  if (!Number.isFinite(months) || months <= 0) {
    return { regular: 0, amounts: [] };
  }
  let regular = roundToNearest(total / months, 100);
  if (regular <= 0) regular = total / months;
  if (!Number.isFinite(regular) || regular <= 0) {
    return { regular: 0, amounts: [] };
  }
  const amounts = Array.from({ length: months }, () => regular);
  const last = total - regular * (months - 1);
  amounts[months - 1] = Math.max(0, last);
  return { regular, amounts };
};

export const percentOf = (amount, price) => {
  const total = toNumber(price);
  if (total <= 0) return 0;
  return Math.round((toNumber(amount) / total) * 100);
};

export const formatCurrency = (value, currency) => {
  if (value === null || value === undefined) return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

const toLocalDate = (value) => {
  if (value instanceof Date) return value;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  return new Date(value);
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = toLocalDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const buildPaymentPlan = ({
  price,
  financedPrice,
  prima,
  reserve,
  term,
  downPaymentDueDays,
  today = new Date(),
}) => {
  const totalTerm = Math.max(Math.trunc(toNumber(term)), 0);
  const contractPrice = toNumber(financedPrice) || toNumber(price);
  const financed = Math.max(contractPrice - toNumber(prima), 0);
  const { regular, amounts } = installmentAmounts(financed, totalTerm);
  const monthly = totalTerm > 0 ? regular : 0;
  const primaBalance = Math.max(toNumber(prima) - toNumber(reserve), 0);
  const firstDate = addMonths(today, 1);
  const secondDate = addMonths(today, 2);
  const primaDate = addDays(today, Math.max(toNumber(downPaymentDueDays), 0));
  const remaining = amounts.slice(2);

  return {
    source: "local",
    term: totalTerm,
    financed,
    monthly,
    primaBalance,
    reserveAmount: toNumber(reserve),
    reserveDate: null,
    firstDate,
    secondDate,
    firstAmount: amounts[0] ?? 0,
    secondAmount: amounts[1] ?? 0,
    primaDate,
    dueDay: firstDate.getDate(),
    remainingCount: Math.max(totalTerm - 2, 0),
    remainingAmount: remaining.reduce((sum, value) => sum + value, 0),
    paymentCount: totalTerm > 0 ? totalTerm + 1 + (primaBalance > 0 ? 1 : 0) : 0,
  };
};

/**
 * Builds the payment plan for the single-balance modalities. Bank and cash
 * both schedule reservation + prima balance + one balance payment of
 * price − prima; only the balance date differs: bank coordinates it with the
 * bank (no known date), cash uses the configured cash payment window.
 */
export const buildBalancePlan = ({
  price,
  reserve,
  prima,
  maxPaymentDate,
  financingType,
  downPaymentDueDays,
  today = new Date(),
}) => {
  const isBank = financingType === "bank";
  const reserveAmount = toNumber(reserve);
  const primaBalance = Math.max(toNumber(prima) - reserveAmount, 0);
  const balance = Math.max(toNumber(price) - toNumber(prima), 0);

  return {
    source: "local",
    term: 0,
    financed: balance,
    monthly: 0,
    primaBalance,
    reserveAmount,
    reserveDate: null,
    firstDate: null,
    secondDate: null,
    firstAmount: 0,
    secondAmount: 0,
    primaDate: addDays(today, Math.max(toNumber(downPaymentDueDays), 0)),
    balance,
    balanceDate: isBank ? null : maxPaymentDate || null,
    dueDay: 0,
    remainingCount: 0,
    remainingAmount: 0,
    paymentCount: 2 + (primaBalance > 0 ? 1 : 0),
  };
};

/**
 * Maps the public financing preview payload to the same plan shape as
 * buildPaymentPlan, so the payment table renders either source. Returns null
 * for anything that does not look like a preview so callers can fall back to
 * the local plan.
 */
export const buildPreviewPlan = (preview) => {
  if (!preview || !Array.isArray(preview.payments) || preview.payments.length === 0) {
    return null;
  }
  const summary =
    preview.summary && typeof preview.summary === "object" ? preview.summary : {};
  const reservation = preview.payments.find(
    (payment) => payment?.payment_type === "reservation"
  );
  const primaPayment = preview.payments.find(
    (payment) => payment?.payment_type === "down_payment"
  );
  const fullPayment = preview.payments.find(
    (payment) => payment?.payment_type === "full"
  );
  const installments = preview.payments.filter(
    (payment) => payment?.payment_type === "installment"
  );

  // Bank/cash previews carry a single "full" row (and the prima row when the
  // modality declares a prima) instead of monthly installments, so they map
  // to the balance-plan shape of buildBalancePlan.
  if (fullPayment || installments.length === 0) {
    return {
      source: "preview",
      term: 0,
      financed:
        toNumber(summary.financed) || toNumber(fullPayment?.amount),
      monthly: 0,
      primaBalance: primaPayment
        ? toNumber(primaPayment.amount)
        : toNumber(summary.prima_balance),
      reserveAmount: reservation
        ? toNumber(reservation.amount)
        : toNumber(summary.reserve),
      reserveDate: reservation?.due_date || null,
      firstDate: null,
      secondDate: null,
      firstAmount: 0,
      secondAmount: 0,
      primaDate: primaPayment?.due_date || null,
      balance: toNumber(fullPayment?.amount) || toNumber(summary.financed) || 0,
      balanceDate: fullPayment?.due_date || null,
      dueDay: 0,
      remainingCount: 0,
      remainingAmount: 0,
      paymentCount:
        Math.trunc(toNumber(summary.payment_count)) || preview.payments.length,
    };
  }

  const remaining = installments.slice(2);
  const term = Math.max(Math.trunc(toNumber(summary.term ?? installments.length)), 0);
  const monthly = toNumber(summary.monthly) || toNumber(installments[0]?.amount);
  const dueDayFromFirst = installments[0]?.due_date
    ? Number(String(installments[0].due_date).slice(8, 10))
    : 0;

  return {
    source: "preview",
    term,
    financed: toNumber(summary.financed),
    monthly,
    primaBalance: primaPayment
      ? toNumber(primaPayment.amount)
      : toNumber(summary.prima_balance),
    reserveAmount: reservation
      ? toNumber(reservation.amount)
      : toNumber(summary.reserve),
    reserveDate: reservation?.due_date || null,
    firstDate: installments[0]?.due_date || null,
    secondDate: installments[1]?.due_date || null,
    firstAmount: toNumber(installments[0]?.amount) || monthly,
    secondAmount: toNumber(installments[1]?.amount) || monthly,
    primaDate: primaPayment?.due_date || null,
    dueDay: Math.trunc(toNumber(summary.due_day)) || dueDayFromFirst || 0,
    remainingCount: Math.max(installments.length - 2, 0),
    remainingAmount: remaining.reduce(
      (sum, payment) => sum + toNumber(payment?.amount),
      0
    ),
    paymentCount:
      Math.trunc(toNumber(summary.payment_count)) || preview.payments.length,
  };
};

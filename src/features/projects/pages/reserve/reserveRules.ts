type TranslateParam = string | number | boolean | null | undefined;
export type TranslateFn = (
  key: string,
  params?: Record<string, TranslateParam>
) => string;

export type ReserveClientUser = {
  id?: string | number | null;
  full_name?: string | null;
  name?: string | null;
  phone?: string | null;
  identity?: string | null;
  [key: string]: unknown;
};

export const validateClient = (
  {
    selectedUser,
    fullName,
    phone,
    identity,
  }: {
    selectedUser?: ReserveClientUser | null;
    fullName?: string | null;
    phone?: string | null;
    identity?: string | null;
  },
  t: TranslateFn
): string => {
  if (selectedUser?.id) return "";
  const hasNewClient =
    Boolean(fullName?.trim()) &&
    Boolean(phone?.trim()) &&
    Boolean(identity?.trim());
  if (!hasNewClient) {
    return t("reservations.clientRequired");
  }
  return "";
};

export const minimumReserveAmount = (prima: unknown, minPercent: unknown): number => {
  const primaAmount = Number(prima);
  const percent = Number(minPercent);
  if (!Number.isFinite(primaAmount) || primaAmount <= 0) return 0;
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  return (primaAmount * percent) / 100;
};

/**
 * The reservation amount the wizard starts from for a prima.
 *
 * The deployment configures a target, but it only seeds the input: it is
 * clamped onto `[minimum, prima]`, and the nearest bound is used when the
 * target falls outside that range. An unusable target falls back to the
 * minimum.
 */
export const seedReserveAmount = (prima: unknown, minPercent: unknown, target: unknown): number => {
  const primaAmount = Number(prima);
  if (!Number.isFinite(primaAmount) || primaAmount <= 0) return 0;
  const minimum = minimumReserveAmount(primaAmount, minPercent);
  const floor = Math.min(primaAmount, minimum);
  const requested = Number(target);
  if (!Number.isFinite(requested) || requested <= 0) return floor;
  return Math.min(primaAmount, Math.max(floor, requested));
};

// The reservation is an advance applied to the prima: it must cover at least
// reservation_min_percent of it and can never exceed it. Without a prima
// (bank/cash deals) only the required check applies.
export const validateReserveAmount = (
  value: unknown,
  prima: unknown,
  minPercent: unknown,
  t: TranslateFn,
  currency: string
): string => {
  const amount = Number(value);
  if (!value || !Number.isFinite(amount) || amount <= 0) {
    return t("reservations.reserveAmountRequired");
  }
  const primaAmount = Number(prima) || 0;
  if (primaAmount <= 0) return "";
  const minimum = minimumReserveAmount(primaAmount, minPercent);
  if (minimum > 0 && amount < minimum) {
    return t("reservations.minReserveAmount", {
      amount: minimum,
      currency,
      percent: Number(minPercent) || 0,
    });
  }
  if (amount > primaAmount) {
    return t("reservations.reserveExceedsPrima");
  }
  return "";
};

export type PricingError = {
  code?: string | null;
  body?: unknown;
  [key: string]: unknown;
};

export type PricingErrorContext = {
  t: TranslateFn;
  currency: string;
  minPrimaAmount?: TranslateParam;
  maxPrimaAmount?: TranslateParam;
  minReserve?: TranslateParam;
  minReservePercent?: TranslateParam;
  downPaymentMinPercent?: TranslateParam;
  downPaymentMaxPercent?: TranslateParam;
  paymentTermMin?: TranslateParam;
  paymentTermMax?: TranslateParam;
};

/** Render an untyped server detail as a translation param. */
const detailParam = (value: unknown, fallback: TranslateParam): TranslateParam => {
  if (value === null || value === undefined) return fallback;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  return fallback;
};

export type FieldError = {
  field: "downPayment" | "reserveAmount" | "paymentTerm";
  message: string;
};

// Maps a financing-preview pricing code to the same field + copy the local
// validation produces. Server-provided min/max details win when present.
export const pricingErrorToFieldError = (
  error: PricingError | null | undefined,
  ctx: PricingErrorContext
): FieldError | null => {
  if (!error?.code) return null;
  const rawDetails: unknown = error.body ?? error;
  const details: Record<string, unknown> =
    rawDetails && typeof rawDetails === "object"
      ? (rawDetails as Record<string, unknown>)
      : {};
  const {
    t,
    currency,
    minPrimaAmount,
    maxPrimaAmount,
    minReserve,
    minReservePercent,
    downPaymentMinPercent,
    downPaymentMaxPercent,
    paymentTermMin,
    paymentTermMax,
  } = ctx;

  switch (error.code) {
    case "DOWN_PAYMENT_BELOW_MINIMUM":
      return {
        field: "downPayment",
        message: t("reservations.downPaymentBelowMin", {
          amount: detailParam(details.min_amount, minPrimaAmount),
          percent: detailParam(details.min_percent, downPaymentMinPercent),
          currency,
        }),
      };
    case "DOWN_PAYMENT_ABOVE_MAXIMUM":
      return {
        field: "downPayment",
        message: t("reservations.downPaymentAboveMax", {
          amount: detailParam(details.max_amount, maxPrimaAmount),
          percent: downPaymentMaxPercent,
          currency,
        }),
      };
    case "RESERVE_BELOW_MINIMUM_PERCENT":
      return {
        field: "reserveAmount",
        message: t("reservations.minReserveAmount", {
          amount: detailParam(details.min_amount, minReserve),
          percent: detailParam(details.min_percent, minReservePercent),
          currency,
        }),
      };
    case "RESERVE_ABOVE_DOWN_PAYMENT":
      return {
        field: "reserveAmount",
        message: t("reservations.reserveExceedsPrima"),
      };
    case "PAYMENT_TERM_OUT_OF_RANGE":
      return {
        field: "paymentTerm",
        message: t("reservations.paymentTermRange", {
          min: detailParam(details.min_amount, paymentTermMin),
          max: detailParam(details.max_amount, paymentTermMax),
        }),
      };
    default:
      return null;
  }
};

// Step 3 blocking rules. Only required documents block the reservation.
export const validateRequiredDocuments = (
  {
    requireIdentity,
    requireTax,
    dniDocument,
    rtnDocument,
  }: {
    requireIdentity?: unknown;
    requireTax?: unknown;
    dniDocument?: unknown;
    rtnDocument?: unknown;
  },
  t: TranslateFn
): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (requireIdentity && !dniDocument) {
    errors.dniDocument = t("reservations.sellerWizard.documentsRequired.identity");
  }
  if (requireTax && !rtnDocument) {
    errors.rtnDocument = t("reservations.sellerWizard.documentsRequired.rtn");
  }
  return errors;
};

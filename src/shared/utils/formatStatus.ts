type StatusTranslator = (key: string) => string;

// Static status -> translation key table. The previous implementation built the
// full map of ~20 translations on every call (every payment row/cell), even
// though only one status was requested.
const STATUS_TRANSLATION_KEYS: Record<string, string> = {
  pending: "payments.pending",
  paid: "payments.statusOptions.paid",
  submitted: "payments.statusOptions.submitted",
  processing: "payments.statusOptions.processing",
  approved: "payments.statusOptions.approved",
  rejected: "payments.statusOptions.rejected",
  cancelled: "payments.statusOptions.cancelled",
  failed: "payments.statusOptions.failed",
  in_review: "payments.statusOptions.in_review",
  under_review: "payments.statusOptions.under_review",
  in_process: "payments.statusOptions.in_process",
  adjustment: "payments.statusOptions.adjustment",
  refund: "payments.statusOptions.refund",
  reservation: "payments.statusOptions.reservation",
  down_payment: "payments.statusOptions.down_payment",
  installment: "payments.statusOptions.installment",
  interest: "payments.statusOptions.interest",
  prepayment: "payments.statusOptions.prepayment",
  closed: "payments.statusOptions.closed",
  all: "filters.all",
};
const STATUS_SPACE_RE = /\s+/g;
const STATUS_WORD_SPLIT_RE = /[_\-\s]+/;

export const formatStatus = (status: unknown, t?: StatusTranslator): string => {
  if (!status) return t && typeof t === 'function' ? t('filters.all') : "All";
  const s = String(status).toLowerCase().trim();

  // canonicalize to underscore-separated key
  const key = s.replace(STATUS_SPACE_RE, "_");

  const translationKey = STATUS_TRANSLATION_KEYS[key];
  if (translationKey && typeof t === 'function') {
    const translated = t(translationKey);
    if (translated && typeof translated === 'string') return translated;
  }

  // fallback: humanize (capitalize words)
  return key
    .split(STATUS_WORD_SPLIT_RE)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

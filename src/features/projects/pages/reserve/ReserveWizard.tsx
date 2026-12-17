import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
} from "react";
import { Link } from "react-router-dom";
import useSWR from "swr";
import debounce from "lodash.debounce";
import { addMonths, format } from "date-fns";
import { usersApi } from "../../../users/api";
import AuthContext from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import type { PricingError, TranslateFn } from "./reserveRules";
import { sellerApi } from "../../../seller/api";
import { normalizeSellerList } from "../../../seller/utils/assignment";
import { readPagination } from "@/shared/utils/pagination";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { DEFAULT_GENERAL_SETTINGS } from "@/contexts/generalSettings";
import {
  isValidIdentity,
  isValidRTN,
  formatIdentity,
  formatRTN,
} from "@/shared/utils/identity";
import {
  minimumReserveAmount,
  pricingErrorToFieldError,
  seedReserveAmount,
  validateClient,
  validateRequiredDocuments,
  validateReserveAmount,
} from "./reserveRules";
import ReserveStepClient from "./ReserveStepClient";
import type { ReserveClientRecord } from "./ReserveStepClient";
import ReserveStepFinancing from "./ReserveStepFinancing";
import ReserveStepDocuments from "./ReserveStepDocuments";
import type { PaymentAccount } from "./ReserveStepDocuments";
import ReserveRail from "./ReserveRail";
import { useReserveDraft } from "./useReserveDraft";
import { useFinancingPreview } from "./useFinancingPreview";

// Same 10 MB per-file cap the documents step advertises for every upload.
const MAX_RESERVATION_RECEIPT_BYTES = 10 * 1024 * 1024;
import { ArrowLeftIcon, CheckIcon } from "./ReserveIcons";
import {
  applyDirectMarkup,
  clampValue,
  installmentAmounts,
  toNumber,
} from "./reserveMath";
import { isReceiptBankValid } from "@/shared/forms/receiptBank";
import type { ReceiptBankChange } from "@/shared/forms/ReceiptBankField";
import type { FinancingBank as WizardFinancingBank } from "@/features/banks/api";
import Banner from "@/shared/ui/Banner";
import Button from "@/shared/ui/Button";

const STEPS = (t: TranslateFn): string[] => [
  t("reservations.sellerWizard.stepClient"),
  t("reservations.sellerWizard.stepFinancing"),
  t("reservations.sellerWizard.stepDocuments"),
];

const SUBTITLES = (t: TranslateFn): string[] => [
  t("reservations.sellerWizard.subtitleClient"),
  t("reservations.sellerWizard.subtitleFinancing"),
  t("reservations.sellerWizard.subtitleDocuments"),
];

type WizardStepperProps = {
  steps: string[];
  current: number;
  onSelect: (index: number) => void;
  disabled?: boolean;
};

function WizardStepper({ steps, current, onSelect, disabled }: WizardStepperProps) {
  const { t } = useLocale();

  return (
    <ol
      aria-label={t("reservations.sellerWizard.progressLabel")}
      className="flex flex-wrap items-center gap-2"
    >
      {steps.map((label: string, index: number) => {
        const state =
          index < current ? "done" : index === current ? "current" : "todo";
        const clickable = index <= current && !disabled;

        return (
          <li key={label} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelect(index)}
              disabled={!clickable}
              aria-current={state === "current" ? "step" : undefined}
              className="flex items-center gap-2 rounded-full text-left disabled:cursor-default"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-label font-bold ${
                  state === "done"
                    ? "bg-brand-soft text-brand-strong"
                    : state === "current"
                      ? "bg-brand text-white"
                      : "bg-surface-2 text-ink-3"
                }`}
              >
                {state === "done" ? (
                  <CheckIcon className="h-3.5 w-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={`text-label ${
                  state === "current"
                    ? "font-bold text-ink"
                    : state === "done"
                      ? "font-semibold text-ink-2"
                      : "text-ink-3"
                }`}
              >
                {label}
              </span>
            </button>
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="h-px w-5 bg-line" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** The selected lot as assembled by the reserve page from URL + API data. */
type ReserveLot = {
  name?: string | null;
  projectName?: string | null;
  location?: string | null;
  status?: string | null;
  dimensions?: string | number | null;
  area?: string | number | null;
  measurementUnit?: string | null;
  price?: unknown;
  commissionRates?: Record<string, unknown>;
};

export type ReserveSubmitPayload = {
  paymentTerm: string;
  financingType: string;
  bankId: string;
  reserveAmount: string;
  downPayment: string;
  maxPaymentDate: string;
  note: string;
  applicantUserId: string | number;
  user: { full_name: string; phone: string; identity: string; rtn: string; email: string };
  assignmentOrigin: string;
  sellerId: string | number;
  dniDocument: File | null;
  rtnDocument: File | null;
  reservationReceipt: File | null;
  receiptBankId: string;
  receiptBankName: string;
};

export type ReserveSubmitResult =
  | true
  | false
  | void
  | null
  | undefined
  | { documentErrors?: Record<string, string> };

type FieldErrors = Record<string, string>;

type ReserveWizardProps = {
  lot: ReserveLot;
  projectId?: string | number | null;
  lotId?: string | number | null;
  projectName?: string | null;
  minReservePercent?: number | string;
  reservationTargetAmount?: number | string;
  directFinancingMarkupPercent?: number | string;
  downPaymentMinPercent?: number | string;
  downPaymentDefaultPercent?: number | string;
  downPaymentMaxPercent?: number | string;
  paymentTermMin?: number | string;
  paymentTermMax?: number | string;
  reservationHoldHours?: number | string;
  downPaymentDueDays?: number | string;
  bankPaymentDueMonths?: number | string;
  cashPaymentDueMonths?: number | string;
  requireIdentityDocument?: boolean | string | number;
  requireTaxDocument?: boolean | string | number;
  banks?: WizardFinancingBank[];
  banksLoading?: boolean;
  banksError?: unknown;
  onRetryBanks?: () => void;
  currency: string;
  submitting?: boolean;
  submitError?: string | null;
  onSubmit: (payload: ReserveSubmitPayload) => Promise<ReserveSubmitResult>;
  onDraftSaved?: () => void;
  paymentAccounts?: PaymentAccount[];
};

type ReserveDraftState = {
  version: number;
  step: number;
  userMode: string;
  selectedUser: ReserveClientRecord | null;
  fullName: string;
  phone: string;
  identity: string;
  rtn: string;
  email: string;
  sellerMode: string;
  selectedSeller: Record<string, unknown> | null;
  financingType: string;
  bankId: string;
  paymentTerm: string;
  reserveAmount: string;
  downPayment: string;
  receiptBankId: string;
  receiptBankName: string;
  note: string;
};

type ChipTone = "success" | "warning" | "danger" | "info" | "violet" | "neutral";

function ReserveWizard({
  lot,
  projectId,
  lotId,
  projectName,
  minReservePercent = DEFAULT_GENERAL_SETTINGS.reservation_min_percent,
  reservationTargetAmount = DEFAULT_GENERAL_SETTINGS.reservation_target_amount,
  directFinancingMarkupPercent = DEFAULT_GENERAL_SETTINGS.direct_financing_markup_percent,
  downPaymentMinPercent = DEFAULT_GENERAL_SETTINGS.down_payment_min_percent,
  downPaymentDefaultPercent = DEFAULT_GENERAL_SETTINGS.down_payment_default_percent,
  downPaymentMaxPercent = DEFAULT_GENERAL_SETTINGS.down_payment_max_percent,
  paymentTermMin = DEFAULT_GENERAL_SETTINGS.payment_term_min,
  paymentTermMax = DEFAULT_GENERAL_SETTINGS.payment_term_max,
  reservationHoldHours = DEFAULT_GENERAL_SETTINGS.reservation_hold_hours,
  downPaymentDueDays = DEFAULT_GENERAL_SETTINGS.down_payment_due_days_with_reservation,
  bankPaymentDueMonths = DEFAULT_GENERAL_SETTINGS.bank_payment_due_months,
  cashPaymentDueMonths = DEFAULT_GENERAL_SETTINGS.cash_payment_due_months,
  requireIdentityDocument = DEFAULT_GENERAL_SETTINGS.require_identity_document,
  requireTaxDocument = DEFAULT_GENERAL_SETTINGS.require_tax_document,
  banks = [],
  banksLoading = false,
  banksError = null,
  onRetryBanks,
  currency,
  submitting = false,
  submitError = null,
  onSubmit,
  onDraftSaved,
  paymentAccounts = [],
}: ReserveWizardProps) {
  const { t } = useLocale();
  const { user: currentUser } = useContext(AuthContext);
  const isSeller = currentUser?.role === "seller";

  const [step, setStep] = useState(0);

  const [userMode, setUserMode] = useState("search");
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<ReserveClientRecord[]>([]);
  const [selectedUser, setSelectedUser] = useState<ReserveClientRecord | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [identity, setIdentity] = useState("");
  const [rtn, setRtn] = useState("");
  const [email, setEmail] = useState("");

  const sellersQuery = useSWR(
    isSeller ? null : apiQueryKey("/api/v1/sellers"),
    () => sellerApi.listSellers()
  );
  const sellers = useMemo<Record<string, unknown>[]>(
    () => (isSeller ? [] : normalizeSellerList(sellersQuery.data)),
    [isSeller, sellersQuery.data]
  );
  const sellersLoading = !isSeller && sellersQuery.isLoading;
  const sellersError =
    !isSeller && sellersQuery.error
      ? t("sellerAssignments.sellersError")
      : null;
  const [sellerMode, setSellerMode] = useState("automatic");
  const [selectedSeller, setSelectedSeller] = useState<Record<string, unknown> | null>(null);

  const [financingType, setFinancingType] = useState("direct");
  const [bankId, setBankId] = useState("");
  const [paymentTerm, setPaymentTerm] = useState("12");
  const [reserveAmount, setReserveAmount] = useState("");
  const [downPayment, setDownPayment] = useState("");
  const [receiptBankId, setReceiptBankId] = useState("");
  const [receiptBankName, setReceiptBankName] = useState("");
  const [note, setNote] = useState("");
  const [dniDocument, setDniDocument] = useState<File | null>(null);
  const [rtnDocument, setRtnDocument] = useState<File | null>(null);
  const [reservationReceipt, setReservationReceipt] = useState<File | null>(null);

  const [errors, setErrors] = useState<FieldErrors>({});

  const lotPrice = toNumber(lot.price);
  const primaMinPercent = Math.max(
    toNumber(downPaymentMinPercent) ||
      DEFAULT_GENERAL_SETTINGS.down_payment_min_percent,
    0
  );
  const primaMaxPercent = Math.min(
    toNumber(downPaymentMaxPercent) ||
      DEFAULT_GENERAL_SETTINGS.down_payment_max_percent,
    100
  );
  const primaDefaultPercent = Math.min(
    Math.max(
      toNumber(downPaymentDefaultPercent) ||
        DEFAULT_GENERAL_SETTINGS.down_payment_default_percent,
      primaMinPercent
    ),
    primaMaxPercent
  );
  // Direct contracts are priced from the marked-up financed price, so their
  // prima window, default prima and the seeded reservation follow that price.
  // Bank and cash keep the lot's list price.
  const directCashPrice = lotPrice;
  const directFinancedPrice = applyDirectMarkup(
    lotPrice,
    directFinancingMarkupPercent
  );
  const directPrimaMinAmount = (directFinancedPrice * primaMinPercent) / 100;
  const directPrimaMaxAmount = (directFinancedPrice * primaMaxPercent) / 100;
  const directDefaultPrimaAmount =
    (directFinancedPrice * primaDefaultPercent) / 100;
  const listPrimaMinAmount = (lotPrice * primaMinPercent) / 100;
  const listPrimaMaxAmount = (lotPrice * primaMaxPercent) / 100;
  const listDefaultPrimaAmount = (lotPrice * primaDefaultPercent) / 100;
  const minPrimaAmount =
    financingType === "direct" ? directPrimaMinAmount : listPrimaMinAmount;
  const maxPrimaAmount =
    financingType === "direct" ? directPrimaMaxAmount : listPrimaMaxAmount;
  const activeBanks = useMemo(
    () => banks.filter((bank) => bank?.active !== false),
    [banks]
  );
  const selectedBank = useMemo(
    () =>
      activeBanks.find((bank) => String(bank.id) === String(bankId)) || null,
    [activeBanks, bankId]
  );
  const bankPercent = selectedBank
    ? Math.min(
        100,
        Math.max(0, toNumber(selectedBank.reference_down_payment_percent))
      )
    : null;
  const bankPrima =
    selectedBank && lotPrice > 0 && bankPercent !== null
      ? Math.round(((lotPrice * bankPercent) / 100) * 100) / 100
      : 0;
  const holdHours = Math.max(Math.trunc(toNumber(reservationHoldHours)), 0);
  const dueDays = Math.max(Math.trunc(toNumber(downPaymentDueDays)), 0);
  // The cash balance is a single payment due this many months after today;
  // the admin configures it once in Finance (1–100 months).
  const safeCashPaymentDueMonths = clampValue(
    Math.trunc(toNumber(cashPaymentDueMonths)) ||
      DEFAULT_GENERAL_SETTINGS.cash_payment_due_months,
    1,
    100
  );

  const numericReserve = toNumber(reserveAmount);
  const numericDownPayment = toNumber(downPayment);
  // Every modality declares a prima inside the configured window; the reserve
  // is an advance applied to it (50%–100%).
  const effectivePrima = numericDownPayment;
  const financedPrice =
    financingType === "direct" ? directFinancedPrice : lotPrice;
  const financedAmount = financedPrice
    ? Math.max(financedPrice - effectivePrima, 0)
    : null;
  const term = Math.max(Math.trunc(toNumber(paymentTerm)), 0);
  const localMonthlyPayment =
    financingType === "direct" && term > 0 && financedAmount !== null
      ? installmentAmounts(financedAmount, term).regular
      : null;
  const minReserveForPrima = minimumReserveAmount(
    numericDownPayment,
    minReservePercent
  );
  // The cash balance date is derived from the configured months so the
  // payload, the preview and the plan rows always agree.
  const cashMaxPaymentDate = useMemo(
    () => format(addMonths(new Date(), safeCashPaymentDueMonths), "yyyy-MM-dd"),
    [safeCashPaymentDueMonths]
  );

  const financingPreview = useFinancingPreview({
    enabled:
      step === 1 &&
      lotPrice > 0 &&
      (financingType === "direct" || financingType === "cash"),
    price: lotPrice,
    reserve: numericReserve,
    downPayment: numericDownPayment,
    paymentTerm: term,
    financingType,
    projectId,
    bankId: financingType === "bank" ? bankId : "",
    // Only cash previews carry the derived balance date; direct ignores it.
    maxPaymentDate: financingType === "cash" ? cashMaxPaymentDate : "",
  });

  const rawSummary = financingPreview.preview?.summary;
  const previewSummary: Record<string, unknown> =
    rawSummary && typeof rawSummary === "object"
      ? (rawSummary as Record<string, unknown>)
      : {};
  const previewHasListPrice = previewSummary.list_price != null;
  const cashPrice = previewHasListPrice
    ? toNumber(previewSummary.list_price)
    : directCashPrice;
  const previewFinancedPrice = previewHasListPrice
    ? toNumber(previewSummary.price ?? cashPrice)
    : directFinancedPrice;
  const displayedFinancedPrice =
    financingType === "direct" ? previewFinancedPrice : cashPrice;
  const directPriceWarning =
    financingType === "direct" &&
    displayedFinancedPrice > 0 &&
    displayedFinancedPrice === cashPrice;
  const monthlyPayment =
    financingType === "direct"
      ? toNumber(previewSummary.monthly) || localMonthlyPayment
      : null;

  const previewFieldError = useMemo(
    () =>
      pricingErrorToFieldError(
        financingPreview.error as PricingError | null,
        {
        t,
        currency,
          minPrimaAmount,
          maxPrimaAmount,
          minReserve: minReserveForPrima,
          minReservePercent,
          downPaymentMinPercent,
          downPaymentMaxPercent,
          paymentTermMin,
          paymentTermMax,
        }
      ),
    [
      t,
      currency,
      financingPreview.error,
      minPrimaAmount,
      maxPrimaAmount,
      minReserveForPrima,
      minReservePercent,
      downPaymentMinPercent,
      downPaymentMaxPercent,
      paymentTermMin,
      paymentTermMax,
    ]
  );

  // Surface preview pricing codes through the same field errors the local
  // validation uses, without touching the stored (local) errors.
  const financingStepErrors =
    previewFieldError && !errors[previewFieldError.field]
      ? { ...errors, [previewFieldError.field]: previewFieldError.message }
      : errors;

  const documentRequirements = useMemo(
    () => ({
      identity: Boolean(requireIdentityDocument),
      tax: Boolean(requireTaxDocument),
    }),
    [requireIdentityDocument, requireTaxDocument]
  );

  const clearFieldError = useCallback((field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const restoreDraft = useCallback(
    (raw: Record<string, unknown>) => {
      if (!raw || typeof raw !== "object") return;
      const saved = raw as Partial<ReserveDraftState>;

      const nextType =
        saved.financingType === "bank" || saved.financingType === "cash"
          ? saved.financingType
          : "direct";
      const nextBankId =
        saved.bankId === undefined || saved.bankId === null
          ? ""
          : String(saved.bankId);
      const restoredBank = activeBanks.find(
        (bank) => String(bank.id) === nextBankId
      );
      const restoredBankPercent = restoredBank
        ? Math.min(
            100,
            Math.max(
              0,
              toNumber(restoredBank.reference_down_payment_percent)
            )
          )
        : null;
      const restoredBankPrima =
        restoredBank && lotPrice > 0 && restoredBankPercent !== null
          ? Math.round(((lotPrice * restoredBankPercent) / 100) * 100) / 100
          : null;
      const nextTerm = String(
        clampValue(
          saved.paymentTerm || 12,
          paymentTermMin,
          paymentTermMax
        )
      );
      let nextPrima = saved.downPayment ?? "";
      let nextReserve = saved.reserveAmount ?? "";

      if (nextType === "direct") {
        const prima = clampValue(
          nextPrima === "" ? directDefaultPrimaAmount : nextPrima,
          directPrimaMinAmount,
          directPrimaMaxAmount
        );
        const reserveMin = minimumReserveAmount(prima, minReservePercent);
        nextPrima = String(prima);
        nextReserve = String(
          clampValue(
            nextReserve === ""
              ? seedReserveAmount(
                  prima,
                  minReservePercent,
                  reservationTargetAmount
                )
              : nextReserve,
            reserveMin,
            prima
          )
        );
      } else if (nextType === "bank" && restoredBankPrima !== null) {
        const reserveMin = minimumReserveAmount(
          restoredBankPrima,
          minReservePercent
        );
        nextPrima = String(restoredBankPrima);
        nextReserve = String(
          clampValue(
            nextReserve === ""
              ? seedReserveAmount(
                  restoredBankPrima,
                  minReservePercent,
                  reservationTargetAmount
                )
              : nextReserve,
            reserveMin,
            restoredBankPrima
          )
        );
      } else {
        // Bank and cash both declare a prima: reseed out-of-window values on
        // the derived policy prima so the restored draft cannot submit an
        // invalid plan.
        const prima = clampValue(
          nextPrima === "" || toNumber(nextPrima) <= 0
            ? listDefaultPrimaAmount
            : nextPrima,
          listPrimaMinAmount,
          listPrimaMaxAmount
        );
        const reserveMin = minimumReserveAmount(prima, minReservePercent);
        nextPrima = String(prima);
        nextReserve = String(
          clampValue(
            nextReserve === ""
              ? seedReserveAmount(
                  prima,
                  minReservePercent,
                  reservationTargetAmount
                )
              : nextReserve,
            reserveMin,
            prima
          )
        );
      }

      setStep(Math.trunc(clampValue(saved.step ?? 0, 0, 2)));
      setUserMode(saved.userMode === "create" ? "create" : "search");
      setSelectedUser(
        saved.selectedUser && typeof saved.selectedUser === "object"
          ? saved.selectedUser
          : null
      );
      setFullName(typeof saved.fullName === "string" ? saved.fullName : "");
      setPhone(typeof saved.phone === "string" ? saved.phone : "");
      setIdentity(formatIdentity(typeof saved.identity === "string" ? saved.identity : ""));
      setRtn(formatRTN(typeof saved.rtn === "string" ? saved.rtn : ""));
      setEmail(typeof saved.email === "string" ? saved.email : "");
      setSellerMode(saved.sellerMode === "manual" ? "manual" : "automatic");
      setSelectedSeller(
        saved.selectedSeller && typeof saved.selectedSeller === "object"
          ? saved.selectedSeller
          : null
      );
      setFinancingType(nextType);
      setBankId(nextBankId);
      setPaymentTerm(nextTerm);
      setReserveAmount(nextReserve);
      setDownPayment(nextPrima);
      setReceiptBankId(
        typeof saved.receiptBankId === "string" ? saved.receiptBankId : ""
      );
      setReceiptBankName(
        typeof saved.receiptBankName === "string" ? saved.receiptBankName : ""
      );
      setNote(typeof saved.note === "string" ? saved.note : "");
      setErrors({});
    },
    [
      activeBanks,
      directDefaultPrimaAmount,
      directPrimaMaxAmount,
      directPrimaMinAmount,
      listDefaultPrimaAmount,
      listPrimaMaxAmount,
      listPrimaMinAmount,
      lotPrice,
      minReservePercent,
      paymentTermMax,
      paymentTermMin,
      reservationTargetAmount,
    ]
  );

  const draftState = useMemo<ReserveDraftState>(
    () => ({
      version: 1,
      step,
      userMode,
      selectedUser,
      fullName,
      phone,
      identity,
      rtn,
      email,
      sellerMode,
      selectedSeller,
      financingType,
      bankId,
      paymentTerm,
      reserveAmount,
      downPayment,
      receiptBankId,
      receiptBankName,
      note,
    }),
    [
      step,
      userMode,
      selectedUser,
      fullName,
      phone,
      identity,
      rtn,
      email,
      sellerMode,
      selectedSeller,
      financingType,
      bankId,
      paymentTerm,
      reserveAmount,
      downPayment,
      receiptBankId,
      receiptBankName,
      note,
    ]
  );

  const draft = useReserveDraft({
    projectId,
    lotId,
    draft: draftState,
    onRestore: restoreDraft,
  });

  useEffect(() => {
    if (!draft.restored || financingType !== "direct" || lotPrice <= 0) {
      return;
    }
    setDownPayment((prev) => {
      const value = Number(prev);
      return prev !== "" && Number.isFinite(value) && value > 0
        ? prev
        : String(directDefaultPrimaAmount);
    });
    setReserveAmount((prev) => {
      const value = Number(prev);
      return prev !== "" && Number.isFinite(value) && value > 0
        ? prev
        : String(
            seedReserveAmount(
              directDefaultPrimaAmount,
              minReservePercent,
              reservationTargetAmount
            )
          );
    });
  }, [
    directDefaultPrimaAmount,
    draft.restored,
    financingType,
    lotPrice,
    minReservePercent,
    reservationTargetAmount,
  ]);

  useEffect(() => {
    // Direct, bank and cash all clamp the reserve around the declared prima.
    // A zero bound means the modality has not been seeded yet, so the value is
    // left alone.
    if (numericDownPayment <= 0) return;
    setReserveAmount((prev) => {
      const value = Number(prev);
      if (!Number.isFinite(value) || value <= 0) return prev;
      if (value < minReserveForPrima) return String(minReserveForPrima);
      if (value > numericDownPayment) return String(numericDownPayment);
      return prev;
    });
  }, [minReserveForPrima, numericDownPayment]);

  useEffect(() => {
    if (
      financingType !== "bank" ||
      !selectedBank ||
      lotPrice <= 0 ||
      bankPrima <= 0
    ) {
      return;
    }
    setDownPayment((prev) =>
      String(prev) === String(bankPrima) ? prev : String(bankPrima)
    );
    const reserveMin = minimumReserveAmount(bankPrima, minReservePercent);
    setReserveAmount((prev) => {
      const value = Number(prev);
      if (!prev || !Number.isFinite(value) || value <= 0) {
        return String(
          seedReserveAmount(
            bankPrima,
            minReservePercent,
            reservationTargetAmount
          )
        );
      }
      if (value < reserveMin) return String(reserveMin);
      if (value > bankPrima) return String(bankPrima);
      return prev;
    });
  }, [
    bankPrima,
    financingType,
    lotPrice,
    minReservePercent,
    reservationTargetAmount,
    selectedBank,
  ]);

  const handleSellerModeChange = (
    mode: string,
    seller: Record<string, unknown> | null
  ) => {
    setSellerMode(mode);
    setSelectedSeller(mode === "manual" ? seller : null);
  };

  const handleUserSearch = useCallback(async (query: string, page = 1) => {
    if (query.length > 2) {
      setIsLoading(true);
      try {
        const params = {
          search_term: query,
          role: "user",
          page,
          per_page: 10,
        };
        const data = (await usersApi.list(params)) as
          | { users?: ReserveClientRecord[]; pagination?: Record<string, unknown> }
          | undefined;

        const fetchedUsers = data?.users ?? [];
        const pagination = data?.pagination ?? {};

        if (page === 1) {
          setUserResults(fetchedUsers);
        } else {
          setUserResults((prevUsers) => [...prevUsers, ...fetchedUsers]);
        }

        setTotalPages(readPagination(pagination, 10).totalPages);
        setCurrentPage(page);
      } catch (err) {
        console.error("Error searching users:", err);
      } finally {
        setIsLoading(false);
      }
    } else {
      setUserResults([]);
      setTotalPages(1);
      setCurrentPage(1);
    }
  }, []);

  const debouncedSearch = useMemo(
    () =>
      debounce((query: string) => {
        setCurrentPage(1);
        handleUserSearch(query, 1);
      }, 500),
    [handleUserSearch]
  );

  const handleQueryChange = (query: string) => {
    setUserQuery(query);
    if (query.length > 2) {
      debouncedSearch(query);
    } else {
      setUserResults([]);
      setTotalPages(1);
      setCurrentPage(1);
    }
  };

  const handleLoadMore = () => {
    const nextPage = currentPage + 1;
    if (nextPage <= totalPages) {
      handleUserSearch(userQuery, nextPage);
    }
  };

  const handleUserSelect = (user: ReserveClientRecord) => {
    setFullName(String(user.full_name ?? ""));
    setPhone(String(user.phone ?? ""));
    setIdentity(formatIdentity(String(user.identity ?? "")));
    setRtn(formatRTN(String(user.rtn ?? "")));
    setEmail(String(user.email ?? ""));
    setSelectedUser(user);
    setUserResults([]);
    setCurrentPage(1);
    setTotalPages(1);
    setUserMode("search");
  };

  const switchMode = (mode: string) => {
    setUserMode(mode);
    if (mode === "create") {
      setSelectedUser(null);
    }
  };

  const clearSelectedUser = () => {
    setSelectedUser(null);
    setFullName("");
    setPhone("");
    setIdentity("");
    setRtn("");
    setEmail("");
    setDniDocument(null);
    setRtnDocument(null);
  };

  const handleFieldChange = (field: string, value: string) => {
    const setters: Record<string, (next: string) => void> = {
      fullName: setFullName,
      phone: setPhone,
      identity: (next) => setIdentity(formatIdentity(next)),
      rtn: (next) => setRtn(formatRTN(next)),
      email: setEmail,
    };
    setters[field]?.(value);
  };

  const handleIdentityFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files || [];
    if (file) {
      setDniDocument(file);
      clearFieldError("dniDocument");
    }
    event.target.value = "";
  };

  const handleRtnFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files || [];
    if (file) {
      setRtnDocument(file);
      clearFieldError("rtnDocument");
    }
    event.target.value = "";
  };

  const handleReceiptFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files || [];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_RESERVATION_RECEIPT_BYTES) {
      setErrors((prev) => ({
        ...prev,
        reservationReceipt: t("reservations.sellerWizard.receiptTooLarge", {
          size: Math.round(MAX_RESERVATION_RECEIPT_BYTES / (1024 * 1024)),
        }),
      }));
      return;
    }
    setReservationReceipt(file);
    clearFieldError("reservationReceipt");
  };

  const handleFinancingTypeChange = (next: string) => {
    setFinancingType(next);
    setErrors((prev) => {
      if (
        !prev.paymentTerm &&
        !prev.downPayment &&
        !prev.reserveAmount &&
        !prev.bankId
      ) {
        return prev;
      }
      const nextErrors = { ...prev };
      delete nextErrors.paymentTerm;
      delete nextErrors.downPayment;
      delete nextErrors.reserveAmount;
      delete nextErrors.bankId;
      return nextErrors;
    });

    if (next === "direct") {
      setPaymentTerm((prev) =>
        String(clampValue(prev || 12, paymentTermMin, paymentTermMax))
      );
      setDownPayment((prev) => {
        const value = Number(prev);
        return !prev ||
          !Number.isFinite(value) ||
          value < directPrimaMinAmount ||
          value > directPrimaMaxAmount
          ? String(directDefaultPrimaAmount)
          : prev;
      });
      setReserveAmount((prev) => {
        const value = Number(prev);
        const reserveMin = minimumReserveAmount(
          directDefaultPrimaAmount,
          minReservePercent
        );
        return !prev ||
          !Number.isFinite(value) ||
          value < reserveMin ||
          value > directDefaultPrimaAmount
          ? String(
              seedReserveAmount(
                directDefaultPrimaAmount,
                minReservePercent,
                reservationTargetAmount
              )
            )
          : prev;
      });
    } else {
      setPaymentTerm(
        String(
          clampValue(
            next === "bank" ? 6 : 2,
            paymentTermMin,
            paymentTermMax
          )
        )
      );
      // Bank financing uses the selected bank's fixed prima; cash keeps the
      // policy prima. The bank effect re-derives the value once a bank is
      // selected.
      const currentPrima = Number(downPayment);
      const seededPrima =
        next === "bank" && selectedBank && bankPrima > 0
          ? bankPrima
          : !downPayment ||
              !Number.isFinite(currentPrima) ||
              currentPrima < listPrimaMinAmount ||
              currentPrima > listPrimaMaxAmount
            ? listDefaultPrimaAmount
            : currentPrima;
      setDownPayment(String(seededPrima));
      const reserveMin = minimumReserveAmount(
        seededPrima,
        minReservePercent
      );
      setReserveAmount((prev) => {
        const value = Number(prev);
        return !prev ||
          !Number.isFinite(value) ||
          value < reserveMin ||
          value > seededPrima
          ? String(
              seedReserveAmount(
                seededPrima,
                minReservePercent,
                reservationTargetAmount
              )
            )
          : prev;
      });
    }
  };

  const handleBankChange = (value: string) => {
    setBankId(value);
    clearFieldError("bankId");
  };

  const handleReceiptBankChange = ({ bankId: nextId, bankName }: ReceiptBankChange) => {
    setReceiptBankId(nextId);
    setReceiptBankName(bankName);
    clearFieldError("receiptBank");
  };

  const validateClientFields = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!selectedUser?.id && userMode === "create") {
      if (!fullName.trim()) next.fullName = t("reservations.clientRequired");
      if (!phone.trim()) next.phone = t("reservations.clientRequired");
      if (!identity.trim()) next.identity = t("reservations.clientRequired");
      else if (!isValidIdentity(identity)) {
        next.identity = t("users.invalidIdentity");
      }
      if (!rtn.trim()) next.rtn = t("reservations.clientRequired");
      else if (!isValidRTN(rtn)) {
        next.rtn = t("users.invalidRTN");
      }
    }
    if (!selectedUser?.id && userMode === "search" && !fullName.trim()) {
      next.search = t("reservations.clientRequired");
    }
    return next;
  };

  const validateFinancingFields = (): FieldErrors => {
    const next: FieldErrors = {};
    // Every modality declares a prima; the reserve is validated against it.
    const amountError = validateReserveAmount(
      reserveAmount,
      numericDownPayment,
      minReservePercent,
      t,
      currency
    );
    if (amountError) next.reserveAmount = amountError;

    if (financingType === "direct") {
      if (!term || term <= 0) {
        next.paymentTerm = t("reservations.paymentTermRequired");
      } else if (term < Number(paymentTermMin) || term > Number(paymentTermMax)) {
        next.paymentTerm = t("reservations.paymentTermRange", {
          min: paymentTermMin,
          max: paymentTermMax,
        });
      }
    }

    if (financingType === "bank") {
      if (!selectedBank) {
        next.bankId = t("reservations.sellerWizard.bankRequired");
      } else if (
        Math.abs(numericDownPayment - bankPrima) > 0.01 ||
        numericDownPayment <= 0
      ) {
        next.downPayment = t("reservations.sellerWizard.bankPrimaFixed");
      }
    } else if (financingType === "direct" || financingType === "cash") {
      if (
        downPayment === "" ||
        downPayment === null ||
        Number(downPayment) < 0
      ) {
        next.downPayment = t("reservations.downPaymentRequired");
      } else if (lotPrice) {
        const prima = Number(downPayment);
        const minimum =
          financingType === "direct"
            ? directPrimaMinAmount
            : listPrimaMinAmount;
        const maximum =
          financingType === "direct"
            ? directPrimaMaxAmount
            : listPrimaMaxAmount;
        if (prima < minimum) {
          next.downPayment = t("reservations.downPaymentBelowMin", {
            amount: minimum,
            percent: downPaymentMinPercent,
            currency,
          });
        } else if (prima > maximum) {
          next.downPayment = t("reservations.downPaymentAboveMax", {
            amount: maximum,
            percent: downPaymentMaxPercent,
            currency,
          });
        }
      }
    }
    return next;
  };

  const validateStep = (index: number): FieldErrors => {
    if (index === 0) {
      const fields = validateClientFields();
      if (
        !isSeller &&
        !sellersLoading &&
        !sellersError &&
        sellers.length === 0
      ) {
        fields.seller = t("sellerAssignments.noSellers");
      }
      const shared = validateClient(
        { selectedUser, fullName, phone, identity },
        t
      );
      if (shared && !Object.keys(fields).length) {
        fields.search = shared;
      }
      return fields;
    }
    if (index === 1) return validateFinancingFields();
    return {};
  };

  const goNext = () => {
    const stepErrors = validateStep(step);
    if (step === 1 && previewFieldError) {
      stepErrors[previewFieldError.field] =
        stepErrors[previewFieldError.field] || previewFieldError.message;
    }
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) {
      setStep((current) => Math.min(current + 1, 2));
    }
  };

  const goBack = () => {
    setErrors({});
    setStep((current) => Math.max(current - 1, 0));
  };

  const goToStep = (index: number) => {
    if (index > step || submitting) return;
    setErrors({});
    setStep(index);
  };

  const handleSubmit = async () => {
    const clientErrors = validateStep(0);
    const financingErrors = validateStep(1);
    if (previewFieldError) {
      financingErrors[previewFieldError.field] =
        financingErrors[previewFieldError.field] || previewFieldError.message;
    }
    const missingDocErrors = validateRequiredDocuments(
      {
        requireIdentity: documentRequirements.identity,
        requireTax: documentRequirements.tax,
        dniDocument,
        rtnDocument,
      },
      t
    );
    const all = { ...clientErrors, ...financingErrors, ...missingDocErrors };
    if (
      reservationReceipt &&
      !isReceiptBankValid(receiptBankId, receiptBankName)
    ) {
      all.receiptBank = t("reservations.sellerWizard.receiptBankRequired");
    }
    setErrors(all);
    if (Object.keys(all).length > 0) {
      if (Object.keys(clientErrors).length) setStep(0);
      else if (Object.keys(financingErrors).length) setStep(1);
      // Document errors stay on the documents step and render inline.
      return;
    }

    const manualSeller =
      sellerMode === "manual" && selectedSeller ? selectedSeller : null;
    const rawAssignedSellerId = isSeller
      ? currentUser?.id
      : manualSeller?.id ?? null;
    const assignedSellerId: string | number | undefined =
      typeof rawAssignedSellerId === "string" ||
      typeof rawAssignedSellerId === "number"
        ? rawAssignedSellerId
        : undefined;

    const payload: ReserveSubmitPayload = {
      paymentTerm,
      financingType,
      bankId: financingType === "bank" ? bankId : "",
      reserveAmount,
      // Every modality submits the chosen prima inside the configured window.
      downPayment: downPayment || "0",
      // Only cash derives its balance date from the chosen month window.
      maxPaymentDate: financingType === "cash" ? cashMaxPaymentDate : "",
      note,
      applicantUserId: selectedUser?.id || "",
      user: { full_name: fullName, phone, identity, rtn, email },
      assignmentOrigin: isSeller || manualSeller ? "manual" : "automatic",
      sellerId: assignedSellerId || "",
      dniDocument,
      rtnDocument,
      reservationReceipt: reservationReceipt || null,
      receiptBankId,
      receiptBankName,
    };

    const result = await onSubmit(payload);

    // The API can reject with IDENTITY_DOCUMENTS_REQUIRED even when local
    // checks passed (for example after an admin changed the policy). Show the
    // reported rows inline instead of a generic banner.
    if (result && typeof result === "object" && result.documentErrors) {
      setErrors((prev) => ({ ...prev, ...result.documentErrors }));
      return;
    }

    if (result !== false) {
      draft.clear();
    }
  };

  const handleSaveDraft = () => {
    const saved = draft.saveNow();
    if (saved) onDraftSaved?.();
  };

  const handlePrimary = () => {
    if (step === 2) {
      void handleSubmit();
      return;
    }
    goNext();
  };

  const assignedSeller = isSeller
    ? currentUser
    : sellerMode === "manual" && selectedSeller
      ? selectedSeller
      : null;
  const clientLabel = selectedUser?.full_name || fullName || "—";
  const resolvedProjectName = projectName || lot.projectName || "";

  const lotStatusKey = String(lot.status || "").toLowerCase();
  const statusTones: Record<string, ChipTone> = {
    available: "success",
    reserved: "warning",
    financed: "info",
    fully_paid: "neutral",
    sold: "neutral",
  };
  const lotStatusTone: ChipTone = statusTones[lotStatusKey] ?? "neutral";
  const lotStatusLabel = lotStatusKey
    ? t(`status.${lotStatusKey}`)
    : t("common.notAvailable");
  const lotMeta = [lot.dimensions, lot.area, lot.location]
    .filter(Boolean)
    .join("  ·  ");
  const subtitles = SUBTITLES(t);
  const stepLabels = STEPS(t);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={goBack}
                aria-label={t("common.back")}
                title={t("common.back")}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-chip text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <ArrowLeftIcon className="h-4 w-4" />
              </button>
            )}
            <nav
              aria-label={t("reservations.sellerWizard.breadcrumbLabel")}
              className="flex min-w-0 flex-wrap items-center gap-1 text-label font-medium text-ink-3"
            >
              <Link
                to="/projects"
                className="transition-colors hover:text-ink"
              >
                {t("projectsPage.title")}
              </Link>
              <span aria-hidden="true">/</span>
              {projectId ? (
                <Link
                  to={`/projects/${projectId}`}
                  className="truncate transition-colors hover:text-ink"
                >
                  {resolvedProjectName || t("reservations.project")}
                </Link>
              ) : (
                <span className="truncate">
                  {resolvedProjectName || t("reservations.project")}
                </span>
              )}
              <span aria-hidden="true">/</span>
              <span className="truncate text-ink-2">
                {lot.name || t("reservations.lotNumber", { id: lotId })}
              </span>
            </nav>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleSaveDraft}
            disabled={submitting}
          >
            {t("reservations.sellerWizard.saveDraft")}
          </Button>
        </div>
        <h1 className="text-page font-bold tracking-tight text-ink">
          {t("reservations.newReservation")}
        </h1>
        <p className="text-body font-medium text-ink-3">
          {t("reservations.sellerWizard.stepProgress", {
            current: step + 1,
            total: 3,
            subtitle: subtitles[step],
          })}
        </p>
        <div className="mt-2">
          <WizardStepper
            steps={stepLabels}
            current={step}
            onSelect={goToStep}
            disabled={submitting}
          />
        </div>
      </header>

      {submitError && <Banner tone="danger">{submitError}</Banner>}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {step === 0 && (
            <ReserveStepClient
              lot={lot}
              lotMeta={lotMeta}
              lotStatusTone={lotStatusTone}
              lotStatusLabel={lotStatusLabel}
              currency={currency}
              holdHours={holdHours}
              userMode={userMode}
              switchMode={switchMode}
              userQuery={userQuery}
              onQueryChange={handleQueryChange}
              userResults={userResults}
              selectedUser={selectedUser}
              errors={errors}
              onClearSelectedUser={clearSelectedUser}
              onUserSelect={handleUserSelect}
              onLoadMore={handleLoadMore}
              currentPage={currentPage}
              totalPages={totalPages}
              isLoading={isLoading}
              fullName={fullName}
              phone={phone}
              identity={identity}
              rtn={rtn}
              email={email}
              onFieldChange={handleFieldChange}
              onClearFieldError={clearFieldError}
              sellers={sellers}
              sellersLoading={sellersLoading}
              sellersError={sellersError}
              sellerMode={sellerMode}
              selectedSeller={selectedSeller}
              onSellerModeChange={handleSellerModeChange}
              isSeller={isSeller}
              currentUser={currentUser}
              note={note}
              onNoteChange={setNote}
            />
          )}

          {step === 1 && (
            <ReserveStepFinancing
              financingType={financingType}
              onFinancingTypeChange={handleFinancingTypeChange}
              onPaymentTermChange={(value) => {
                setPaymentTerm(value);
                clearFieldError("paymentTerm");
              }}
              onReserveAmountChange={(value) => {
                setReserveAmount(value);
                clearFieldError("reserveAmount");
              }}
              onDownPaymentChange={(value) => {
                setDownPayment(value);
                clearFieldError("downPayment");
              }}
              banks={activeBanks}
              banksLoading={banksLoading}
              banksError={banksError}
              bankId={bankId}
              bankPercent={bankPercent}
              onBankChange={handleBankChange}
              onRetryBanks={onRetryBanks}
              maxPaymentDate={cashMaxPaymentDate}
              errors={financingStepErrors}
              currency={currency}
              price={lotPrice}
              cashPrice={cashPrice}
              financedPrice={displayedFinancedPrice}
              directPriceWarning={directPriceWarning}
              reserve={numericReserve}
              prima={numericDownPayment}
              term={term}
              minPrimaAmount={minPrimaAmount}
              maxPrimaAmount={maxPrimaAmount}
              minReserve={minReserveForPrima}
              reservationMinPercent={minReservePercent}
              downPaymentMinPercent={downPaymentMinPercent}
              downPaymentMaxPercent={downPaymentMaxPercent}
              paymentTermMin={paymentTermMin}
              paymentTermMax={paymentTermMax}
              holdHours={holdHours}
              downPaymentDueDays={dueDays}
              bankPaymentDueMonths={toNumber(bankPaymentDueMonths)}
              preview={financingPreview.preview}
            />
          )}

          {step === 2 && (
            <ReserveStepDocuments
              dniDocument={dniDocument}
              onIdentityFileChange={handleIdentityFileChange}
              onRemoveIdentity={() => setDniDocument(null)}
              rtnDocument={rtnDocument}
              onRtnFileChange={handleRtnFileChange}
              onRemoveRtn={() => setRtnDocument(null)}
              reservationReceipt={reservationReceipt}
              onReceiptFileChange={handleReceiptFileChange}
              onRemoveReceipt={() => setReservationReceipt(null)}
              paymentAccounts={paymentAccounts}
              banks={activeBanks}
              receiptBankId={receiptBankId}
              receiptBankName={receiptBankName}
              onReceiptBankChange={handleReceiptBankChange}
              requirements={documentRequirements}
              errors={errors}
              reserve={numericReserve}
              currency={currency}
              clientName={clientLabel}
              holdHours={holdHours}
            />
          )}
        </div>

        <ReserveRail
          step={step}
          price={lotPrice}
          cashPrice={cashPrice}
          financedPrice={displayedFinancedPrice}
          directPriceWarning={directPriceWarning}
          reserve={numericReserve}
          prima={effectivePrima}
          term={term}
          monthly={monthlyPayment}
          financingType={financingType}
          maxPaymentDate={cashMaxPaymentDate}
          currency={currency}
          lot={lot}
          projectName={resolvedProjectName}
          lotMeta={lotMeta}
          lotStatusTone={lotStatusTone}
          lotStatusLabel={lotStatusLabel}
          assignedSeller={assignedSeller}
          isSeller={isSeller}
          submitting={submitting}
          onPrimary={handlePrimary}
          onSaveDraft={handleSaveDraft}
          savedAt={draft.savedAt}
        />
      </div>
    </div>
  );
}

export default ReserveWizard;

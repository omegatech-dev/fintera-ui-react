import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import debounce from "lodash.debounce";
import { addMonths, format } from "date-fns";
import { usersApi } from "../../../users/api";
import AuthContext from "@/contexts/AuthContext";
import { useLocale } from "@/contexts/LocaleContext";
import { sellerApi } from "../../../seller/api";
import { normalizeSellerList } from "../../../seller/utils/assignment";
import { readPagination } from "@/shared/utils/pagination";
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
import ReserveStepFinancing from "./ReserveStepFinancing";
import ReserveStepDocuments from "./ReserveStepDocuments";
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
import { Banner, Button } from "@/shared/ui";

const STEPS = (t) => [
  t("reservations.sellerWizard.stepClient"),
  t("reservations.sellerWizard.stepFinancing"),
  t("reservations.sellerWizard.stepDocuments"),
];

const SUBTITLES = (t) => [
  t("reservations.sellerWizard.subtitleClient"),
  t("reservations.sellerWizard.subtitleFinancing"),
  t("reservations.sellerWizard.subtitleDocuments"),
];

function WizardStepper({ steps, current, onSelect, disabled }) {
  const { t } = useLocale();

  return (
    <ol
      aria-label={t("reservations.sellerWizard.progressLabel")}
      className="flex flex-wrap items-center gap-2"
    >
      {steps.map((label, index) => {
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

WizardStepper.propTypes = {
  steps: PropTypes.arrayOf(PropTypes.string).isRequired,
  current: PropTypes.number.isRequired,
  onSelect: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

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
}) {
  const { t } = useLocale();
  const { user: currentUser } = useContext(AuthContext);
  const isSeller = currentUser?.role === "seller";

  const [step, setStep] = useState(0);

  const [userMode, setUserMode] = useState("search");
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [identity, setIdentity] = useState("");
  const [rtn, setRtn] = useState("");
  const [email, setEmail] = useState("");

  const [sellers, setSellers] = useState([]);
  const [sellersLoading, setSellersLoading] = useState(true);
  const [sellersError, setSellersError] = useState(null);
  const [sellerMode, setSellerMode] = useState("automatic");
  const [selectedSeller, setSelectedSeller] = useState(null);

  const [financingType, setFinancingType] = useState("direct");
  const [bankId, setBankId] = useState("");
  const [paymentTerm, setPaymentTerm] = useState("12");
  const [reserveAmount, setReserveAmount] = useState("");
  const [downPayment, setDownPayment] = useState("");
  const [receiptBankId, setReceiptBankId] = useState("");
  const [receiptBankName, setReceiptBankName] = useState("");
  const [note, setNote] = useState("");
  const [dniDocument, setDniDocument] = useState(null);
  const [rtnDocument, setRtnDocument] = useState(null);
  const [reservationReceipt, setReservationReceipt] = useState(null);

  const [errors, setErrors] = useState({});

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
    selectedBank && lotPrice > 0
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

  const previewSummary =
    financingPreview.preview?.summary &&
    typeof financingPreview.preview.summary === "object"
      ? financingPreview.preview.summary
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
      pricingErrorToFieldError(financingPreview.error, {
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
      }),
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

  const clearFieldError = useCallback((field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const restoreDraft = useCallback(
    (saved) => {
      if (!saved || typeof saved !== "object") return;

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
        restoredBank && lotPrice > 0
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

  const draftState = useMemo(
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

  useEffect(() => {
    if (isSeller) {
      setSellers([]);
      setSellersLoading(false);
      setSellersError(null);
      return undefined;
    }

    let cancelled = false;

    const loadSellers = async () => {
      setSellersLoading(true);
      setSellersError(null);
      try {
        const data = await sellerApi.listSellers();
        if (!cancelled) setSellers(normalizeSellerList(data));
      } catch {
        if (!cancelled) {
          setSellers([]);
          setSellersError(t("sellerAssignments.sellersError"));
        }
      } finally {
        if (!cancelled) setSellersLoading(false);
      }
    };

    void loadSellers();

    return () => {
      cancelled = true;
    };
  }, [t, isSeller]);

  const handleSellerModeChange = (mode, seller) => {
    setSellerMode(mode);
    setSelectedSeller(mode === "manual" ? seller : null);
  };

  const handleUserSearch = useCallback(async (query, page = 1) => {
    if (query.length > 2) {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          search_term: query,
          role: "user",
          page,
          per_page: 10,
        });
        const data = await usersApi.list(params);

        const fetchedUsers = data.users || [];
        const pagination = data.pagination || {};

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
      debounce((query) => {
        setCurrentPage(1);
        handleUserSearch(query, 1);
      }, 500),
    [handleUserSearch]
  );

  const handleQueryChange = (query) => {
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

  const handleUserSelect = (user) => {
    setFullName(user.full_name);
    setPhone(user.phone);
    setIdentity(formatIdentity(user.identity));
    setRtn(formatRTN(user.rtn));
    setEmail(user.email);
    setSelectedUser(user);
    setUserResults([]);
    setCurrentPage(1);
    setTotalPages(1);
    setUserMode("search");
  };

  const switchMode = (mode) => {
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

  const handleFieldChange = (field, value) => {
    const setters = {
      fullName: setFullName,
      phone: setPhone,
      identity: (next) => setIdentity(formatIdentity(next)),
      rtn: (next) => setRtn(formatRTN(next)),
      email: setEmail,
    };
    setters[field]?.(value);
  };

  const handleIdentityFileChange = (event) => {
    const [file] = event.target.files || [];
    if (file) {
      setDniDocument(file);
      clearFieldError("dniDocument");
    }
    event.target.value = "";
  };

  const handleRtnFileChange = (event) => {
    const [file] = event.target.files || [];
    if (file) {
      setRtnDocument(file);
      clearFieldError("rtnDocument");
    }
    event.target.value = "";
  };

  const handleReceiptFileChange = (event) => {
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

  const handleFinancingTypeChange = (next) => {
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

  const handleBankChange = (value) => {
    setBankId(value);
    clearFieldError("bankId");
  };

  const handleReceiptBankChange = ({ bankId: nextId, bankName }) => {
    setReceiptBankId(nextId);
    setReceiptBankName(bankName);
    clearFieldError("receiptBank");
  };

  const validateClientFields = () => {
    const next = {};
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

  const validateFinancingFields = () => {
    const next = {};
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
      } else if (term < paymentTermMin || term > paymentTermMax) {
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

  const validateStep = (index) => {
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

  const goToStep = (index) => {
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
    const assignedSellerId = isSeller ? currentUser?.id : manualSeller?.id;

    const result = await onSubmit({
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
    });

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
  const lotStatusTone =
    {
      available: "success",
      reserved: "warning",
      financed: "info",
      fully_paid: "neutral",
      sold: "neutral",
    }[lotStatusKey] || "neutral";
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

ReserveWizard.propTypes = {
  lot: PropTypes.shape({
    name: PropTypes.string,
    projectName: PropTypes.string,
    location: PropTypes.string,
    status: PropTypes.string,
    dimensions: PropTypes.string,
    area: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    measurementUnit: PropTypes.string,
    price: PropTypes.number,
    commissionRates: PropTypes.shape({
      direct: PropTypes.number,
      bank: PropTypes.number,
      cash: PropTypes.number,
    }),
  }).isRequired,
  projectId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  lotId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  projectName: PropTypes.string,
  minReservePercent: PropTypes.number,
  reservationTargetAmount: PropTypes.number,
  directFinancingMarkupPercent: PropTypes.number,
  downPaymentMinPercent: PropTypes.number,
  downPaymentDefaultPercent: PropTypes.number,
  downPaymentMaxPercent: PropTypes.number,
  paymentTermMin: PropTypes.number,
  paymentTermMax: PropTypes.number,
  reservationHoldHours: PropTypes.number,
  downPaymentDueDays: PropTypes.number,
  bankPaymentDueMonths: PropTypes.number,
  cashPaymentDueMonths: PropTypes.number,
  requireIdentityDocument: PropTypes.bool,
  requireTaxDocument: PropTypes.bool,
  banks: PropTypes.array,
  banksLoading: PropTypes.bool,
  banksError: PropTypes.object,
  onRetryBanks: PropTypes.func,
  currency: PropTypes.string,
  submitting: PropTypes.bool,
  submitError: PropTypes.string,
  onSubmit: PropTypes.func.isRequired,
  onDraftSaved: PropTypes.func,
  paymentAccounts: PropTypes.array,
};

export default ReserveWizard;

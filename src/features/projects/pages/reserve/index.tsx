import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import useSWR from "swr";
import { motion } from "framer-motion";
import { projectsApi } from "../../api";
import { paymentInstructionsResponseSchema } from "../../schemas";
import { paymentsApi } from "../../../payments/api";
import { useToast } from "@/contexts/ToastContext";
import { useLocale } from "@/contexts/LocaleContext";
import {
  DEFAULT_GENERAL_SETTINGS,
  resolveSettingsNumber,
  useGeneralSettings,
} from "@/contexts/generalSettings";
import { getDefaultCurrency } from "@/shared/utils/formatSettings";
import { useApiQuery } from "@/shared/query/useApiQuery";
import { apiQueryKey } from "@/shared/query/queryKeys";
import {
  areaUnitLabel,
  convertAreaFromM2,
} from "@/shared/utils/units";
import { useFinancingBanks } from "@/features/banks/hooks/useFinancingBanks";
import { OTHER_BANK_VALUE } from "@/shared/forms/receiptBank";
import type {
  ReserveSubmitPayload,
  ReserveSubmitResult,
} from "./ReserveWizard";
import ReserveWizard from "./ReserveWizard";
import type { PaymentAccount } from "./ReserveStepDocuments";
import ReserveProcessingOverlay from "./ReserveProcessingOverlay";
import { formatCurrency } from "./reserveMath";
import { clearReserveDraft } from "./useReserveDraft";

const SUCCESS_FLASH_MS = 600;

/** Narrow an untyped API payload to a record for defensive field reads. */
const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const asText = (value: unknown): string =>
  typeof value === "string" ? value : "";

const asNumberOrString = (value: unknown): number | string | null =>
  typeof value === "number" || typeof value === "string" ? value : null;

const asId = (value: unknown): string | number | undefined =>
  typeof value === "string" || typeof value === "number" ? value : undefined;

function Reserve() {
  const { t } = useLocale();
  const { settings: generalSettings } = useGeneralSettings();
  const { id, lot_id } = useParams();
  const minReservePercent = resolveSettingsNumber(
    generalSettings.reservation_min_percent,
    DEFAULT_GENERAL_SETTINGS.reservation_min_percent
  );
  const downPaymentMinPercent = resolveSettingsNumber(
    generalSettings.down_payment_min_percent,
    DEFAULT_GENERAL_SETTINGS.down_payment_min_percent
  );
  const downPaymentDefaultPercent = resolveSettingsNumber(
    generalSettings.down_payment_default_percent,
    DEFAULT_GENERAL_SETTINGS.down_payment_default_percent
  );
  const downPaymentMaxPercent = resolveSettingsNumber(
    generalSettings.down_payment_max_percent,
    DEFAULT_GENERAL_SETTINGS.down_payment_max_percent
  );
  const reservationTargetAmount = resolveSettingsNumber(
    generalSettings.reservation_target_amount,
    DEFAULT_GENERAL_SETTINGS.reservation_target_amount
  );
  const directFinancingMarkupPercent = resolveSettingsNumber(
    generalSettings.direct_financing_markup_percent,
    DEFAULT_GENERAL_SETTINGS.direct_financing_markup_percent
  );
  const {
    banks,
    loading: banksLoading,
    error: banksError,
    retry: retryBanks,
  } = useFinancingBanks({ activeOnly: true });
  const paymentTermMin = resolveSettingsNumber(
    generalSettings.payment_term_min,
    DEFAULT_GENERAL_SETTINGS.payment_term_min
  );
  const paymentTermMax = resolveSettingsNumber(
    generalSettings.payment_term_max,
    DEFAULT_GENERAL_SETTINGS.payment_term_max
  );
  const reservationHoldHours = resolveSettingsNumber(
    generalSettings.reservation_hold_hours,
    DEFAULT_GENERAL_SETTINGS.reservation_hold_hours
  );
  const downPaymentDueDays = resolveSettingsNumber(
    generalSettings.down_payment_due_days_with_reservation,
    DEFAULT_GENERAL_SETTINGS.down_payment_due_days_with_reservation
  );
  const bankPaymentDueMonths = resolveSettingsNumber(
    generalSettings.bank_payment_due_months,
    DEFAULT_GENERAL_SETTINGS.bank_payment_due_months
  );
  const cashPaymentDueMonths = resolveSettingsNumber(
    generalSettings.cash_payment_due_months,
    DEFAULT_GENERAL_SETTINGS.cash_payment_due_months
  );
  const defaultCurrency =
    generalSettings.default_currency || getDefaultCurrency();
  const requireIdentityDocument = Boolean(
    generalSettings.require_identity_document
  );
  const requireTaxDocument = Boolean(generalSettings.require_tax_document);

  const [error, setError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<
    "creating" | "receipt" | "done" | null
  >(null);
  const [processingHasReceipt, setProcessingHasReceipt] = useState(false);
  const [processingAmount, setProcessingAmount] = useState("");

  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (navigationTimer.current) {
        clearTimeout(navigationTimer.current);
      }
    },
    []
  );

  const { showToast } = useToast();

  const [lotName, setLotName] = useState<string | null>(null);
  const [lotPrice, setLotPrice] = useState(0);
  const [lotLength, setLotLength] = useState<number | string | null>(null);
  const [lotWidth, setLotWidth] = useState<number | string | null>(null);
  const [lotArea, setLotArea] = useState<number | string | null>(null);
  const [lotStatus, setLotStatus] = useState("");
  const [lotMeasurementUnit, setLotMeasurementUnit] = useState("m2");
  const [lotAddress, setLotAddress] = useState("");

  const [projectName, setProjectName] = useState("");
  const [projectAddress, setProjectAddress] = useState("");
  const [projectCommissionRateDirect, setProjectCommissionRateDirect] = useState(0);
  const [projectCommissionRateBank, setProjectCommissionRateBank] = useState(0);
  const [projectCommissionRateCash, setProjectCommissionRateCash] = useState(0);
  const [projectDirectMarkupPercent, setProjectDirectMarkupPercent] =
    useState<number | null>(null);
  const [generatedGuid, setGeneratedGuid] = useState("");

  useEffect(() => {
    setGeneratedGuid(crypto.randomUUID());
  }, []);

  const navigate = useNavigate();

  const instructionsQuery = useApiQuery(
    id && lot_id ? `/api/v1/projects/${id}/payment-instructions` : null,
    { schema: paymentInstructionsResponseSchema }
  );
  const lotQuery = useSWR(
    id && lot_id
      ? apiQueryKey(`/api/v1/projects/${id}/lots/${lot_id}`)
      : null,
    () => projectsApi.getLot(id!, lot_id!)
  );
  const projectQuery = useSWR(
    id ? apiQueryKey(`/api/v1/projects/${id}`) : null,
    () => projectsApi.get(id!)
  );
  const headerLoading = id && lot_id
    ? lotQuery.isLoading || projectQuery.isLoading
    : false;
  const paymentAccounts = useMemo<PaymentAccount[]>(() => {
    const accounts = instructionsQuery.data?.payment_instructions;
    if (!Array.isArray(accounts)) return [];
    return [...accounts].sort(
      (a, b) => Number(b.is_default) - Number(a.is_default)
    );
  }, [instructionsQuery.data]);
  const pageLoading = headerLoading || instructionsQuery.isLoading;

  useEffect(() => {
    if (
      !id ||
      !lot_id ||
      lotQuery.data === undefined ||
      projectQuery.data === undefined
    ) {
      return;
    }
    const lotSource = asRecord(lotQuery.data);
    const lotData = asRecord(lotSource.lot ?? lotSource.data ?? lotQuery.data);
    const projSource = asRecord(projectQuery.data);
    const projData = asRecord(
      projSource.project ?? projSource.data ?? projectQuery.data
    );

    setLotName(
      asText(lotData.name) || t("reservations.lotNumber", { id: lot_id })
    );
    const effective =
      lotData.effective_price && Number(lotData.effective_price) > 0
        ? Number(lotData.effective_price)
        : Number(lotData.price);

    setLotPrice(effective);
    setLotLength(asNumberOrString(lotData.length));
    setLotWidth(asNumberOrString(lotData.width));
    setLotArea(asNumberOrString(lotData.area));
    setLotStatus(asText(lotData.status));
    setLotAddress(asText(lotData.address));
    setLotMeasurementUnit(
      asText(lotData.measurement_unit) ||
        asText(lotData.unit) ||
        asText(projData.measurement_unit) ||
        "m2"
    );

    setProjectName(asText(projData.name));
    setProjectAddress(asText(projData.address));
    setProjectCommissionRateDirect(Number(projData.commission_rate_direct) || 0);
    setProjectCommissionRateBank(Number(projData.commission_rate_bank) || 0);
    setProjectCommissionRateCash(Number(projData.commission_rate_cash) || 0);
    const rawMarkup = projData.direct_financing_markup_percent;
    const markupValue =
      rawMarkup === null || rawMarkup === undefined || rawMarkup === ""
        ? null
        : Number(rawMarkup);
    setProjectDirectMarkupPercent(
      Number.isFinite(markupValue) ? markupValue : null
    );
  }, [id, lot_id, lotQuery.data, projectQuery.data, t]);

  const handleSubmit = async (
    payload: ReserveSubmitPayload
  ): Promise<ReserveSubmitResult> => {
    setFormSubmitting(true);
    setError(null);
    setProcessingAmount(payload.reserveAmount);
    setProcessingHasReceipt(false);
    setSubmitPhase("creating");
    if (navigationTimer.current) {
      clearTimeout(navigationTimer.current);
      navigationTimer.current = null;
    }

    const formData = new FormData();
    formData.append("contract[payment_term]", payload.paymentTerm);
    formData.append("contract[financing_type]", payload.financingType);
    formData.append("contract[reserve_amount]", payload.reserveAmount);
    if (payload.financingType === "bank" && payload.bankId) {
      formData.append("contract[bank_id]", payload.bankId);
    }
    formData.append("contract[down_payment]", payload.downPayment || "0");
    formData.append("contract[guid]", generatedGuid);
    // Only cash collects a payment date at reservation time; the bank sets
    // its own after approval.
    if (
      payload.financingType === "cash" &&
      payload.maxPaymentDate &&
      payload.maxPaymentDate.trim()
    ) {
      formData.append("contract[max_payment_date]", payload.maxPaymentDate.trim());
    }
    formData.append("contract[note]", payload.note);
    formData.append("contract[applicant_user_id]", payload.applicantUserId ? String(payload.applicantUserId) : "");
    if (payload.assignmentOrigin) {
      formData.append("contract[assignment_origin]", payload.assignmentOrigin);
    }
    if (payload.sellerId) {
      formData.append("contract[seller_id]", String(payload.sellerId));
    }
    const referralSlug = new URLSearchParams(window.location.search).get("ref");
    if (referralSlug) {
      formData.append("contract[referral_slug]", referralSlug);
    }
    formData.append("user[full_name]", payload.user.full_name);
    formData.append("user[phone]", payload.user.phone);
    formData.append("user[identity]", payload.user.identity.replace(/\D/g, ""));
    formData.append("user[rtn]", payload.user.rtn.replace(/\D/g, ""));
    formData.append("user[email]", payload.user.email);

    if (payload.dniDocument) {
      formData.append("identity_document", payload.dniDocument);
    }
    if (payload.rtnDocument) {
      formData.append("rtn_document", payload.rtnDocument);
    }

    try {
      const contract = asRecord(
        await projectsApi.createContract(id ?? "", lot_id ?? "", formData)
      );

      clearReserveDraft(id, lot_id);

      const created = asRecord(contract.contract ?? contract);
      const createdReservation = asRecord(created.reservation_payment);
      const contractReservation = asRecord(contract.reservation_payment);
      const reservationPaymentId =
        asId(createdReservation.id) ?? asId(contractReservation.id);
      const hasReceiptStep = Boolean(
        payload.reservationReceipt && reservationPaymentId
      );
      setProcessingHasReceipt(hasReceiptStep);

      const receipt = payload.reservationReceipt;
      if (hasReceiptStep && reservationPaymentId && receipt) {
        setSubmitPhase("receipt");
        try {
          const receiptData = new FormData();
          receiptData.append("receipt", receipt);
          if (
            payload.receiptBankId &&
            payload.receiptBankId !== OTHER_BANK_VALUE
          ) {
            receiptData.append("bank_id", payload.receiptBankId);
          } else if (payload.receiptBankName?.trim()) {
            receiptData.append("bank_name", payload.receiptBankName.trim());
          }
          await paymentsApi.uploadReceipt(reservationPaymentId, receiptData);
          showToast(t("reservations.contractCreatedSuccess"), "success");
        } catch {
          // The reservation exists; only the receipt upload failed.
          showToast(t("reservations.receiptUploadWarning"), "warning");
        }
      } else {
        showToast(t("reservations.contractCreatedSuccess"), "success");
      }

      setSubmitPhase("done");
      const target = created.guid
        ? `/contracts/${String(created.guid)}`
        : `/projects/${id}/lots`;
      navigationTimer.current = setTimeout(() => {
        navigationTimer.current = null;
        navigate(target);
      }, SUCCESS_FLASH_MS);
      return true;
    } catch (rawError) {
      setSubmitPhase(null);
      const err = asRecord(rawError);
      const errBody = asRecord(err.body);
      if (err.code === "NO_ACTIVE_SELLERS") {
        setError(t("reservations.errorNoSellers"));
      } else if (err.code === "IDENTITY_DOCUMENTS_REQUIRED") {
        const missing = Array.isArray(errBody.missing)
          ? (errBody.missing as unknown[])
          : Array.isArray(err.missing)
            ? (err.missing as unknown[])
            : [];
        const fieldByDocument: Record<string, string> = {
          dni: "dniDocument",
          rtn: "rtnDocument",
        };
        const messageByDocument: Record<string, string> = {
          dni: t("reservations.sellerWizard.documentsRequired.identity"),
          rtn: t("reservations.sellerWizard.documentsRequired.rtn"),
        };
        const documentErrors: Record<string, string> = {};
        missing.forEach((document) => {
          const key = String(document);
          const field = fieldByDocument[key];
          const message = messageByDocument[key];
          if (field && message) documentErrors[field] = message;
        });
        if (Object.keys(documentErrors).length) {
          return { documentErrors };
        }
        setError(asText(err.message) || t("reservations.errorCreatingContract"));
      } else {
        setError(asText(err.message) || t("reservations.errorCreatingContract"));
      }
      return false;
    } finally {
      setFormSubmitting(false);
    }
  };

  const headerArea = useMemo(() => {
    if (!lotLength || !lotWidth) return null;
    // Dimensions are meters; convert to the project unit for display.
    return convertAreaFromM2(Number(lotLength) * Number(lotWidth), lotMeasurementUnit);
  }, [lotLength, lotWidth, lotMeasurementUnit]);

  const fmtNum = (value: unknown) =>
    value === null || value === undefined || value === ""
      ? "—"
      : Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });

  const lotDimensions =
    lotLength && lotWidth && Number(lotLength) > 0 && Number(lotWidth) > 0
      ? `${fmtNum(lotWidth)} × ${fmtNum(lotLength)} m`
      : null;
  const lotAreaLabel =
    lotArea != null
      ? `${fmtNum(lotArea)} ${areaUnitLabel(lotMeasurementUnit)}`
      : headerArea != null
        ? `${fmtNum(headerArea)} ${areaUnitLabel(lotMeasurementUnit)}`
        : null;

  return (
    <main className="page-shell min-h-screen w-full bg-canvas px-6 pb-6 xl:px-[48px] xl:pb-[48px]">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
        {pageLoading ? (
          <p className="text-body font-medium text-ink-3">
            {t("common.loading")}
          </p>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <ReserveWizard
              lot={{
                name: lotName,
                projectName,
                location: lotAddress || projectAddress,
                status: lotStatus,
                dimensions: lotDimensions,
                area: lotAreaLabel,
                measurementUnit: lotMeasurementUnit,
                price: lotPrice,
                commissionRates: {
                  direct: projectCommissionRateDirect,
                  bank: projectCommissionRateBank,
                  cash: projectCommissionRateCash,
                },
              }}
              projectId={id}
              lotId={lot_id}
              projectName={projectName}
              minReservePercent={minReservePercent}
              reservationTargetAmount={reservationTargetAmount}
              directFinancingMarkupPercent={
                projectDirectMarkupPercent ?? directFinancingMarkupPercent
              }
              downPaymentMinPercent={downPaymentMinPercent}
              downPaymentDefaultPercent={downPaymentDefaultPercent}
              downPaymentMaxPercent={downPaymentMaxPercent}
              paymentTermMin={paymentTermMin}
              paymentTermMax={paymentTermMax}
              reservationHoldHours={reservationHoldHours}
              downPaymentDueDays={downPaymentDueDays}
              bankPaymentDueMonths={bankPaymentDueMonths}
              cashPaymentDueMonths={cashPaymentDueMonths}
              requireIdentityDocument={requireIdentityDocument}
              requireTaxDocument={requireTaxDocument}
              banks={banks}
              banksLoading={banksLoading}
              banksError={banksError}
              onRetryBanks={retryBanks}
              currency={defaultCurrency}
              submitting={formSubmitting}
              submitError={error}
              onSubmit={handleSubmit}
              onDraftSaved={() =>
                showToast(t("reservations.sellerWizard.draftSaved"), "success")
              }
              paymentAccounts={paymentAccounts}
            />
          </motion.div>
        )}
      </div>

      <ReserveProcessingOverlay
        phase={submitPhase}
        hasReceiptStep={processingHasReceipt}
        lotName={lotName}
        amountLabel={
          processingAmount
            ? formatCurrency(processingAmount, defaultCurrency)
            : null
        }
      />
    </main>
  );
}

export default Reserve;

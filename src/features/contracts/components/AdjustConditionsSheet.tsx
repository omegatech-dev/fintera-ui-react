import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import Field from "@/shared/ui/Field";
import Slider from "@/shared/ui/Slider";
import { useLocale } from "@/contexts/LocaleContext";
import { formatCurrency, formatDate } from "@/shared/utils/formatters";
import {
  computeConditionsPlan,
  firstPendingDueDate,
  paidScheduleAmount,
  pendingScheduleRows,
} from "../utils/conditionsPlan";
import type { Contract, PaymentScheduleRow } from "../types";

const PRIMA_STEP = 5000;

const round2 = (value: unknown): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const percentLabel = (value: unknown): string =>
  `${Math.round((Number(value) || 0) * 10) / 10}%`;

const isReservationRow = (row: PaymentScheduleRow): boolean =>
  String(row?.payment_type || row?.type || "").toLowerCase() === "reservation";

const isInstallmentRow = (row: PaymentScheduleRow): boolean => {
  const type = String(row?.payment_type || row?.type || "").toLowerCase();
  return (
    type === "installment" ||
    Boolean(row?.installment_number || row?.number) ||
    /cuota|installment/i.test(String(row?.description || ""))
  );
};

interface AdjustConditionsSheetProps {
  open: boolean;
  contract?: Contract | null;
  mode?: "adjust" | "approve";
  loading?: boolean;
  submitError?: string;
  minPercent?: number;
  defaultPercent?: number;
  maxPercent?: number;
  reservationMinPercent?: number;
  paymentTermMin?: number;
  paymentTermMax?: number;
  onClose: () => void;
  // The approve flow sends the raw sheet payload; adjust maps it to the
  // conditions endpoint, so both shapes are accepted here.
  onSubmit?: (payload: Record<string, unknown>) => void;
}

function AdjustConditionsSheet({
  open,
  contract,
  mode = "adjust",
  loading = false,
  submitError = "",
  minPercent = 10,
  defaultPercent = 50,
  maxPercent = 80,
  reservationMinPercent = 50,
  paymentTermMin = 3,
  paymentTermMax = 24,
  onClose,
  onSubmit
}: AdjustConditionsSheetProps) {
  const { t } = useLocale();
  const approvalMode = mode === "approve";
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [reserve, setReserve] = useState("");
  const [term, setTerm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open || !contract) return;
    const contractPrice =
      (contract.total_amount ?? contract.amount ?? contract.lot_price ?? "") as
        | string
        | number;
    const basePrice = Number(contractPrice) || 0;
    const prima = Number(contract.down_payment || 0);
    const initialAmount =
      prima > 0 ? prima : round2((basePrice * defaultPercent) / 100);
    const reserveMin = round2((initialAmount * reservationMinPercent) / 100);
    const reserveMax = round2(initialAmount);
    const storedReserve = Number(contract.reserve_amount || 0);
    const storedIsValid =
      storedReserve > 0 &&
      storedReserve >= reserveMin - 0.001 &&
      storedReserve <= reserveMax + 0.001;
    const initialReserve = storedIsValid
      ? storedReserve
      : round2(clamp(100000, reserveMin, reserveMax));
    setPrice(String(contractPrice ?? ""));
    setAmount(String(round2(initialAmount)));
    setReserve(String(initialReserve));
    setTerm(String(contract.payment_term || ""));
    setErrors({});
  }, [contract, defaultPercent, open, reservationMinPercent]);

  const schedule = useMemo(
    () => contract?.payment_schedule || [],
    [contract]
  );

  const reservationLocked = useMemo(
    () =>
      schedule.some((row) => {
        if (!isReservationRow(row)) return false;
        const status = String(row.status || "").toLowerCase();
        return status === "paid" || status === "submitted";
      }),
    [schedule]
  );

  const priceValue = Number(price);
  const hasPrice = Number.isFinite(priceValue) && priceValue > 0;
  // The lot's list price is the cash price; for direct contracts the contract
  // amount already carries the markup, so it is not the comparison base.
  const cashPrice = useMemo(() => {
    const raw =
      contract?.lot_price ??
      contract?.lot_effective_price ??
      contract?.amount;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }, [contract]);
  const showNegotiatedPriceWarning =
    hasPrice && cashPrice > 0 && priceValue <= cashPrice;
  const amountValue = Number(amount);
  const hasAmount = Number.isFinite(amountValue) && amountValue > 0;
  const derivedPercent = hasPrice && hasAmount ? (amountValue / priceValue) * 100 : 0;
  const minAmount = hasPrice ? round2((priceValue * minPercent) / 100) : 0;
  const maxAmount = hasPrice ? round2((priceValue * maxPercent) / 100) : 0;
  const sliderValue = hasAmount ? clamp(amountValue, minAmount, maxAmount) : minAmount;
  const reserveMin = hasAmount ? round2((amountValue * reservationMinPercent) / 100) : 0;
  const reserveMax = hasAmount ? round2(amountValue) : 0;
  const reserveValue = Number(reserve);
  const reserveSliderValue =
    Number.isFinite(reserveValue) && reserveValue > 0
      ? clamp(reserveValue, reserveMin, reserveMax)
      : reserveMin;
  const termValue = Number(term);
  const termSliderValue =
    Number.isFinite(termValue) && termValue > 0
      ? clamp(Math.trunc(termValue), paymentTermMin, paymentTermMax)
      : paymentTermMin;

  const plan = useMemo(
    () =>
      computeConditionsPlan({
        lotPrice: price,
        downPaymentPercent: derivedPercent,
        paymentTerm: term,
        financingType: contract?.financing_type,
      }),
    [contract?.financing_type, derivedPercent, price, term]
  );

  // The reservation range follows the prima: keep the selected value inside
  // its share window without touching a locked (already paid) reservation.
  useEffect(() => {
    if (reservationLocked || !hasAmount) return;
    setReserve((previous) => {
      const current = Number(previous);
      if (Number.isFinite(current) && current >= reserveMin - 0.001 && current <= reserveMax + 0.001) {
        return previous;
      }
      const seed = Number.isFinite(current) && current > 0 ? current : 100000;
      return String(round2(clamp(seed, reserveMin, reserveMax)));
    });
  }, [hasAmount, reservationLocked, reserveMax, reserveMin]);

  const pendingRows = useMemo(() => pendingScheduleRows(schedule), [schedule]);
  const pendingInstallments = useMemo(() => {
    const installments = pendingRows.filter(isInstallmentRow);
    return installments.length > 0 ? installments : pendingRows;
  }, [pendingRows]);
  const pendingCount = pendingInstallments.length;
  const paidTotal = useMemo(() => paidScheduleAmount(schedule), [schedule]);
  const regenFrom = useMemo(
    () => firstPendingDueDate(pendingInstallments),
    [pendingInstallments]
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!hasPrice) {
      nextErrors.price = t("contracts.adjustConditions.priceError");
    }
    if (
      !hasAmount ||
      derivedPercent < minPercent - 0.001 ||
      derivedPercent > maxPercent + 0.001
    ) {
      nextErrors.amount = t("contracts.adjustConditions.percentError", {
        min: minPercent,
        max: maxPercent,
      });
    }

    if (!reservationLocked) {
      const reserveValue = Number(reserve);
      const reserveShare = hasAmount ? amountValue * (reservationMinPercent / 100) : 0;
      if (
        !Number.isFinite(reserveValue) ||
        reserveValue < 0 ||
        (hasAmount && reserveValue > amountValue) ||
        (reserveShare > 0 && reserveValue < reserveShare - 0.001)
      ) {
        nextErrors.reserve = t("contracts.adjustConditions.reservationError", {
          min: reservationMinPercent,
        });
      }
    }

    if (plan.direct) {
      const termValue = Number(term);
      if (
        !Number.isFinite(termValue) ||
        termValue < paymentTermMin ||
        termValue > paymentTermMax
      ) {
        nextErrors.term = t("contracts.adjustConditions.termRangeError", {
          min: paymentTermMin,
          max: paymentTermMax,
        });
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit?.({
      lot_price: priceValue,
      down_payment_percent: derivedPercent,
      ...(reservationLocked ? {} : { reserve_amount: Number(reserve) }),
      ...(plan.direct ? { payment_term: Number(term) } : {}),
    });
  };

  const setPriceValue = (value: string) => {
    setPrice(value);
    if (errors.price) setErrors((current) => ({ ...current, price: "" }));

    const nextPrice = Number(value);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) return;
    const nextMin = (nextPrice * minPercent) / 100;
    const nextMax = (nextPrice * maxPercent) / 100;
    setAmount((previous) => {
      const current = Number(previous);
      const seed =
        Number.isFinite(current) && current > 0
          ? current
          : (nextPrice * defaultPercent) / 100;
      return String(round2(clamp(seed, nextMin, nextMax)));
    });
  };

  const setAmountValue = (value: string) => {
    setAmount(value);
    if (errors.amount) {
      setErrors((current) => ({
        ...current,
        amount: "",
        ...(approvalMode ? { reserve: "" } : {}),
      }));
    }
  };

  const setReserveValue = (value: string) => {
    setReserve(value);
    if (errors.reserve) setErrors((current) => ({ ...current, reserve: "" }));
  };

  const setTermValue = (value: string) => {
    setTerm(value);
    if (errors.term) setErrors((current) => ({ ...current, term: "" }));
  };

  const contractLabel = contract
    ? t("contracts.adjustConditions.subtitle", {
        id: contract.id,
        lot: contract.lot_name || "—",
      })
    : "";

  const planCountLabel = plan.direct
    ? t("contracts.adjustConditions.planCount", { count: plan.term })
    : t("contracts.adjustConditions.planPayments", { count: pendingCount });

  return (
    <Dialog
      open={open}
      onClose={loading ? () => {} : onClose}
      ariaLabel={t("contracts.adjustConditions.title")}
      size="md"
      side="right"
      flush
    >
      <div className="flex h-12 items-center justify-between rounded-t-sheet border-b border-line px-4">
        <h2 className="text-label font-bold text-ink">
          {t("contracts.adjustConditions.title")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="flex h-8 w-8 items-center justify-center rounded-control text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <p className="text-body text-ink-3">{contractLabel}</p>

        <div className="flex items-start gap-2.5 rounded-control border border-warning/30 bg-warning-soft px-3.5 py-3">
          <FontAwesomeIcon
            icon={faTriangleExclamation}
            className="mt-0.5 text-warning"
          />
          <p className="text-label font-medium text-ink-2">
            {approvalMode
              ? t("contracts.adjustConditions.approvalTopNotice")
              : t("contracts.adjustConditions.approvedNotice")}
          </p>
        </div>

        <Field
          label={t("contracts.adjustConditions.priceLabel")}
          hint={t("contracts.adjustConditions.priceHint")}
          error={errors.price}
        >
          <input
            type="number"
            min="1"
            step="0.01"
            inputMode="decimal"
            className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-body-lg text-ink outline-none focus:border-brand-strong"
            value={price}
            onChange={(event) => setPriceValue(event.target.value)}
          />
        </Field>

        {showNegotiatedPriceWarning && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-control border border-warning/30 bg-warning-soft px-3.5 py-3"
          >
            <FontAwesomeIcon
              icon={faTriangleExclamation}
              className="mt-0.5 text-warning"
            />
            <p className="text-label font-medium text-ink-2">
              {t("contracts.adjustConditions.negotiatedPriceWarning", {
                price: formatCurrency(priceValue),
                cashPrice: formatCurrency(cashPrice),
              })}
            </p>
          </div>
        )}

        <Field
          label={t("contracts.adjustConditions.primaLabel")}
          hint={t("contracts.adjustConditions.primaHint", {
            default: defaultPercent,
            min: minPercent,
          })}
          error={errors.amount}
        >
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={minAmount || undefined}
              max={maxAmount || undefined}
              step="100"
              inputMode="decimal"
              className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-body-lg text-ink outline-none focus:border-brand-strong"
              value={amount}
              onChange={(event) => setAmountValue(event.target.value)}
              aria-label={t("contracts.adjustConditions.primaAmountLabel")}
            />
            <span className="text-body-lg font-semibold text-ink-3">L</span>
            <span className="ml-auto shrink-0 text-title font-bold tabular-nums text-ink">
              {percentLabel(derivedPercent)}
            </span>
          </div>
        </Field>

        <Slider
          label={t("contracts.adjustConditions.primaRangeLabel", {
            step: formatCurrency(PRIMA_STEP),
          })}
          value={sliderValue}
          min={minAmount}
          max={maxAmount}
          step={PRIMA_STEP}
          disabled={!hasPrice || maxAmount <= minAmount}
          onChange={(value) => setAmountValue(String(value))}
          formatValue={(value) => formatCurrency(value)}
          minLabel={`${formatCurrency(minAmount)} · ${minPercent}%`}
          maxLabel={`${formatCurrency(maxAmount)} · ${maxPercent}%`}
          ariaLabel={t("contracts.adjustConditions.primaRangeLabel", {
            step: formatCurrency(PRIMA_STEP),
          })}
        />

        <Field
          label={t("contracts.adjustConditions.reservationLabel")}
          hint={
            reservationLocked
              ? t("contracts.adjustConditions.reservationLockedHint")
              : t("contracts.adjustConditions.reservationHint", {
                  min: reservationMinPercent,
                })
          }
          error={errors.reserve}
        >
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              step="100"
              inputMode="decimal"
              disabled={reservationLocked}
              className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-body-lg text-ink outline-none focus:border-brand-strong disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-3"
              value={reserve}
              onChange={(event) => setReserveValue(event.target.value)}
              aria-label={t("contracts.adjustConditions.reservationLabel")}
            />
            <span className="text-body-lg font-semibold text-ink-3">L</span>
          </div>
        </Field>

        <Slider
          label={t("contracts.adjustConditions.reservationRangeLabel", {
            step: formatCurrency(PRIMA_STEP),
          })}
          value={reserveSliderValue}
          min={reserveMin}
          max={reserveMax}
          step={PRIMA_STEP}
          disabled={
            reservationLocked || !hasAmount || reserveMax <= reserveMin
          }
          onChange={(value) => setReserveValue(String(value))}
          formatValue={(value) => formatCurrency(value)}
          minLabel={`${formatCurrency(reserveMin)} · ${reservationMinPercent}%`}
          maxLabel={formatCurrency(reserveMax)}
          ariaLabel={t("contracts.adjustConditions.reservationRangeLabel", {
            step: formatCurrency(PRIMA_STEP),
          })}
        />

        {plan.direct ? (
          <>
          <Field
            label={t("contracts.adjustConditions.termLabel")}
            hint={t("contracts.adjustConditions.termRangeHint", {
              min: paymentTermMin,
              max: paymentTermMax,
            })}
            error={errors.term}
          >
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={paymentTermMin}
                max={paymentTermMax}
                step="1"
                inputMode="numeric"
                className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-body-lg text-ink outline-none focus:border-brand-strong"
                value={term}
                onChange={(event) => setTermValue(event.target.value)}
                aria-label={t("contracts.adjustConditions.termLabel")}
              />
              <span className="text-body-lg font-semibold text-ink-3">
                {t("contracts.adjustConditions.termHint")}
              </span>
            </div>
          </Field>
          <Slider
            label={t("contracts.adjustConditions.termRangeLabel", {
              min: paymentTermMin,
              max: paymentTermMax,
            })}
            value={termSliderValue}
            min={paymentTermMin}
            max={paymentTermMax}
            step={1}
            onChange={(value) => setTermValue(String(value))}
            formatValue={(value) =>
              t("contracts.adjustConditions.termValue", { months: value })
            }
            minLabel={t("contracts.adjustConditions.termValue", {
              months: paymentTermMin,
            })}
            maxLabel={t("contracts.adjustConditions.termValue", {
              months: paymentTermMax,
            })}
            ariaLabel={t("contracts.adjustConditions.termRangeLabel", {
              min: paymentTermMin,
              max: paymentTermMax,
            })}
          />
          </>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-3.5 py-2.5">
            <span className="text-label font-semibold text-ink-3">
              {t("contracts.adjustConditions.termLabel")}
            </span>
            <span className="text-body font-bold text-ink">
              {t("contracts.adjustConditions.termValue", {
                months: contract?.payment_term || "—",
              })}
            </span>
            <span className="text-micro font-medium text-ink-3">
              {t("contracts.adjustConditions.termHint")}
            </span>
          </div>
        )}

        <section className="rounded-control border border-line bg-surface-2 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
              {t("contracts.adjustConditions.planTitle")}
            </p>
            <span className="text-micro font-bold uppercase tracking-wide text-brand-strong">
              {planCountLabel}
            </span>
          </div>
          <dl className="mt-2 space-y-1.5 text-label">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-3">
                {t("contracts.adjustConditions.planPrima", {
                  percent: Math.round(plan.percent),
                })}
              </dt>
              <dd className="font-bold tabular-nums text-ink">
                {formatCurrency(plan.prima)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-3">
                {t("contracts.adjustConditions.planFinanced")}
              </dt>
              <dd className="font-bold tabular-nums text-ink">
                {formatCurrency(plan.financed)}
              </dd>
            </div>
            {plan.direct && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-3">
                  {t("contracts.adjustConditions.planInstallment")}
                </dt>
                <dd className="font-bold tabular-nums text-ink">
                  {formatCurrency(plan.installment || 0)}
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-2.5 text-micro text-ink-3">
            {approvalMode
              ? t("contracts.adjustConditions.approvalPlanNotice")
              : regenFrom
                ? t("contracts.adjustConditions.regenDate", {
                    count: pendingCount,
                    date: formatDate(regenFrom),
                  })
                : t("contracts.adjustConditions.regenNoDate", {
                    count: pendingCount,
                  })}
          </p>
        </section>

        {approvalMode ? (
          <div className="flex items-start gap-2.5 rounded-control border border-info/25 bg-info-soft px-3.5 py-3">
            <FontAwesomeIcon
              icon={faTriangleExclamation}
              className="mt-0.5 text-info"
            />
            <p className="text-label font-medium text-ink-2">
              {t("contracts.adjustConditions.approvalWarning")}
            </p>
          </div>
        ) : (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-control border border-danger/25 bg-danger-soft px-3.5 py-3"
          >
            <FontAwesomeIcon
              icon={faTriangleExclamation}
              className="mt-0.5 text-danger"
            />
            <p className="text-label font-medium text-ink-2">
              {paidTotal > 0
                ? t("contracts.adjustConditions.regenWarning", {
                    count: pendingCount,
                    amount: formatCurrency(paidTotal),
                  })
                : t("contracts.adjustConditions.regenWarningNoPaid", {
                    count: pendingCount,
                  })}
            </p>
          </div>
        )}

        {submitError && (
          <p role="alert" className="text-label font-semibold text-danger">
            {submitError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={loading}
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={loading} disabled={loading}>
            {approvalMode
              ? t("contracts.adjustConditions.approveConfirm")
              : t("contracts.adjustConditions.save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export default AdjustConditionsSheet;

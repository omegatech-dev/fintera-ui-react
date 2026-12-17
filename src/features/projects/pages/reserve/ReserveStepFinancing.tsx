import { useMemo, type ChangeEvent, type ReactNode } from "react";
import { addMonths } from "date-fns";
import { useLocale, type TranslationParams } from "@/contexts/LocaleContext";
import Button from "@/shared/ui/Button";
import Card from "@/shared/ui/Card";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";
import SegmentedControl from "@/shared/ui/SegmentedControl";
import Select from "@/shared/ui/Select";
import Slider from "@/shared/ui/Slider";
import ReserveStepFooter from "./ReserveStepFooter";
import { CheckIcon } from "./ReserveIcons";
import {
  buildBalancePlan,
  buildPaymentPlan,
  buildPreviewPlan,
  formatCurrency,
  formatDate,
  percentOf,
} from "./reserveMath";

type TranslateFn = (key: string, params?: TranslationParams) => string;

type ScheduleRowProps = {
  label: ReactNode;
  when: ReactNode;
  amount: ReactNode;
  strong?: boolean;
};

function ScheduleRow({ label, when, amount, strong = false }: ScheduleRowProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_96px_90px] items-center gap-2 text-label">
      <span
        className={
          strong ? "truncate font-bold text-ink" : "truncate text-ink-2"
        }
      >
        {label}
      </span>
      <span className="truncate text-right text-micro font-medium text-ink-3">
        {when}
      </span>
      <span className="truncate text-right font-bold tabular-nums text-ink">
        {amount}
      </span>
    </div>
  );
}

function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-micro font-medium text-danger">
      {message}
    </p>
  );
}

// The reserve slider is shared by every modality: direct and bank bound it
// with the (chosen) prima, and cash now does the same with its declared
// prima passed through minReserve/safeReserveMax.
type PercentParam = string | number;

type ReserveAmountSliderProps = {
  reserve: unknown;
  safeReserveMin: number;
  safeReserveMax: number;
  reservationMinPercent?: PercentParam | null;
  currency: string;
  error?: string | null;
  onChange: (value: string) => void;
  t: TranslateFn;
};

function ReserveAmountSlider({
  reserve,
  safeReserveMin,
  safeReserveMax,
  reservationMinPercent,
  currency,
  error,
  onChange,
  t,
}: ReserveAmountSliderProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Slider
        label={t("reservations.sellerWizard.reserveSlider.label")}
        description={t("reservations.sellerWizard.reserveSlider.description")}
        value={Number(reserve) || 0}
        min={safeReserveMin}
        max={safeReserveMax}
        step={1000}
        onChange={(value) => onChange(String(value))}
        formatValue={(value) => formatCurrency(value, currency)}
        minLabel={t("reservations.sellerWizard.reserveSlider.min", {
          amount: formatCurrency(safeReserveMin, currency),
          percent: reservationMinPercent,
        })}
        maxLabel={t("reservations.sellerWizard.reserveSlider.max", {
          amount: formatCurrency(safeReserveMax, currency),
        })}
        notice={t("reservations.sellerWizard.reserveSlider.notice")}
        invalid={!!error}
        ariaLabel={t("reservations.sellerWizard.reserveSlider.label")}
      />
      <FieldError message={error} />
    </div>
  );
}

type PrimaSliderProps = {
  prima: unknown;
  price: unknown;
  safePrimaMin: number;
  safePrimaMax: number;
  downPaymentMinPercent?: PercentParam | null;
  downPaymentMaxPercent?: PercentParam | null;
  currency: string;
  error?: string | null;
  onChange: (value: string) => void;
  t: TranslateFn;
};

function PrimaSlider({
  prima,
  price,
  safePrimaMin,
  safePrimaMax,
  downPaymentMinPercent,
  downPaymentMaxPercent,
  currency,
  error,
  onChange,
  t,
}: PrimaSliderProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Slider
        label={t("reservations.sellerWizard.primaSlider.label")}
        description={t("reservations.sellerWizard.primaSlider.description")}
        value={Number(prima) || safePrimaMin}
        min={safePrimaMin}
        max={safePrimaMax}
        step={1000}
        onChange={(value) => onChange(String(value))}
        formatValue={(value) => formatCurrency(value, currency)}
        valueBadge={`${percentOf(Number(prima) || safePrimaMin, price)}%`}
        minLabel={t("reservations.sellerWizard.primaSlider.min", {
          percent: downPaymentMinPercent,
          amount: formatCurrency(safePrimaMin, currency),
        })}
        maxLabel={t("reservations.sellerWizard.primaSlider.max", {
          percent: downPaymentMaxPercent,
          amount: formatCurrency(safePrimaMax, currency),
        })}
        invalid={!!error}
        ariaLabel={t("reservations.sellerWizard.primaSlider.label")}
      />
      <FieldError message={error} />
    </div>
  );
}

type FinancingBank = {
  id: string | number;
  name?: string | null;
};

type BankSelectorProps = {
  banks: FinancingBank[];
  banksLoading: boolean;
  banksError?: unknown;
  bankId?: string | number | null;
  bankPercent?: number | string | null;
  error?: string | null;
  onBankChange?: (bankId: string) => void;
  onRetry?: () => void;
  disabled?: boolean;
  t: TranslateFn;
};

function BankSelector({
  banks,
  banksLoading,
  banksError,
  bankId,
  bankPercent,
  error,
  onBankChange,
  onRetry,
  disabled,
  t,
}: BankSelectorProps) {
  if (banksLoading) {
    return (
      <p className="text-label font-medium text-ink-3" aria-live="polite">
        {t("reservations.sellerWizard.banksLoading")}
      </p>
    );
  }

  if (banksError) {
    return (
      <div className="flex flex-col gap-2">
        <p role="alert" className="text-label font-medium text-danger">
          {t("reservations.sellerWizard.banksError")}
        </p>
        {onRetry && (
          <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
            {t("common.retry")}
          </Button>
        )}
      </div>
    );
  }

  if (banks.length === 0) {
    return (
      <p
        role="status"
        className="rounded-control bg-warning-soft px-3 py-2 text-label font-medium text-warning"
      >
        {t("reservations.sellerWizard.noBanks")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Field label={t("reservations.sellerWizard.bankLabel")} required>
        <Select
          value={bankId || ""}
          onChange={(event: ChangeEvent<HTMLSelectElement>) =>
            onBankChange?.(event.target.value)
          }
          invalid={Boolean(error)}
          disabled={disabled}
          aria-label={t("reservations.sellerWizard.bankLabel")}
        >
          <option value="">
            {t("reservations.sellerWizard.bankPlaceholder")}
          </option>
          {banks.map((bank: FinancingBank) => (
            <option key={bank.id} value={bank.id}>
              {bank.name}
            </option>
          ))}
        </Select>
      </Field>
      {bankPercent !== null && Number.isFinite(Number(bankPercent)) && (
        <p className="text-micro font-medium text-ink-3">
          {t("reservations.sellerWizard.bankReferenceHint", {
            percent: bankPercent,
          })}
        </p>
      )}
      <FieldError message={error} />
    </div>
  );
}

type ReserveStepFinancingProps = {
  financingType: string;
  onFinancingTypeChange: (value: string) => void;
  onPaymentTermChange: (value: string) => void;
  onReserveAmountChange: (value: string) => void;
  onDownPaymentChange: (value: string) => void;
  banks?: FinancingBank[];
  banksLoading?: boolean;
  banksError?: unknown;
  bankId?: string | number | null;
  bankPercent?: number | string | null;
  onBankChange?: (bankId: string) => void;
  onRetryBanks?: () => void;
  maxPaymentDate?: string | null;
  errors: Record<string, string | undefined>;
  currency: string;
  price: unknown;
  cashPrice?: unknown;
  financedPrice?: unknown;
  directPriceWarning?: boolean;
  reserve: unknown;
  prima: unknown;
  term: unknown;
  minPrimaAmount?: unknown;
  maxPrimaAmount?: unknown;
  minReserve?: unknown;
  reservationMinPercent?: PercentParam | null;
  downPaymentMinPercent?: PercentParam | null;
  downPaymentMaxPercent?: PercentParam | null;
  paymentTermMin?: unknown;
  paymentTermMax?: unknown;
  holdHours?: string | number;
  downPaymentDueDays?: unknown;
  bankPaymentDueMonths?: number | string;
  preview?: Record<string, unknown> | null;
};

function ReserveStepFinancing({
  financingType,
  onFinancingTypeChange,
  onPaymentTermChange,
  onReserveAmountChange,
  onDownPaymentChange,
  banks = [],
  banksLoading = false,
  banksError = null,
  bankId = "",
  bankPercent = null,
  onBankChange,
  onRetryBanks,
  maxPaymentDate,
  errors,
  currency,
  price,
  cashPrice,
  financedPrice,
  directPriceWarning = false,
  reserve,
  prima,
  term,
  minPrimaAmount,
  maxPrimaAmount,
  minReserve,
  reservationMinPercent,
  downPaymentMinPercent,
  downPaymentMaxPercent,
  paymentTermMin,
  paymentTermMax,
  holdHours,
  downPaymentDueDays,
  bankPaymentDueMonths = 4,
  preview = null,
}: ReserveStepFinancingProps) {
  const { t } = useLocale();
  const isDirect = financingType === "direct";
  const isBank = financingType === "bank";
  const isCash = financingType === "cash";
  const localPlan = useMemo(() => {
    if (isDirect) {
      return buildPaymentPlan({
        price,
        financedPrice,
        prima,
        reserve,
        term,
        downPaymentDueDays,
      });
    }
    return buildBalancePlan({
      price,
      reserve,
      prima,
      maxPaymentDate,
      financingType,
      downPaymentDueDays,
    });
  }, [
    isDirect,
    price,
    financedPrice,
    prima,
    reserve,
    term,
    downPaymentDueDays,
    maxPaymentDate,
    financingType,
  ]);
  // While the preview is pending, failed, or unavailable the table keeps
  // rendering the local plan, so the section never goes blank.
  const plan = useMemo(() => buildPreviewPlan(preview) || localPlan, [
    preview,
    localPlan,
  ]);

  // Bank and cash bound the reserve with the declared prima; direct bounds it
  // with the minimum (unchanged prima at that point).
  const safePrimaMin = Math.max(Number(minPrimaAmount) || 0, 0);
  const safePrimaMax = Math.max(Number(maxPrimaAmount) || 0, safePrimaMin);
  const effectivePrima = Number(prima) || safePrimaMin;
  const safeReserveMax = Math.max(effectivePrima, 0);
  const safeReserveMin = Math.min(
    Math.max(Number(minReserve) || 0, 0),
    safeReserveMax
  );
  const safeTermMin = Math.max(Number(paymentTermMin) || 1, 1);
  const safeTermMax = Math.max(Number(paymentTermMax) || safeTermMin, safeTermMin);
  const safeBankPaymentDueMonths = Math.max(Math.trunc(Number(bankPaymentDueMonths) || 0), 0);
  const bankBalanceEstimateDate = useMemo(
    () => addMonths(new Date(), safeBankPaymentDueMonths),
    [safeBankPaymentDueMonths]
  );

  return (
    <Card bodyClassName="flex flex-col gap-[18px] p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-section font-bold text-ink">
          {t("reservations.sellerWizard.financingTitle")}
        </h2>
        <p className="text-body font-medium text-ink-3">
          {t("reservations.sellerWizard.financingSubtitle")}
        </p>
      </div>

      <SegmentedControl
        value={financingType}
        onChange={onFinancingTypeChange}
        options={[
          { value: "direct", label: t("reservations.direct") },
          { value: "bank", label: t("reservations.bank") },
          { value: "cash", label: t("reservations.cash") },
        ]}
      />

      {isDirect ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5 rounded-control bg-surface-2 p-3">
            <div className="flex items-center justify-between gap-3 text-label">
              <span className="text-ink-2">
                {t("reservations.sellerWizard.cashPrice")}
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatCurrency(cashPrice ?? price, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-label">
              <span className="text-ink-2">
                {t("reservations.sellerWizard.financedPrice")}
              </span>
              <span className="font-bold tabular-nums text-ink">
                {formatCurrency(financedPrice ?? price, currency)}
              </span>
            </div>
            {directPriceWarning && (
              <p
                role="status"
                className="text-micro font-semibold text-warning"
              >
                {t("reservations.sellerWizard.directPriceWarning")}
              </p>
            )}
          </div>

          <ReserveAmountSlider
            reserve={reserve}
            safeReserveMin={safeReserveMin}
            safeReserveMax={safeReserveMax}
            reservationMinPercent={reservationMinPercent}
            currency={currency}
            error={errors.reserveAmount}
            onChange={onReserveAmountChange}
            t={t}
          />

          <div className="flex flex-col gap-1.5">
            <Slider
              label={t("reservations.sellerWizard.termSlider.label")}
              description={t("reservations.sellerWizard.termSlider.description", {
                min: safeTermMin,
                max: safeTermMax,
              })}
              value={Number(term) || safeTermMin}
              min={safeTermMin}
              max={safeTermMax}
              step={1}
              onChange={(value) => onPaymentTermChange(String(value))}
              formatValue={(value) =>
                t("reservations.sellerWizard.termSlider.value", { count: value })
              }
              minLabel={t("reservations.sellerWizard.termSlider.min", {
                min: safeTermMin,
              })}
              maxLabel={t("reservations.sellerWizard.termSlider.max", {
                max: safeTermMax,
              })}
              invalid={!!errors.paymentTerm}
              ariaLabel={t("reservations.sellerWizard.termSlider.label")}
            />
            <FieldError message={errors.paymentTerm} />
          </div>

          <PrimaSlider
            prima={prima}
            price={price}
            safePrimaMin={safePrimaMin}
            safePrimaMax={safePrimaMax}
            downPaymentMinPercent={downPaymentMinPercent}
            downPaymentMaxPercent={downPaymentMaxPercent}
            currency={currency}
            error={errors.downPayment}
            onChange={onDownPaymentChange}
            t={t}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {isBank && (
            <BankSelector
              banks={banks}
              banksLoading={banksLoading}
              banksError={banksError}
              bankId={bankId}
              bankPercent={bankPercent}
              error={errors.bankId}
              onBankChange={onBankChange}
              onRetry={onRetryBanks}
              t={t}
            />
          )}

          <ReserveAmountSlider
            reserve={reserve}
            safeReserveMin={safeReserveMin}
            safeReserveMax={safeReserveMax}
            reservationMinPercent={reservationMinPercent}
            currency={currency}
            error={errors.reserveAmount}
            onChange={onReserveAmountChange}
            t={t}
          />

          {isBank ? (
            <div className="flex flex-col gap-1.5">
              <Field
                label={t("reservations.sellerWizard.primaSlider.label")}
                hint={t("reservations.sellerWizard.bankPrimaHint")}
                error={errors.downPayment}
              >
                <Input
                  type="number"
                  value={Number(prima) || 0}
                  readOnly
                  className="bg-surface-2 font-semibold"
                  aria-label={t("reservations.sellerWizard.primaSlider.label")}
                />
              </Field>
            </div>
          ) : (
            <PrimaSlider
              prima={prima}
              price={price}
              safePrimaMin={safePrimaMin}
              safePrimaMax={safePrimaMax}
              downPaymentMinPercent={downPaymentMinPercent}
              downPaymentMaxPercent={downPaymentMaxPercent}
              currency={currency}
              error={errors.downPayment}
              onChange={onDownPaymentChange}
              t={t}
            />
          )}

          {isCash && (
            <p className="text-micro font-medium text-ink-3">
              {t("reservations.sellerWizard.cashMonthsDueDate", {
                date: maxPaymentDate ? formatDate(maxPaymentDate) : "—",
              })}
            </p>
          )}
        </div>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-label font-bold text-ink-2">
            {t("reservations.sellerWizard.paymentPlan")}
          </p>
          <p className="text-micro font-medium text-ink-3">
            {t("reservations.sellerWizard.paymentCount", {
              count: plan.paymentCount,
            })}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 rounded-control bg-surface-2 p-3">
          <ScheduleRow
            label={t("reservations.sellerWizard.reserveRow")}
            when={
              plan.reserveDate
                ? formatDate(plan.reserveDate)
                : t("reservations.sellerWizard.today")
            }
            amount={formatCurrency(plan.reserveAmount, currency)}
            strong
          />

          {plan.primaBalance > 0 && (
            <ScheduleRow
              label={t("reservations.sellerWizard.primaComplement")}
              when={
                plan.primaDate
                  ? formatDate(plan.primaDate)
                  : t("reservations.sellerWizard.today")
              }
              amount={formatCurrency(plan.primaBalance, currency)}
            />
          )}

          {isDirect && plan.term >= 1 && (
            <ScheduleRow
              label={t("reservations.sellerWizard.installmentRow", {
                index: 1,
                total: plan.term,
              })}
              when={formatDate(plan.firstDate)}
              amount={formatCurrency(plan.firstAmount, currency)}
            />
          )}

          {isDirect && plan.term >= 2 && (
            <ScheduleRow
              label={t("reservations.sellerWizard.installmentRow", {
                index: 2,
                total: plan.term,
              })}
              when={formatDate(plan.secondDate)}
              amount={formatCurrency(plan.secondAmount, currency)}
            />
          )}

          {isDirect && plan.term >= 3 && (
            <ScheduleRow
              label={
                plan.remainingCount === 1
                  ? t("reservations.sellerWizard.installmentRow", {
                      index: 3,
                      total: plan.term,
                    })
                  : t("reservations.sellerWizard.remainingInstallments", {
                      total: plan.term,
                    })
              }
              when={t(
                plan.remainingCount === 1
                  ? "reservations.sellerWizard.remainingCountOne"
                  : "reservations.sellerWizard.remainingCount",
                { count: plan.remainingCount }
              )}
              amount={formatCurrency(plan.remainingAmount, currency)}
            />
          )}

          {!isDirect && (
            <ScheduleRow
              label={t("reservations.sellerWizard.balanceRow")}
              when={
                isBank
                  ? t("reservations.sellerWizard.balanceCoordinatedWithBank")
                  : plan.balanceDate
                    ? formatDate(plan.balanceDate)
                    : t("reservations.sellerWizard.today")
              }
              amount={formatCurrency(plan.balance, currency)}
            />
          )}
        </div>

        {isDirect && plan.term > 0 && (
          <p className="text-micro font-medium text-ink-3">
            {t("reservations.sellerWizard.paymentHint", {
              count: plan.term,
              day: plan.dueDay,
            })}
          </p>
        )}

        {isBank && (
          <p className="text-micro font-medium text-ink-3">
            {t("reservations.sellerWizard.bankBalanceEstimate", {
              date: formatDate(bankBalanceEstimateDate),
              months: safeBankPaymentDueMonths,
            })}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-1.5">
        <p className="text-label font-bold text-ink-2">
          {t("reservations.sellerWizard.conditions")}
        </p>
        <ul className="flex flex-col gap-1.5">
          {[
            t("reservations.sellerWizard.conditionRate"),
            t("reservations.sellerWizard.conditionHold", { hours: holdHours }),
            t("reservations.sellerWizard.conditionAdjust"),
          ].map((condition) => (
            <li
              key={condition}
              className="flex items-center gap-2 text-label text-ink-2"
            >
              <CheckIcon className="h-3.5 w-3.5 shrink-0 text-brand-mid" />
              <span>{condition}</span>
            </li>
          ))}
        </ul>
      </section>

      <ReserveStepFooter
        note={t("reservations.sellerWizard.documentsNextStep")}
        holdHours={holdHours}
      />
    </Card>
  );
}

export default ReserveStepFinancing;


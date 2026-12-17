import { useEffect, useState } from "react";
import useSWR from "swr";
import { useLocale } from "@/contexts/LocaleContext";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";
import Select from "@/shared/ui/Select";
import { apiQueryKey } from "@/shared/query/queryKeys";
import { sellerApi } from "@/features/seller/api";
import { useCommissionRules } from "@/features/seller/hooks/useCommissionRules";
import type { CommissionRules, SellerRow } from "../types";
import {
  DEFAULT_RULES,
  buildExceptionChanges,
  buildRulesPayload,
  buildSellerRows,
  normalizeExceptions,
  normalizeRules,
  normalizeSellers,
} from "./rulesUtils";

const messageOf = (error: unknown): string | undefined => {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return undefined;
};


function RateInput({
  label,
  value,
  onChange,
  disabled,
  suffix = "%",
  min = "0",
  max = "100",
  step = "0.1",
  width = "w-24",
}: {
  label: string;
  value: string | number;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  suffix?: string;
  min?: string;
  max?: string;
  step?: string;
  width?: string;
}) {
  return (
    <div className={`relative shrink-0 ${width}`}>
      <Input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-label={label}
        className="h-9 pl-3 pr-10 text-right tabular-nums"
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-micro text-ink-3">
        {suffix}
      </span>
    </div>
  );
}

function CommissionRulesSheet({
  open = false,
  sellers = [],
  onClose,
  onSaved,
}: {
  open?: boolean;
  sellers?: string[];
  onClose?: () => void;
  onSaved?: () => void;
}) {
  const { t } = useLocale();
  const [rules, setRules] = useState<CommissionRules>(DEFAULT_RULES);
  const [rows, setRows] = useState<SellerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const propSellersKey = sellers.join("|");
  const rulesQuery = useCommissionRules(open);
  const exceptionsQuery = useSWR(
    open ? apiQueryKey("/api/v1/commissions/exceptions") : null,
    () => sellerApi.listCommissionExceptions()
  );
  const sellersQuery = useSWR(
    open ? apiQueryKey("/api/v1/sellers") : null,
    () => sellerApi.listSellers({})
  );

  const rulesData = rulesQuery.data;
  const rulesFailed = Boolean(rulesQuery.error);
  const rulesPending =
    rulesQuery.isLoading || (rulesData === undefined && !rulesFailed);
  const exceptionsPending =
    exceptionsQuery.isLoading ||
    (exceptionsQuery.data === undefined && !exceptionsQuery.error);
  const sellersPending =
    sellersQuery.isLoading ||
    (sellersQuery.data === undefined && !sellersQuery.error);

  useEffect(() => {
    if (!open) {
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
  }, [open, propSellersKey, t]);

  useEffect(() => {
    if (!open || rulesPending || exceptionsPending || sellersPending) {
      return undefined;
    }
    const loadedRules = rulesData ? normalizeRules(rulesData) : DEFAULT_RULES;
    setRules(loadedRules);
    setRows(
      buildSellerRows({
        sellers: normalizeSellers(sellersQuery.data),
        exceptions: normalizeExceptions(exceptionsQuery.data),
        propSellers: propSellersKey ? propSellersKey.split("|") : [],
        defaultRate: loadedRules.defaultRate,
      })
    );
    if (!rulesData && rulesFailed) {
      setError(t("commissions.rulesLoadError"));
    }
    setLoading(false);
    return undefined;
  }, [
    open,
    rulesData,
    rulesFailed,
    rulesPending,
    exceptionsPending,
    sellersPending,
    exceptionsQuery.data,
    sellersQuery.data,
    propSellersKey,
    t,
  ]);

  const updateRule = (field: keyof CommissionRules, value: string) => {
    setRules((current) => ({ ...current, [field]: value }));
    if (field === "defaultRate") {
      setRows((currentRows) =>
        currentRows.map((row) =>
          row.exceptionId ? row : { ...row, rate: value }
        )
      );
    }
  };

  const updateRowRate = (key: string, value: string) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, rate: value } : row))
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const payload = buildRulesPayload(rules);
    const invalidRate = rows.some((row) => {
      const rate = Number(row.rate);
      return row.rate !== "" && (Number.isNaN(rate) || rate < 0 || rate > 100);
    });
    if (
      Number.isNaN(payload.default_rate) ||
      payload.default_rate < 0 ||
      payload.default_rate > 100 ||
      Number.isNaN(payload.acceptance_window_hours) ||
      payload.acceptance_window_hours <= 0 ||
      Number.isNaN(payload.unassigned_rate) ||
      payload.unassigned_rate < 0 ||
      payload.unassigned_rate > 100 ||
      invalidRate
    ) {
      setError(t("commissions.rulesInvalid"));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await sellerApi.updateCommissionRules(payload);
      const { upserts, deletes } = buildExceptionChanges(
        rows,
        rules.defaultRate
      );
      await Promise.all([
        ...upserts.map((exception) =>
          sellerApi.upsertCommissionException(exception)
        ),
        ...deletes.map((id) => sellerApi.deleteCommissionException(id)),
      ]);
      onSaved?.();
    } catch (err) {
      setError(
        messageOf(err) || t("commissions.rulesSaveError")
      );
    } finally {
      setSaving(false);
    }
  };

  const disabled = loading || saving;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("commissions.rulesTitle")}
      description={t("commissions.rulesSubtitleGlobal")}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            form="commission-rules-form"
            loading={saving}
            disabled={disabled}
          >
            {saving ? t("common.saving") : t("commissions.saveRules")}
          </Button>
        </>
      }
    >
      <form
        id="commission-rules-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        {loading ? (
          <p className="text-body text-ink-3">{t("common.loading")}</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={t("commissions.defaultRate")}
                hint={t("commissions.defaultRateHintGlobal")}
              >
                <RateInput
                  label={t("commissions.defaultRate")}
                  value={rules.defaultRate}
                  onChange={(event) =>
                    updateRule("defaultRate", event.target.value)
                  }
                  disabled={saving}
                />
              </Field>

              <Field
                label={t("commissions.acceptanceWindow")}
                hint={t("commissions.acceptanceWindowHint")}
              >
                <RateInput
                  label={t("commissions.acceptanceWindow")}
                  value={rules.acceptanceWindow}
                  onChange={(event) =>
                    updateRule("acceptanceWindow", event.target.value)
                  }
                  disabled={saving}
                  suffix={t("commissions.hours")}
                  min="1"
                  max="72"
                  step="1"
                  width="w-32"
                />
              </Field>
            </div>

            <Field
              label={t("commissions.paymentRule")}
              hint={t("commissions.paymentRuleHint")}
            >
              <Select
                value={rules.paymentRule}
                onChange={() => {}}
                disabled
              >
                <option value="contract_approval">
                  {t("commissions.approveTrigger")}
                </option>
              </Select>
            </Field>

            <div className="flex flex-col gap-2">
              <p className="text-micro font-bold uppercase tracking-wide text-ink-3">
                {t("commissions.sellerExceptions")}
              </p>

              <div className="flex flex-col gap-2">
                {rows.length > 0 ? (
                  rows.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-3 rounded-control border border-line px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-body text-ink">
                        {row.sellerName}
                      </span>
                      <RateInput
                        label={`${row.sellerName} ${t("commissions.rate")}`}
                        value={row.rate}
                        onChange={(event) =>
                          updateRowRate(row.key, event.target.value)
                        }
                        disabled={saving || row.sellerId === null}
                      />
                    </div>
                  ))
                ) : (
                  <p className="text-micro text-ink-3">
                    {t("commissions.noSellers")}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-2/60 px-3 py-2">
                  <span className="min-w-0 truncate text-body font-semibold text-ink">
                    {t("commissions.unassignedRate")}
                  </span>
                  <RateInput
                    label={t("commissions.unassignedRate")}
                    value={rules.unassignedRate}
                    onChange={(event) =>
                      updateRule("unassignedRate", event.target.value)
                    }
                    disabled={saving}
                  />
                </div>
              </div>

              <p className="text-micro text-ink-3">
                {t("commissions.sellerExceptionsHintActive")}
              </p>
            </div>

            <p className="rounded-control bg-info-soft px-3 py-2 text-micro text-info">
              {t("commissions.rulesNote")}
            </p>
          </>
        )}

        {error && (
          <p role="alert" className="text-micro text-danger">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

export default CommissionRulesSheet;

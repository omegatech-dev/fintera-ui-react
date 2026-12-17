import { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";
import Toggle from "@/shared/ui/Toggle";
import type { FormEvent } from "react";
import type { FinancingBank, FinancingBankPayload } from "../api";

const EMPTY_FORM = {
  name: "",
  reference_down_payment_percent: "",
  active: true,
};

type BankForm = typeof EMPTY_FORM;
type BankFormField = keyof BankForm;
type BankFormErrors = Partial<Record<BankFormField, string>>;

const MAX_NAME_LENGTH = 120;

const toForm = (bank: FinancingBank | null): BankForm => {
  if (!bank) return EMPTY_FORM;
  return {
    name: bank.name || "",
    reference_down_payment_percent:
      String(bank.reference_down_payment_percent ?? ""),
    active: bank.active !== false,
  };
};

interface BankSheetProps {
  open?: boolean;
  bank?: FinancingBank | null;
  banks?: readonly FinancingBank[];
  onClose: () => void;
  onSubmit?: (payload: FinancingBankPayload) => Promise<unknown> | void;
}

function BankSheet({
  open = false,
  bank = null,
  banks = [],
  onClose,
  onSubmit,
}: BankSheetProps) {
  const { t } = useLocale();
  const [form, setForm] = useState<BankForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<BankFormErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const otherNames = useMemo(() => {
    const currentId = bank?.id;
    return new Set(
      banks
        .filter((item) => String(item.id) !== String(currentId))
        .map((item) => String(item.name || "").trim().toLowerCase())
        .filter(Boolean)
    );
  }, [bank, banks]);

  useEffect(() => {
    if (!open) return;
    setForm(toForm(bank));
    setErrors({});
    setSubmitError("");
  }, [open, bank]);

  const updateField = <K extends BankFormField>(field: K, value: BankForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError("");
  };

  const validate = () => {
    const next: BankFormErrors = {};
    const name = form.name.trim();
    if (!name) {
      next.name = t("settings.banks.errorNameRequired");
    } else if (name.length > MAX_NAME_LENGTH) {
      next.name = t("settings.banks.errorNameTooLong", {
        max: MAX_NAME_LENGTH,
      });
    } else if (otherNames.has(name.toLowerCase())) {
      next.name = t("settings.banks.errorNameDuplicate");
    }

    const percent = Number(form.reference_down_payment_percent);
    if (
      String(form.reference_down_payment_percent ?? "").trim() === "" ||
      !Number.isFinite(percent) ||
      percent < 0 ||
      percent > 100
    ) {
      next.reference_down_payment_percent = t(
        "settings.banks.errorReferencePercent"
      );
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitBank = async () => {
    if (!validate()) return;

    setSaving(true);
    setSubmitError("");
    try {
      await onSubmit?.({
        name: form.name.trim(),
        reference_down_payment_percent: Number(
          form.reference_down_payment_percent
        ),
        active: Boolean(form.active),
      });
    } catch (error) {
      setSubmitError(
        (error instanceof Error ? error.message : "") ||
          t("settings.banks.errorSave")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitBank();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        bank ? t("settings.banks.editTitle") : t("settings.banks.createTitle")
      }
      description={t("settings.banks.sheetDescription")}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t("settings.banks.cancel")}
          </Button>
          <Button
            onClick={() => void submitBank()}
            loading={saving}
          >
            {saving ? t("settings.banks.saving") : t("settings.banks.save")}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <Field
          label={t("settings.banks.name")}
          required
          error={errors.name}
        >
          <Input
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder={t("settings.banks.namePlaceholder")}
            invalid={Boolean(errors.name)}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
          />
        </Field>

        <Field
          label={t("settings.banks.referencePercent")}
          hint={t("settings.banks.referencePercentHint")}
          required
          error={errors.reference_down_payment_percent}
        >
          <Input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={form.reference_down_payment_percent}
            onChange={(event) =>
              updateField(
                "reference_down_payment_percent",
                event.target.value
              )
            }
            invalid={Boolean(errors.reference_down_payment_percent)}
          />
        </Field>

        <div className="flex items-center justify-between gap-3 rounded-control border border-line px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-label font-semibold text-ink">
              {t("settings.banks.activeLabel")}
            </p>
            <p className="text-micro text-ink-3">
              {t("settings.banks.activeHint")}
            </p>
          </div>
          <Toggle
            checked={Boolean(form.active)}
            onChange={(value) => updateField("active", value)}
            label={t("settings.banks.activeLabel")}
          />
        </div>

        {submitError && (
          <p role="alert" className="text-micro font-medium text-danger">
            {submitError}
          </p>
        )}
      </form>
    </Dialog>
  );
}

export default BankSheet;

import { type FormEvent, useEffect, useState } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { getDefaultCurrency } from "@/shared/utils/formatSettings";
import Button from "@/shared/ui/Button";
import Dialog from "@/shared/ui/Dialog";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";
import Select from "@/shared/ui/Select";
import Toggle from "@/shared/ui/Toggle";

const LIMITS = {
  bank_name: 120,
  beneficiary_name: 160,
  account_number: 60,
};

const EMPTY_FORM = {
  bank_name: "",
  account_type: "savings",
  currency: "",
  account_number: "",
  beneficiary_name: "",
  is_default: false,
};

type BankAccount = {
  id?: number;
  bank_name: string;
  account_type: string;
  currency: string;
  account_number: string;
  beneficiary_name: string;
  is_default?: boolean;
};
export type BankAccountForm = Omit<BankAccount, "id"> & { is_default: boolean };
export type BankAccountPayload = BankAccountForm;
type BankAccountSheetProps = {
  open?: boolean;
  account?: BankAccount | null;
  isDefault?: boolean;
  defaultCurrency?: string;
  defaultWhenNew?: boolean;
  onClose?: () => void;
  onSubmit?: (payload: BankAccountPayload) => void | Promise<void>;
};
type RequiredField = "bank_name" | "beneficiary_name" | "account_number";

function toForm(account: BankAccount | null, defaultCurrency: string, isDefault: boolean): BankAccountForm {
  if (!account) {
    return {
      ...EMPTY_FORM,
      currency: defaultCurrency || getDefaultCurrency(),
      is_default: isDefault,
    };
  }
  return {
    bank_name: account.bank_name || "",
    account_type: account.account_type || "savings",
    currency: account.currency || defaultCurrency || getDefaultCurrency(),
    account_number: account.account_number || "",
    beneficiary_name: account.beneficiary_name || "",
    is_default: isDefault,
  };
}

export default function BankAccountSheet({
  open = false,
  account = null,
  isDefault = false,
  defaultCurrency = "",
  defaultWhenNew = false,
  onClose,
  onSubmit,
}: BankAccountSheetProps) {
  const { t } = useLocale();
  const [form, setForm] = useState<BankAccountForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<RequiredField, string>>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(toForm(account, defaultCurrency, isDefault || (!account && defaultWhenNew)));
    setErrors({});
  }, [open, account, defaultCurrency, isDefault, defaultWhenNew]);

  const updateField = <K extends keyof BankAccountForm>(field: K, value: BankAccountForm[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const next: Partial<Record<RequiredField, string>> = {};
    (["bank_name", "beneficiary_name", "account_number"] as const).forEach((field) => {
      const value = String(form[field] || "").trim();
      if (!value) next[field] = t("paymentInstructions.required");
      else if (value.length > LIMITS[field]) {
        next[field] = t("paymentInstructions.tooLong", { max: LIMITS[field] });
      }
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;

    const payload = {
      bank_name: form.bank_name.trim(),
      account_type: form.account_type,
      currency: form.currency,
      account_number: form.account_number.trim(),
      beneficiary_name: form.beneficiary_name.trim(),
      is_default: Boolean(form.is_default),
    };

    setSaving(true);
    try {
      await onSubmit?.(payload);
    } catch {
      // The page shows the error toast; keep the sheet open.
    } finally {
      setSaving(false);
    }
  };

  const isEditingDefault = Boolean(account && isDefault);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      description=""
      ariaLabel={account ? t("paymentInstructions.editAccount") : t("paymentInstructions.newAccount")}
      title={
        account
          ? t("paymentInstructions.editAccount")
          : t("paymentInstructions.newAccount")
      }
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t("paymentInstructions.cancel")}
          </Button>
          <Button type="submit" form="bank-account-form" loading={saving}>
            {saving
              ? t("paymentInstructions.saving")
              : t("paymentInstructions.save")}
          </Button>
        </>
      }
    >
      <form
        id="bank-account-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-3.5"
      >
        <Field
          label={t("paymentInstructions.bankName")}
          required
          error={errors.bank_name}
        >
          <Input
            value={form.bank_name}
            onChange={(event) => updateField("bank_name", event.target.value)}
            placeholder={t("paymentInstructions.enterBankName")}
            invalid={Boolean(errors.bank_name)}
            autoFocus
          />
        </Field>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label={t("paymentInstructions.accountType")}>
            <Select
              value={form.account_type}
              onChange={(event) =>
                updateField("account_type", event.target.value)
              }
            >
              <option value="savings">
                {t("paymentInstructions.typeSavings")}
              </option>
              <option value="checking">
                {t("paymentInstructions.typeChecking")}
              </option>
            </Select>
          </Field>

          <Field label={t("projects.currency")}>
            <Select
              value={form.currency}
              onChange={(event) => updateField("currency", event.target.value)}
            >
              <option value="HNL">HNL</option>
              <option value="USD">USD</option>
            </Select>
          </Field>
        </div>

        <Field
          label={t("paymentInstructions.number")}
          required
          error={errors.account_number}
        >
          <Input
            value={form.account_number}
            onChange={(event) => updateField("account_number", event.target.value)}
            placeholder={t("paymentInstructions.enterAccountNumber")}
            invalid={Boolean(errors.account_number)}
          />
        </Field>

        <Field
          label={t("paymentInstructions.holder")}
          required
          error={errors.beneficiary_name}
        >
          <Input
            value={form.beneficiary_name}
            onChange={(event) => updateField("beneficiary_name", event.target.value)}
            placeholder={t("paymentInstructions.enterBeneficiary")}
            invalid={Boolean(errors.beneficiary_name)}
          />
        </Field>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-label font-semibold text-ink-2">
              {t("paymentInstructions.defaultAccount")}
            </span>
            <Toggle
              checked={Boolean(form.is_default)}
              onChange={(value) => updateField("is_default", value)}
              label={t("paymentInstructions.defaultAccount")}
              disabled={isEditingDefault}
            />
          </div>
          <p className="text-micro text-ink-3">
            {t("paymentInstructions.defaultAccountHint")}
          </p>
        </div>

        <p className="rounded-control bg-info-soft px-3 py-2 text-micro text-info">
          {t("paymentInstructions.accountSheetNote")}
        </p>
      </form>
    </Dialog>
  );
}

// Add TypeScript types for better integration


import { useLocale } from "@/contexts/LocaleContext";
import Field from "@/shared/ui/Field";
import Input from "@/shared/ui/Input";
import Select from "@/shared/ui/Select";
import {
  OTHER_BANK_VALUE,
  RECEIPT_BANK_MAX_NAME,
} from "./receiptBank";

export interface ReceiptBankOption {
  id: string | number;
  name: string;
}

export interface ReceiptBankChange {
  bankId: string;
  bankName: string;
}

interface ReceiptBankFieldProps {
  banks?: ReceiptBankOption[];
  bankId?: string | number;
  bankName?: string;
  onChange?: (next: ReceiptBankChange) => void;
  error?: string;
  disabled?: boolean;
  idPrefix?: string;
  label?: string;
  required?: boolean;
}

/**
 * Originating-bank selector shared by every receipt upload.
 *
 * The registry banks come from `GET /api/v1/public/banks`; the free-text
 * option covers a payer whose bank is not in the catalog. A registry bank and
 * a free-text name are mutually exclusive because the API rejects both.
 */
function ReceiptBankField({
  banks = [],
  bankId = "",
  bankName = "",
  onChange,
  error,
  disabled = false,
  idPrefix = "receipt-bank",
  label,
  required = false,
}: ReceiptBankFieldProps) {
  const { t } = useLocale();
  const isOther = bankId === OTHER_BANK_VALUE;
  const selectId = `${idPrefix}-select`;
  const nameId = `${idPrefix}-name`;

  return (
    <div className="flex flex-col gap-3">
      <Field
        id={selectId}
        label={label || t("receiptBank.label")}
        hint={t("receiptBank.hint")}
        required={required}
        error={error}
      >
        <Select
          value={bankId || ""}
          onChange={(event) => {
            const next = event.target.value;
            onChange?.({
              bankId: next,
              bankName: next === OTHER_BANK_VALUE ? bankName : "",
            });
          }}
          disabled={disabled}
          invalid={Boolean(error)}
        >
          <option value="">{t("receiptBank.placeholder")}</option>
          {banks.map((bank) => (
            <option key={bank.id} value={bank.id}>
              {bank.name}
            </option>
          ))}
          <option value={OTHER_BANK_VALUE}>{t("receiptBank.other")}</option>
        </Select>
      </Field>

      {isOther && (
        <Field
          id={nameId}
          label={t("receiptBank.otherName")}
          hint={t("receiptBank.otherHint")}
          required={required}
        >
          <Input
            value={bankName}
            onChange={(event) =>
              onChange?.({
                bankId: OTHER_BANK_VALUE,
                bankName: event.target.value,
              })
            }
            maxLength={RECEIPT_BANK_MAX_NAME}
            disabled={disabled}
            invalid={Boolean(error)}
            placeholder={t("receiptBank.otherPlaceholder")}
            autoFocus
          />
        </Field>
      )}
    </div>
  );
}

export default ReceiptBankField;

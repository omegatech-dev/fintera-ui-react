import PropTypes from "prop-types";
import { useLocale } from "@/contexts/LocaleContext";
import { Field, Input, Select } from "@/shared/ui";
import {
  OTHER_BANK_VALUE,
  RECEIPT_BANK_MAX_NAME,
} from "./receiptBank";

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
}) {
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

ReceiptBankField.propTypes = {
  banks: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      name: PropTypes.string,
    })
  ),
  bankId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  bankName: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  error: PropTypes.node,
  disabled: PropTypes.bool,
  idPrefix: PropTypes.string,
  label: PropTypes.node,
  required: PropTypes.bool,
};

export default ReceiptBankField;

export const OTHER_BANK_VALUE = "other";
export const RECEIPT_BANK_MAX_NAME = 120;

/**
 * Resolves the receipt bank payload from the selector state.
 *
 * A registry bank is sent as `bank_id`; the free-text option is sent as
 * `bank_name`. The API rejects both together, so a selected registry bank
 * always clears the free-text name.
 */
export interface ReceiptBankPayload {
  bank_id?: string | number;
  bank_name?: string;
}

export const resolveReceiptBank = (
  bankId: string | number | null | undefined,
  bankName: string | null | undefined
): ReceiptBankPayload | null => {
  const name = String(bankName ?? "").trim();
  if (bankId === OTHER_BANK_VALUE) {
    if (!name || name.length > RECEIPT_BANK_MAX_NAME) return null;
    return { bank_name: name };
  }
  if (bankId !== undefined && bankId !== null && String(bankId).trim() !== "") {
    return { bank_id: bankId };
  }
  return null;
};

export const isReceiptBankValid = (
  bankId: string | number | null | undefined,
  bankName: string | null | undefined
): boolean =>
  resolveReceiptBank(bankId, bankName) !== null;

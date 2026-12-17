// Honduran identity (DNI) and tax (RTN) number helpers shared by every form
// that captures them: 13 digits grouped 4-4-5, and 14 digits grouped 4-4-5-1.
const IDENTITY_DIGITS = 13;
const RTN_DIGITS = 14;

export const onlyDigits = (value: unknown): string => String(value ?? "").replace(/\D/g, "");

const group = (digits: string, ...sizes: number[]): string => {
  let out = "";
  let offset = 0;
  sizes.forEach((size) => {
    const part = digits.slice(offset, offset + size);
    if (part) out += `${out ? "-" : ""}${part}`;
    offset += size;
  });
  return out;
};

export const formatIdentity = (raw: unknown): string =>
  group(onlyDigits(raw), 4, 4, 5);

export const formatRTN = (raw: unknown): string => group(onlyDigits(raw), 4, 4, 5, 1);

export const isValidIdentity = (raw: unknown): boolean =>
  onlyDigits(raw).length === IDENTITY_DIGITS;

export const isValidRTN = (raw: unknown): boolean => onlyDigits(raw).length === RTN_DIGITS;

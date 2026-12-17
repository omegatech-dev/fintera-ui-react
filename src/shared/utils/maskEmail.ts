/**
 * Mask the local part of an email for display: "juan.perez@mail.com" becomes
 * "jua***@mail.com". Non-addresses (no "@") are returned unchanged.
 */
export const maskEmail = (value: string | null | undefined): string =>
  String(value || "").replace(/^(\w{3})[^@]+@/, "$1***@");

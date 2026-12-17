// Supported locales and their display names. Kept in a React-free module so
// both LocaleContext and the session store can validate a locale code without
// importing the context (which would create a cycle through AuthContext).
export const SUPPORTED_LOCALES = {
  en: "English",
  es: "Español",
};

export type SupportedLocale = keyof typeof SUPPORTED_LOCALES;

// Return a literal locale code for known input so values written to storage
// never carry the caller's string. The switch intentionally spells the codes
// out; tests assert it stays in sync with SUPPORTED_LOCALES.
export const canonicalLocale = (value: unknown): SupportedLocale | null => {
  switch (value) {
    case "en":
      return "en";
    case "es":
      return "es";
    default:
      return null;
  }
};

// Own-property check: SUPPORTED_LOCALES["constructor"] is truthy, so a plain
// bracket lookup would accept inherited Object.prototype keys.
export const isSupportedLocale = (value: unknown): value is SupportedLocale =>
  canonicalLocale(value) !== null;

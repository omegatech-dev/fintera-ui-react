// Supported locales and their display names. Kept in a React-free module so
// both LocaleContext and the session store can validate a locale code without
// importing the context (which would create a cycle through AuthContext).
export const SUPPORTED_LOCALES = {
  en: "English",
  es: "Español",
};

// Own-property check: SUPPORTED_LOCALES["constructor"] is truthy, so a plain
// bracket lookup would accept inherited Object.prototype keys.
export const isSupportedLocale = (value) =>
  typeof value === "string" && Object.hasOwn(SUPPORTED_LOCALES, value);

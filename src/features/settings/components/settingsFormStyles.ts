export const settingsInputClass =
  "h-10 w-full rounded-control border bg-surface px-3 text-body-lg font-medium text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-3";

export const settingsInputErrorClass =
  "border-danger focus:border-danger focus:ring-danger/20";

export const settingsInputDefaultClass = "border-line";

export const settingsLabelClass =
  "mb-1.5 block text-label font-semibold text-ink-2";

export const settingsHelperClass = "mt-1.5 text-micro text-ink-3";

export const settingsErrorClass = "mt-1.5 text-micro font-medium text-danger";

export const settingsGridClass =
  "grid grid-cols-1 gap-3.5 sm:grid-cols-2";

export const settingsGridWideClass =
  "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3";

export const settingsTextareaClass =
  "min-h-[92px] w-full resize-y rounded-control border bg-surface px-3 py-2.5 text-body-lg font-medium text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20";

export const settingsSubsectionTitleClass =
  "text-body-lg font-bold text-ink";

/** Input class for a field that currently has a validation error. */
export const settingsInputClassFor = (hasError: unknown): string =>
  `${settingsInputClass} ${
    hasError ? settingsInputErrorClass : settingsInputDefaultClass
  }`;

/** Error-message map keyed by settings field name. */
export type SettingsFieldErrors = Record<string, string | undefined>;

export const isValidWhatsApp = (value: string): boolean =>
  value === "" || /^\+?[0-9]{8,20}$/.test(value);

// Domain labels cannot contain dots, so each segment is matched explicitly.
// This keeps the pattern linear instead of letting one greedy class backtrack
// across every dot in the address.
export const isValidEmail = (value: string): boolean =>
  value === "" || /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value);

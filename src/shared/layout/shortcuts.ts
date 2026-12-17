export const CHORD_TIMEOUT_MS = 1200;

const TYPING_TAGS = new Set(["input", "textarea", "select"]);

export function isTypingTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as { isContentEditable?: unknown; tagName?: unknown };
  if (element.isContentEditable === true) return true;
  return TYPING_TAGS.has(String(element.tagName ?? "").toLowerCase());
}

export function formatChord(keys: readonly string[] = []): string {
  return keys.join(" ");
}

export function hasOpenModal(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[aria-modal="true"]'));
}

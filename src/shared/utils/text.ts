const isWhitespace = (char: string): boolean => char !== "" && char.trim() === "";

/**
 * Accepts the numeric strings the API sometimes returns in numeric fields:
 * an optional minus sign, ASCII digits with an optional decimal point, and
 * optional surrounding whitespace.
 */
export function isNumericLikeString(value: string): boolean {
  let start = 0;
  let end = value.length;
  while (start < end && isWhitespace(value.charAt(start))) start += 1;
  while (end > start && isWhitespace(value.charAt(end - 1))) end -= 1;
  if (start === end) return false;
  if (value.charAt(start) === "-") start += 1;
  if (start === end) return false;

  let hasDigit = false;
  let hasDot = false;
  for (let index = start; index < end; index += 1) {
    const char = value.charAt(index);
    if (char >= "0" && char <= "9") {
      hasDigit = true;
    } else if (char === "." && !hasDot) {
      hasDot = true;
    } else {
      return false;
    }
  }
  return hasDigit;
}

export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charAt(end - 1) === "/") end -= 1;
  return value.slice(0, end);
}

export function trimLeadingSlashes(value: string): string {
  let start = 0;
  while (start < value.length && value.charAt(start) === "/") start += 1;
  return value.slice(start);
}

/** Replaces every `<...>` tag with a single space, without regex backtracking. */
export function stripHtmlTags(value: string): string {
  const parts: string[] = [];
  let index = 0;
  while (index < value.length) {
    const tagStart = value.indexOf("<", index);
    if (tagStart === -1) {
      parts.push(value.slice(index));
      break;
    }
    parts.push(value.slice(index, tagStart));
    const tagEnd = value.indexOf(">", tagStart + 1);
    if (tagEnd === -1) {
      parts.push(value.slice(tagStart));
      break;
    }
    parts.push(" ");
    index = tagEnd + 1;
  }
  return parts.join("");
}

/** Collapses whitespace runs to one space and trims the result. */
export function collapseWhitespace(value: string): string {
  const parts: string[] = [];
  let pendingSpace = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (isWhitespace(char)) {
      pendingSpace = parts.length > 0;
    } else {
      if (pendingSpace) parts.push(" ");
      pendingSpace = false;
      parts.push(char);
    }
  }
  return parts.join("");
}

import DOMPurify from "dompurify";
import { collapseWhitespace, stripHtmlTags } from "./text";

/**
 * Sanitize HTML from Quill or other rich text editors to prevent XSS.
 * Use before rendering with dangerouslySetInnerHTML.
 * See CVE-2025-15056 / GHSA-v3m3-f69x-jf25 (Quill XSS in HTML export).
 */
const ALLOWED_TAGS = [
  "p", "br", "span", "div", "strong", "b", "em", "i", "u", "s", "a",
  "ul", "ol", "li", "img", "blockquote", "pre", "code", "h1", "h2", "h3",
];

const ALLOWED_ATTR = ["href", "src", "alt", "title", "class", "target", "rel"];

const normalizeDomPlainText = (value: string): string => {
  const characters: string[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (char === "\u00a0") {
      characters.push(" ");
    } else if (char === "\n") {
      while (characters.length > 0) {
        const previous = characters[characters.length - 1];
        if (previous !== " " && previous !== "\t") break;
        characters.pop();
      }
      characters.push("\n");
    } else {
      characters.push(char);
    }
  }

  const collapsed: string[] = [];
  let newlineRun = 0;
  for (const char of characters) {
    if (char === "\n") {
      newlineRun += 1;
      if (newlineRun <= 2) collapsed.push(char);
    } else {
      newlineRun = 0;
      collapsed.push(char);
    }
  }
  return collapsed.join("").trim();
};

export function sanitizeHtml(html: unknown): string {
  if (typeof html !== "string") return "";
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR });
}

const HAS_TAG = /<[a-z][\s\S]*>/i;

/**
 * Detect rich text without false positives on plain text such as "3 < 5 > 2".
 */
export function containsHtml(value: unknown): boolean {
  if (typeof value !== "string" || !value.trim() || !HAS_TAG.test(value)) {
    return false;
  }
  if (typeof DOMParser === "undefined") return HAS_TAG.test(value);
  const document = new DOMParser().parseFromString(value, "text/html");
  return Array.from(document.body.childNodes).some(
    (node) => node.nodeType === 1
  );
}

/**
 * Visible text of an HTML fragment. Used by the editor character counter so the
 * UI limit matches the server-side count over rendered text.
 */
export function htmlToPlainText(html: unknown): string {
  if (typeof html !== "string" || !html) return "";
  if (typeof DOMParser === "undefined") {
    return collapseWhitespace(stripHtmlTags(html));
  }
  const document = new DOMParser().parseFromString(html, "text/html");
  document.querySelectorAll("br").forEach((node) => {
    node.replaceWith(document.createTextNode("\n"));
  });
  document
    .querySelectorAll("p, li, h1, h2, h3, blockquote, div")
    .forEach((node) => node.append(document.createTextNode("\n")));
  return normalizeDomPlainText(document.body.textContent || "");
}

/**
 * True when the fragment has no readable text (for example Quill's <p><br></p>).
 */
export function isRichTextEmpty(html: unknown): boolean {
  return htmlToPlainText(html).length === 0;
}

/**
 * Counts Unicode code points so the limit matches Go's rune count on the API.
 */
export function countVisibleCharacters(html: unknown): number {
  return [...htmlToPlainText(html)].length;
}

// Raw markdown is loaded per-locale on demand instead of being eagerly bundled
// into the docs route chunk. Previously `eager: true` pulled every article in
// BOTH locales (~190 KB) into a single chunk that stayed resident after visiting
// /docs. With lazy per-locale loading only the locale the user is reading is
// downloaded and held in memory, and the docs route's initial chunk shrinks.
import type { DocLocale, DocMarkdownMap, DocRole } from "../types";

type MarkdownLoaders = Record<string, () => Promise<string>>;

const loadersByLocale: Record<DocLocale, MarkdownLoaders> = {
  en: import.meta.glob("./en/**/*.md", { query: "?raw", import: "default" }) as MarkdownLoaders,
  es: import.meta.glob("./es/**/*.md", { query: "?raw", import: "default" }) as MarkdownLoaders,
};

const cacheByLocale: Partial<Record<DocLocale, Promise<DocMarkdownMap>>> = {};

export function loadDocsLocale(locale: DocLocale | string): Promise<DocMarkdownMap> {
  const key: DocLocale =
    locale === "en" || locale === "es" ? locale : "en";
  if (!cacheByLocale[key]) {
    const loaders = loadersByLocale[key];
    cacheByLocale[key] = Promise.all(
      Object.entries(loaders).map(async ([path, load]) => [path, await load()])
    ).then((entries) => Object.fromEntries(entries) as DocMarkdownMap);
  }
  return cacheByLocale[key]!;
}

/**
 * Resolve a markdown body from an already-loaded locale map. Prefers the
 * role-specific variant (e.g. overview.seller.md), then the base file.
 */
export function pickMarkdown(
  map: DocMarkdownMap | null,
  locale: string,
  section: string,
  slug: string,
  role: DocRole | string | null | undefined
): string {
  if (!map) return "";
  const candidates = [
    role && `./${locale}/${section}/${slug}.${role}.md`,
    `./${locale}/${section}/${slug}.md`,
  ].filter((value): value is string => typeof value === "string");

  for (const candidate of candidates) {
    const markdown = map[candidate];
    if (markdown) return markdown;
  }
  return "";
}

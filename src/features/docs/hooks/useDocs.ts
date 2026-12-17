import { useEffect, useMemo, useState } from "react";
import { ARTICLES, SECTIONS } from "../data/manifest";
import { loadDocsLocale, pickMarkdown } from "../content";
import { normalizeRole } from "@/shared/auth/roles";
import type { DocArticle, DocArticleMeta, DocLocale, DocMarkdownMap, DocRole, DocSection } from "../types";

export { normalizeRole };

export const canReadArticle = (article: Pick<DocArticleMeta, "audience">, role: unknown): boolean =>
  article.audience.includes(normalizeRole(role));

export function useDocs(locale: DocLocale | string, role: unknown) {
  const normalizedRole = normalizeRole(role);
  const [map, setMap] = useState<DocMarkdownMap | null>(null);

  // Bodies load asynchronously from the active locale's markdown chunk; titles
  // come from the manifest and are available immediately.
  useEffect(() => {
    let active = true;
    loadDocsLocale(locale)
      .then((loaded) => {
        if (active) setMap(loaded);
      })
      .catch(() => {
        // Fail closed: keep manifest titles and render empty bodies.
        if (active) setMap({});
      });
    return () => {
      active = false;
    };
  }, [locale]);

  return useMemo(() => {
    const articles: DocArticle[] = ARTICLES.filter((article) => canReadArticle(article, role))
      .map((article) => ({
        ...article,
        title: article.title[locale as DocLocale] ?? article.title.en,
        body: pickMarkdown(map, locale, article.section, article.slug, normalizedRole as DocRole),
      }))
      .sort((a, b) => a.order - b.order);

    const sections: DocSection[] = SECTIONS.map((section) => ({
      ...section,
      title: section.title[locale as DocLocale] ?? section.title.en,
      articles: articles.filter((article) => article.section === section.id),
    }))
      .filter((section) => section.articles.length > 0)
      .sort((a, b) => Number(a.order > b.order));

    return { articles, sections, ready: Boolean(map) };
  }, [map, locale, role, normalizedRole]);
}

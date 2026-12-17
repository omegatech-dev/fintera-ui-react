export type DocLocale = "en" | "es";
export type DocRole = "admin" | "seller" | "collaborator" | "user";

interface LocalizedTitle {
  en: string;
  es: string;
}

export interface DocArticleMeta {
  slug: string;
  section: string;
  order: number;
  audience: string[];
  title: LocalizedTitle;
}

interface DocSectionMeta {
  id: string;
  order: number;
  title: LocalizedTitle;
}

export interface DocArticle extends Omit<DocArticleMeta, "title"> {
  title: string;
  body: string;
}

export interface DocSection extends Omit<DocSectionMeta, "title"> {
  title: string;
  articles: DocArticle[];
}

export type DocMarkdownMap = Record<string, string>;

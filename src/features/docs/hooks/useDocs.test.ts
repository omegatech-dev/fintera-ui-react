import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { canReadArticle, normalizeRole, useDocs } from "./useDocs";

// Markdown bodies now load asynchronously from the active locale's chunk, so
// hook tests wait until the dictionary is ready before asserting on bodies.
async function renderDocs(locale: string, role: string) {
  const view = renderHook(() => useDocs(locale, role));
  await waitFor(() => expect(view.result.current.ready).toBe(true));
  return view;
}

describe("useDocs", () => {
  it("hides admin-only articles from sellers", async () => {
    const { result } = await renderDocs("en", "seller");
    const slugs = result.current.articles.map((article) => article.slug);

    expect(slugs).toContain("payment-schedule");
    expect(slugs).toContain("financing-types");
    expect(slugs).not.toContain("settings-and-branding");
    expect(slugs).not.toContain("approving-payments");
    expect(slugs).not.toContain("managing-projects");
  });

  it("serves the seller-specific overview to sellers and the shared one to admins", async () => {
    const seller = await renderDocs("en", "seller");
    const admin = await renderDocs("en", "admin");

    const sellerOverview = seller.result.current.articles.find(
      (article) => article.slug === "overview-and-roles",
    )!;
    const adminOverview = admin.result.current.articles.find(
      (article) => article.slug === "overview-and-roles",
    )!;

    expect(sellerOverview.body).toContain("Create a reservation");
    expect(sellerOverview.body).not.toContain("## Admin menu");
    expect(adminOverview.body).toContain("## Admin menu");
    expect(adminOverview.body).toContain("## Seller workspace");
  });

  it("localizes the seller-specific overview", async () => {
    const { result } = await renderDocs("es", "seller");
    const overview = result.current.articles.find(
      (article) => article.slug === "overview-and-roles",
    )!;

    expect(overview.body).toContain("Crear una reserva");
    expect(overview.body).not.toContain("## Menú del administrador");
  });

  it("shows every article to admins", async () => {
    const { result } = await renderDocs("en", "admin");
    const slugs = result.current.articles.map((article) => article.slug);

    expect(slugs).toContain("settings-and-branding");
    expect(slugs).toContain("approving-contracts");
    expect(slugs).toContain("approving-payments");
  });

  it("drops sections that have no visible articles", async () => {
    const { result } = await renderDocs("en", "seller");
    const administration = result.current.sections.find(
      (section) => section.id === "administration",
    )!;

    expect(result.current.sections.every((section) => section.articles.length > 0)).toBe(true);
    expect(administration.articles.map((article) => article.slug)).toEqual([
      "profile-and-security",
      "terms-and-conditions",
    ]);
  });

  it("shows the seller workspace articles to sellers", async () => {
    const { result } = await renderDocs("en", "seller");
    const slugs = result.current.articles.map((article) => article.slug);

    expect(slugs).toEqual(
      expect.arrayContaining([
        "seller-my-day",
        "seller-clients",
        "seller-collections",
        "seller-documents",
      ]),
    );
    expect(slugs).not.toContain("reports-and-analytics");
    expect(slugs).not.toContain("audits");
  });

  it("loads localized titles and bodies", async () => {
    const { result } = await renderDocs("es", "admin");
    const article = result.current.articles.find((entry) => entry.slug === "overdue-interest")!;

    expect(article.title).toBe("Interés por mora");
    expect(article.body).toContain("La fórmula");
  });

  it("includes the keyboard shortcuts article for staff roles", async () => {
    const admin = await renderDocs("en", "admin");
    const seller = await renderDocs("es", "seller");

    expect(admin.result.current.articles.map((article) => article.slug)).toContain(
      "keyboard-shortcuts",
    );
    expect(seller.result.current.articles.map((article) => article.slug)).toContain(
      "keyboard-shortcuts",
    );
  });

  it("normalizes unknown roles to user", () => {
    expect(normalizeRole("admin")).toBe("admin");
    expect(normalizeRole("collaborator")).toBe("collaborator");
    expect(normalizeRole("seller")).toBe("seller");
    expect(normalizeRole("user")).toBe("user");
    expect(normalizeRole(undefined)).toBe("user");
  });

  it("shows the operational articles and hides the excluded modules from collaborators", async () => {
    const { result } = await renderDocs("en", "collaborator");
    const slugs = result.current.articles.map((article) => article.slug);

    expect(slugs).toEqual(
      expect.arrayContaining([
        "overview-and-roles",
        "keyboard-shortcuts",
        "managing-projects",
        "approving-contracts",
        "approving-payments",
        "users-management",
        "settings-and-branding",
        "profile-and-security",
        "terms-and-conditions",
      ])
    );
    expect(slugs).not.toContain("audits");
    expect(slugs).not.toContain("reports-and-analytics");
    expect(slugs).not.toContain("commissions-and-payouts");
    expect(slugs).not.toContain("seller-my-day");
  });

  it("serves the collaborator overview with its exclusions", async () => {
    const en = await renderDocs("en", "collaborator");
    const es = await renderDocs("es", "collaborator");
    const enOverview = en.result.current.articles.find(
      (article) => article.slug === "overview-and-roles"
    )!;
    const esOverview = es.result.current.articles.find(
      (article) => article.slug === "overview-and-roles"
    )!;

    expect(enOverview.body).toContain("## Collaborator menu");
    expect(enOverview.body).toContain("Auditoría");
    expect(enOverview.body).not.toContain("## Admin menu");
    expect(esOverview.body).toContain("## Menú del colaborador");
    expect(esOverview.body).toContain("Comisiones");
  });

  it("checks article audience", () => {
    expect(canReadArticle({ audience: ["admin"] }, "seller")).toBe(false);
    expect(canReadArticle({ audience: ["admin", "seller"] }, "seller")).toBe(true);
    expect(canReadArticle({ audience: ["admin"] }, "admin")).toBe(true);
  });
});

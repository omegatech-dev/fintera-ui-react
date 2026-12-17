import { describe, expect, it } from "vitest";
import type { AuthUser } from "../../shared/auth/session";
import {
  getActionShortcuts,
  getNavShortcuts,
  getNavItems,
  isRouteActive,
} from "./nav";

describe("isRouteActive", () => {
  it("keeps the Análisis entry active on the ranking sub-routes", () => {
    expect(isRouteActive("/analytics/sellers", "/analytics")).toBe(true);
    expect(isRouteActive("/analytics/growth", "/analytics")).toBe(true);
    expect(isRouteActive("/analytics", "/analytics")).toBe(true);
    expect(isRouteActive("/audits", "/analytics")).toBe(false);
  });
});

const toMap = (shortcuts: ReturnType<typeof getNavShortcuts>) =>
  Object.fromEntries(shortcuts.map((entry) => [String(entry.keys[1]), entry.to]));

describe("navigation shortcut metadata", () => {
  it("maps every admin entry to a unique chord", () => {
    const shortcuts = getNavShortcuts({ role: "admin" } as AuthUser);

    expect(toMap(shortcuts)).toEqual({
      d: "/",
      p: "/payments",
      m: "/commissions",
      c: "/contracts",
      r: "/projects",
      u: "/users",
      a: "/analytics",
      l: "/audits",
      g: "/docs",
      s: "/settings",
    });
    expect(new Set(shortcuts.map((entry) => entry.keys[1])).size).toBe(
      shortcuts.length
    );
    expect(shortcuts.every((entry) => entry.keys[0] === "g")).toBe(true);
  });

  it("maps collaborator chords without the excluded modules", () => {
    const shortcuts = getNavShortcuts({ role: "collaborator" } as AuthUser);

    expect(toMap(shortcuts)).toEqual({
      d: "/",
      p: "/payments",
      c: "/contracts",
      r: "/projects",
      u: "/users",
      g: "/docs",
      s: "/settings",
    });
    const items = getNavItems({ role: "collaborator" } as AuthUser).map(
      (item) => item.resolvedTo
    );
    expect(items).not.toContain("/commissions");
    expect(items).not.toContain("/analytics");
    expect(items).not.toContain("/audits");
  });

  it("maps the seller workspace chords", () => {
    const shortcuts = getNavShortcuts({ role: "seller" } as AuthUser);

    expect(toMap(shortcuts)).toEqual({
      d: "/",
      c: "/vendedor/clientes",
      b: "/vendedor/cobros",
      m: "/vendedor/comisiones",
      o: "/vendedor/documentos",
      g: "/docs",
    });
  });

  it("does not expose shortcuts to regular users", () => {
    expect(getNavShortcuts({ role: "user", id: 9 } as AuthUser)).toEqual([]);
    expect(getNavShortcuts(null)).toEqual([]);
  });

  it("resolves routes from the same navigation source per role", () => {
    const adminItems = getNavItems({ role: "admin" } as AuthUser);
    const sellerItems = getNavItems({ role: "seller" } as AuthUser);

    adminItems.forEach((item) => {
      if (!item.shortcut) return;
      const shortcut = getNavShortcuts({ role: "admin" } as AuthUser).find(
        (entry) => entry.keys[1] === item.shortcut
      );
      expect(shortcut?.to).toBe(item.resolvedTo);
      expect(shortcut?.labelKey).toBe(item.labelKey);
    });

    sellerItems.forEach((item) => {
      if (!item.shortcut) return;
      const shortcut = getNavShortcuts({ role: "seller" } as AuthUser).find(
        (entry) => entry.keys[1] === item.shortcut
      );
      expect(shortcut?.to).toBe(item.resolvedTo);
      expect(shortcut?.labelKey).toBe(item.labelKey);
    });
  });
});

describe("action shortcut metadata", () => {
  it("exposes create project and add user to admins", () => {
    const shortcuts = getActionShortcuts({ role: "admin" } as AuthUser);

    expect(shortcuts).toEqual([
      expect.objectContaining({ keys: ["n", "p"], to: "/projects/create" }),
      expect.objectContaining({ keys: ["n", "u"], to: "/users/create" }),
    ]);
  });

  it("exposes the admin create actions to collaborators", () => {
    const shortcuts = getActionShortcuts({ role: "collaborator" } as AuthUser);

    expect(shortcuts).toEqual([
      expect.objectContaining({ keys: ["n", "p"], to: "/projects/create" }),
      expect.objectContaining({ keys: ["n", "u"], to: "/users/create" }),
    ]);
  });

  it("exposes the seller quick actions", () => {
    const shortcuts = getActionShortcuts({ role: "seller" } as AuthUser);

    expect(shortcuts).toEqual([
      expect.objectContaining({
        keys: ["n", "r"],
        to: "/projects",
        labelKey: "shortcuts.newReservation",
      }),
      expect.objectContaining({
        keys: ["n", "c"],
        to: "/vendedor/clientes/historicos",
        labelKey: "shortcuts.newClient",
      }),
    ]);
  });

  it("does not expose create actions to regular users", () => {
    expect(getActionShortcuts({ role: "user" } as AuthUser)).toEqual([]);
  });
});

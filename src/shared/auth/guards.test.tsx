import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, it, expect, afterEach, vi } from "vitest";
import type { ComponentType, ReactNode } from "react";
import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";
import type { AuthUser } from "./session";
import AdminRoute from "./AdminRoute";
import AdminOrCollaboratorRoute from "./AdminOrCollaboratorRoute";
import AdminOrOwnerRoute from "./AdminOrOwnerRoute";
import SellerRoute from "./SellerRoute";
import { appRoutes } from "../../routes";

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ locale: "es", t: (key: string) => key }),
}));

const FORBIDDEN_TEXT = "errors.forbiddenTitle";

afterEach(() => {
  cleanup();
});

interface RenderGuardOptions {
  guard: ComponentType<{ children: ReactNode }>;
  user: AuthUser | null;
  token?: string | null;
  route?: string;
}

function renderGuard({ guard, user, token = "token", route = "/" }: RenderGuardOptions) {
  const Guard = guard;
  const value: AuthContextValue = {
    user,
    token,
    loading: false,
    error: null,
    impersonating: false,
    setUser: () => {},
    login: async () => ({ success: false }),
    logout: () => {},
    refresh: async () => false,
    impersonate: async () => ({ success: false }),
    stopImpersonating: async () => ({ success: false }),
  };
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route
            path="/"
            element={
              <Guard>
                <div>protected content</div>
              </Guard>
            }
          />
          <Route
            path="/users/:userId"
            element={
              <Guard>
                <div>protected content</div>
              </Guard>
            }
          />
          <Route
            path="/settings/user/:userId/security"
            element={<div>security settings</div>}
          />
          <Route path="/signin" element={<div>sign in page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("AdminRoute", () => {
  it("renders children for admins", () => {
    renderGuard({ guard: AdminRoute, user: { id: 1, role: "admin" } });
    expect(screen.getByText("protected content")).toBeTruthy();
  });

  it("renders the 403 screen for sellers instead of redirecting", () => {
    renderGuard({ guard: AdminRoute, user: { id: 2, role: "seller" } });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
    expect(screen.queryByText("protected content")).toBeNull();
  });

  it("renders the 403 screen for customers", () => {
    renderGuard({ guard: AdminRoute, user: { id: 3, role: "user" } });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
  });

  it("still redirects unauthenticated visitors to sign in", () => {
    renderGuard({ guard: AdminRoute, user: null, token: null });
    expect(screen.getByText("sign in page")).toBeTruthy();
  });
});

describe("AdminOrCollaboratorRoute", () => {
  it("renders children for admins and collaborators", () => {
    const { unmount } = renderGuard({
      guard: AdminOrCollaboratorRoute,
      user: { id: 1, role: "admin" },
    });
    expect(screen.getByText("protected content")).toBeTruthy();
    unmount();

    renderGuard({
      guard: AdminOrCollaboratorRoute,
      user: { id: 2, role: "collaborator" },
    });
    expect(screen.getByText("protected content")).toBeTruthy();
  });

  it("renders the 403 screen for sellers and customers", () => {
    const { unmount } = renderGuard({
      guard: AdminOrCollaboratorRoute,
      user: { id: 2, role: "seller" },
    });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
    unmount();

    renderGuard({
      guard: AdminOrCollaboratorRoute,
      user: { id: 3, role: "user" },
    });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
  });

  it("still redirects unauthenticated visitors to sign in", () => {
    renderGuard({
      guard: AdminOrCollaboratorRoute,
      user: null,
      token: null,
    });
    expect(screen.getByText("sign in page")).toBeTruthy();
  });

  it("keeps the first-login password redirect", () => {
    renderGuard({
      guard: AdminOrCollaboratorRoute,
      user: { id: 4, role: "collaborator", must_change_password: true },
    });
    expect(screen.getByText("security settings")).toBeTruthy();
  });
});

describe("AdminRoute", () => {
  it("rejects collaborators on strict admin routes", () => {
    renderGuard({ guard: AdminRoute, user: { id: 4, role: "collaborator" } });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
  });
});

describe("SellerRoute", () => {
  it("rejects collaborators from the seller workspace", () => {
    renderGuard({ guard: SellerRoute, user: { id: 4, role: "collaborator" } });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
  });
});

describe("AdminOrOwnerRoute", () => {
  it("renders children for admins and sellers", () => {
    const { unmount } = renderGuard({
      guard: AdminOrOwnerRoute,
      user: { id: 1, role: "admin" },
    });
    expect(screen.getByText("protected content")).toBeTruthy();
    unmount();

    renderGuard({
      guard: AdminOrOwnerRoute,
      user: { id: 2, role: "seller" },
    });
    expect(screen.getByText("protected content")).toBeTruthy();
  });

  it("renders children for collaborators on shared back-office routes", () => {
    renderGuard({
      guard: AdminOrOwnerRoute,
      user: { id: 4, role: "collaborator" },
    });
    expect(screen.getByText("protected content")).toBeTruthy();
  });

  it("lets customers view their own resources", () => {
    renderGuard({
      guard: AdminOrOwnerRoute,
      user: { id: 7, role: "user" },
      route: "/users/7",
    });
    expect(screen.getByText("protected content")).toBeTruthy();
  });

  it("renders the 403 screen for another customer's resources", () => {
    renderGuard({
      guard: AdminOrOwnerRoute,
      user: { id: 7, role: "user" },
      route: "/users/9",
    });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
  });

  it("renders the 403 screen for customers on shared back-office routes", () => {
    renderGuard({
      guard: AdminOrOwnerRoute,
      user: { id: 7, role: "user" },
      route: "/",
    });
    expect(screen.getByText(FORBIDDEN_TEXT)).toBeTruthy();
  });

  it("still redirects unauthenticated visitors to sign in", () => {
    renderGuard({ guard: AdminOrOwnerRoute, user: null, token: null });
    expect(screen.getByText("sign in page")).toBeTruthy();
  });
});

describe("route guard map", () => {
  interface RouteLike {
    path?: string;
    index?: boolean;
    element?: ReactNode;
    children?: RouteLike[];
  }

  const routes = appRoutes as unknown as RouteLike[];
  const root = routes.find((route) => route.path === "/");
  const children = root?.children ?? [];
  const byPath = (path: string) => children.find((route) => route.path === path);

  const guardOf = (element: ReactNode): ComponentType<{ children: ReactNode }> | undefined =>
    (element as { props?: { children?: ReactNode }; type?: ComponentType<{ children: ReactNode }> })
      ?.type;

  const expectGuard = (path: string, guard: ComponentType<{ children: ReactNode }>) => {
    const route = byPath(path);
    expect(route, `missing route ${path}`).toBeTruthy();
    expect(guardOf(route?.element)).toBe(guard);
  };

  it("keeps strict admin-only routes for the excluded modules and signup", () => {
    ["/audits", "/analytics", "/analytics/sellers", "/analytics/growth", "/commissions"].forEach(
      (path) => expectGuard(path, AdminRoute)
    );

    const signup = routes.find((route) => route.path === "/signup");
    expect(guardOf(signup?.element)).toBe(AdminRoute);
  });

  it("admits collaborators to the shared back-office routes", () => {
    [
      "/users",
      "/users/create",
      "/users/:id/edit",
      "/users/clients",
      "/users/:id/clients",
      "/projects/create",
      "/projects/:id/edit",
      "/projects/:id/payment-instructions",
      "/projects/:id/lots/create",
      "/financing/user/:userId",
    ].forEach((path) => expectGuard(path, AdminOrCollaboratorRoute));

    const settingsGroup = children.find((route) => Array.isArray(route.children));
    expect(guardOf(settingsGroup?.element)).toBe(AdminOrCollaboratorRoute);
    expect(settingsGroup?.children?.map((route) => route.path)).toEqual(
      expect.arrayContaining([
        "/settings",
        "/settings/general",
        "/settings/finance",
        "/settings/notifications",
        "/settings/branding",
      ])
    );
  });

  it("keeps the owner-scoped and seller guards", () => {
    expect(guardOf(children[0]?.element)).toBe(AdminOrOwnerRoute);
    expectGuard("/contracts", AdminOrOwnerRoute);
    expectGuard("/payments", AdminOrOwnerRoute);
    expectGuard("/projects", AdminOrOwnerRoute);
    expectGuard("/docs", AdminOrOwnerRoute);
    expectGuard("/settings/user/:userId", AdminOrOwnerRoute);
    expectGuard("/vendedor/*", SellerRoute);
  });
});

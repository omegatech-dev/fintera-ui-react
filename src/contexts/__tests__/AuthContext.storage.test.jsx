/**
 * @vitest-environment jsdom
 */
import { useContext } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthContext, { AuthProvider } from "../AuthContext";
import { authApi } from "../../features/auth/api";

vi.mock("../../lib/apiClient", () => ({
  setAuthToken: vi.fn(),
}));

vi.mock("../../lib/apiCache", () => ({
  purgeApiCache: vi.fn(),
}));

vi.mock("../../shared/api/queryCache", () => ({
  clearQueryCache: vi.fn(),
}));

vi.mock("../../features/auth/api", () => ({
  authApi: {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    impersonate: vi.fn(),
  },
}));

// Tokens containing "expired" decode as past-expiry; everything else is fresh.
vi.mock("jwt-decode", () => ({
  jwtDecode: vi.fn((token) => {
    const now = Math.floor(Date.now() / 1000);
    return String(token).includes("expired")
      ? { exp: now - 120 }
      : { exp: now + 3600 };
  }),
}));

const ADMIN = { id: 99, role: "admin", full_name: "Admin" };

let ctx;
const Probe = () => {
  ctx = useContext(AuthContext);
  return null;
};

const seed = ({
  token = "admin-token",
  user = ADMIN,
  refresh = "admin-refresh",
} = {}) => {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("refresh_token", refresh);
};

const mount = async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
  await waitFor(() => expect(ctx?.loading).toBe(false));
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  ctx = undefined;
});

describe("AuthContext stored session validation", () => {
  it("hydrates a valid stored session unchanged", async () => {
    seed();
    await mount();

    expect(ctx.user).toEqual(ADMIN);
    expect(ctx.token).toBe("admin-token");
    expect(localStorage.getItem("refresh_token")).toBe("admin-refresh");
  });

  it("discards a stored user without an id", async () => {
    localStorage.setItem("token", "admin-token");
    localStorage.setItem(
      "user",
      JSON.stringify({ role: "admin", full_name: "<img src=x onerror=alert(1)>" })
    );
    localStorage.setItem("refresh_token", "admin-refresh");

    await mount();

    expect(ctx.user).toBeNull();
    expect(ctx.loading).toBe(false);
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });

  it("discards a hostile stored token", async () => {
    seed({ token: "<script>alert(1)</script>" });
    await mount();

    expect(ctx.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(ctx.loading).toBe(false);
  });

  it("does not persist a hostile refresh payload", async () => {
    seed({ token: "admin-token-expired" });
    authApi.refresh.mockResolvedValueOnce({
      token: "<img src=x onerror=alert(1)>",
      user: ADMIN,
    });

    await mount();

    expect(ctx.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("refreshes an expired but well-formed token instead of signing out", async () => {
    seed({ token: "admin-token-expired" });
    authApi.refresh.mockResolvedValueOnce({
      token: "admin-token-2",
      user: ADMIN,
      refresh_token: "admin-refresh-2",
    });

    await mount();

    expect(ctx.user).toEqual(ADMIN);
    expect(localStorage.getItem("token")).toBe("admin-token-2");
    expect(localStorage.getItem("refresh_token")).toBe("admin-refresh-2");
  });

  it("normalizes the role and password flag before trusting the session", async () => {
    seed({
      user: { id: "7", role: "ADMIN", must_change_password: "false" },
    });

    await mount();

    expect(ctx.user).toEqual({
      id: 7,
      role: "admin",
      must_change_password: false,
    });
  });
});

/**
 * @vitest-environment jsdom
 */
import { useContext } from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthContext, {
  AuthProvider,
  IMPERSONATION_STORAGE_KEY,
} from "../AuthContext";
import type { AuthContextValue } from "../AuthContext";
import { authApi } from "../../features/auth/api";
import { purgeApiCache } from "../../lib/apiCache";
import { setAuthToken } from "../../lib/apiClient";
import type { AuthUser } from "../../shared/auth/session";

vi.mock("../../lib/apiClient", () => ({
  setAuthToken: vi.fn(),
}));

vi.mock("../../lib/apiCache", () => ({
  purgeApiCache: vi.fn(),
}));

vi.mock("../../features/auth/api", () => ({
  authApi: {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    impersonate: vi.fn(),
  },
}));

// Tokens named "*-expired-*" decode as past-expiry; everything else is fresh.
vi.mock("jwt-decode", () => ({
  jwtDecode: vi.fn((token: string) => {
    const now = Math.floor(Date.now() / 1000);
    return String(token).includes("expired")
      ? { exp: now - 120 }
      : { exp: now + 3600 };
  }),
}));

const mockImpersonate = vi.mocked(authApi.impersonate);
const mockRefresh = vi.mocked(authApi.refresh);

let ctx: AuthContextValue | undefined;

/** Context captured by the probe; mount() guarantees it is set. */
const requireCtx = (): AuthContextValue => {
  if (!ctx) throw new Error("AuthContext has not been mounted yet");
  return ctx;
};

const Probe = () => {
  ctx = useContext(AuthContext);
  return null;
};

const ADMIN: AuthUser = { id: 99, role: "admin", full_name: "Admin" };
const SELLER: AuthUser = { id: 7, role: "seller", full_name: "Ana Seller" };

const seedAdminSession = (token = "admin-token") => {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(ADMIN));
  localStorage.setItem("refresh_token", "admin-refresh");
};

const mount = async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
  await waitFor(() => expect(ctx?.loading).toBe(false));
};

/** Parsed JSON from storage, typed for assertions only. */
const parseStored = <T = unknown>(value: string | null): T | null =>
  value === null ? null : (JSON.parse(value) as T);

const startImpersonation = async () => {
  mockImpersonate.mockResolvedValueOnce({
    token: "seller-token",
    refresh_token: "seller-refresh",
    user: SELLER,
  });
  let result: Awaited<ReturnType<AuthContextValue["impersonate"]>> | undefined;
  await act(async () => {
    result = await requireCtx().impersonate(SELLER.id as number);
  });
  if (!result) throw new Error("impersonate did not resolve");
  return result;
};

// Seeds a mid-impersonation state directly (seller session active, admin stash
// possibly expired) so mount hydration never interferes.
const seedImpersonatedState = ({ adminToken = "admin-token" } = {}) => {
  localStorage.setItem("token", "seller-token");
  localStorage.setItem("user", JSON.stringify(SELLER));
  localStorage.setItem("refresh_token", "seller-refresh");
  sessionStorage.setItem(
    IMPERSONATION_STORAGE_KEY,
    JSON.stringify({
      token: adminToken,
      refresh_token: "admin-refresh",
      user: JSON.stringify(ADMIN),
    })
  );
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

describe("AuthContext impersonation swap", () => {
  it("stashes the admin session and publishes the seller session on success", async () => {
    seedAdminSession();
    await mount();

    const result = await startImpersonation();

    expect(result).toEqual({ success: true, user: SELLER });
    expect(parseStored(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY))).toEqual({
      token: "admin-token",
      refresh_token: "admin-refresh",
      user: JSON.stringify(ADMIN),
    });
    expect(localStorage.getItem("token")).toBe("seller-token");
    expect(parseStored(localStorage.getItem("user"))).toEqual(SELLER);
    expect(localStorage.getItem("refresh_token")).toBe("seller-refresh");
      expect(purgeApiCache).toHaveBeenCalled();
    expect(setAuthToken).toHaveBeenCalledWith("seller-token");
    expect(requireCtx().impersonating).toBe(true);
    expect(requireCtx().user).toEqual(SELLER);
  });

  it("leaves the session untouched when the server rejects the request", async () => {
    seedAdminSession();
    await mount();

    mockImpersonate.mockRejectedValueOnce({ message: "forbidden", status: 403 });
    let result: Awaited<ReturnType<AuthContextValue["impersonate"]>> | undefined;
    await act(async () => {
      result = await requireCtx().impersonate(SELLER.id as number);
    });
    if (!result) throw new Error("impersonate did not resolve");

    expect(result.success).toBe(false);
    expect(result.status).toBe(403);
    expect(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem("token")).toBe("admin-token");
    expect(requireCtx().user).toEqual(ADMIN);
    expect(requireCtx().impersonating).toBe(false);
  });

  it("hydrates impersonating from the stash on mount", async () => {
    seedAdminSession();
    sessionStorage.setItem(
      IMPERSONATION_STORAGE_KEY,
      JSON.stringify({ token: "admin-token", user: JSON.stringify(ADMIN) })
    );
    localStorage.setItem("token", "seller-token");
    localStorage.setItem("user", JSON.stringify(SELLER));

    await mount();

    expect(requireCtx().impersonating).toBe(true);
    expect(requireCtx().user).toEqual(SELLER);
  });
});

describe("AuthContext stopImpersonating", () => {
  it("restores a still-valid admin session without refreshing", async () => {
    seedAdminSession();
    await mount();
    await startImpersonation();

    let result: Awaited<ReturnType<AuthContextValue["stopImpersonating"]>> | undefined;
    await act(async () => {
      result = await requireCtx().stopImpersonating();
    });
    if (!result) throw new Error("stopImpersonating did not resolve");

    expect(result).toEqual({ success: true });
    expect(localStorage.getItem("token")).toBe("admin-token");
    expect(parseStored(localStorage.getItem("user"))).toEqual(ADMIN);
    expect(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY)).toBeNull();
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(requireCtx().user).toEqual(ADMIN);
    expect(requireCtx().impersonating).toBe(false);
  });

  it("refreshes the admin session when the stashed token is expired", async () => {
    seedImpersonatedState({ adminToken: "admin-token-expired" });
    await mount();
    expect(requireCtx().impersonating).toBe(true);

    mockRefresh.mockResolvedValueOnce({
      token: "admin-token-2",
      user: ADMIN,
      refresh_token: "admin-refresh-2",
    });

    let result: Awaited<ReturnType<AuthContextValue["stopImpersonating"]>> | undefined;
    await act(async () => {
      result = await requireCtx().stopImpersonating();
    });
    if (!result) throw new Error("stopImpersonating did not resolve");

    expect(result).toEqual({ success: true });
    expect(mockRefresh).toHaveBeenCalledWith("admin-refresh");
    expect(localStorage.getItem("token")).toBe("admin-token-2");
  });

  it("logs out fully when the expired admin session cannot be refreshed", async () => {
    seedImpersonatedState({ adminToken: "admin-token-expired" });
    await mount();
    expect(requireCtx().impersonating).toBe(true);

    mockRefresh.mockRejectedValueOnce({ message: "gone" });

    let result: Awaited<ReturnType<AuthContextValue["stopImpersonating"]>> | undefined;
    await act(async () => {
      result = await requireCtx().stopImpersonating();
    });
    if (!result) throw new Error("stopImpersonating did not resolve");

    expect(result).toEqual({ success: false });
    expect(localStorage.getItem("token")).toBeNull();
    expect(requireCtx().user).toBeNull();
    expect(requireCtx().impersonating).toBe(false);
  });

  it("logs out when no stashed session exists", async () => {
    seedAdminSession();
    await mount();

    let result: Awaited<ReturnType<AuthContextValue["stopImpersonating"]>> | undefined;
    await act(async () => {
      result = await requireCtx().stopImpersonating();
    });
    if (!result) throw new Error("stopImpersonating did not resolve");

    expect(result).toEqual({ success: false });
    expect(requireCtx().user).toBeNull();
  });

  it("signs out when the stash is poisoned instead of restoring it", async () => {
    seedImpersonatedState();
    sessionStorage.setItem(
      IMPERSONATION_STORAGE_KEY,
      JSON.stringify({ token: "<script>alert(1)</script>", user: "not-json" })
    );
    await mount();

    let result: Awaited<ReturnType<AuthContextValue["stopImpersonating"]>> | undefined;
    await act(async () => {
      result = await requireCtx().stopImpersonating();
    });
    if (!result) throw new Error("stopImpersonating did not resolve");

    expect(result).toEqual({ success: false });
    expect(requireCtx().user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(requireCtx().impersonating).toBe(false);
  });
});

describe("AuthContext unauthorized handling while impersonating", () => {
  it("restores the admin session once on 401 and ends normally after", async () => {
    seedAdminSession();
    await mount();
    await startImpersonation();

    act(() => {
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    });

    await waitFor(() => expect(requireCtx().user).toEqual(ADMIN));
    expect(requireCtx().impersonating).toBe(false);

    act(() => {
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    });

    await waitFor(() => expect(requireCtx().user).toBeNull());
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("logout while impersonating ends both sessions", async () => {
    seedAdminSession();
    await mount();
    await startImpersonation();

    act(() => requireCtx().logout());

    expect(localStorage.getItem("token")).toBeNull();
    expect(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY)).toBeNull();
    expect(requireCtx().impersonating).toBe(false);
    expect(requireCtx().user).toBeNull();
  });
});

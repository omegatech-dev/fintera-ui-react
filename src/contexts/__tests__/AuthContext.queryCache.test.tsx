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
import { clearApiQueryCache } from "../../shared/query/sessionCache";
import type { AuthUser } from "../../shared/auth/session";

vi.mock("../../lib/apiClient", () => ({
  setAuthToken: vi.fn(),
}));

vi.mock("../../lib/apiCache", () => ({
  purgeApiCache: vi.fn(),
}));

vi.mock("../../shared/query/sessionCache", () => ({
  clearApiQueryCache: vi.fn(),
}));

vi.mock("../../features/auth/api", () => ({
  authApi: {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    impersonate: vi.fn(),
  },
}));

vi.mock("jwt-decode", () => ({
  jwtDecode: vi.fn(() => ({
    exp: Math.floor(Date.now() / 1000) + 3600,
  })),
}));

const mockLogin = vi.mocked(authApi.login);
const mockImpersonate = vi.mocked(authApi.impersonate);

const ADMIN: AuthUser = { id: 99, role: "admin", full_name: "Admin" };
const SELLER: AuthUser = { id: 7, role: "seller", full_name: "Ana Seller" };

let ctx: AuthContextValue | undefined;

const requireCtx = (): AuthContextValue => {
  if (!ctx) throw new Error("AuthContext has not been mounted yet");
  return ctx;
};

const Probe = () => {
  ctx = useContext(AuthContext);
  return null;
};

const mount = async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
  await waitFor(() => expect(ctx?.loading).toBe(false));
};

const seedAdminSession = () => {
  localStorage.setItem("token", "admin-token");
  localStorage.setItem("user", JSON.stringify(ADMIN));
  localStorage.setItem("refresh_token", "admin-refresh");
};

const expectAllCachesCleared = () => {
  expect(clearApiQueryCache).toHaveBeenCalled();
  expect(purgeApiCache).toHaveBeenCalled();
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

describe("AuthContext SWR cache clearing", () => {
  it("clears the SWR read cache and the service worker cache on successful login", async () => {
    mockLogin.mockResolvedValueOnce({
      token: "seller-token",
      refresh_token: "seller-refresh",
      user: SELLER,
    });
    await mount();
    expect(clearApiQueryCache).not.toHaveBeenCalled();

    let result: Awaited<ReturnType<AuthContextValue["login"]>> | undefined;
    await act(async () => {
      result = await requireCtx().login("seller@example.com", "secret");
    });

    expect(result?.success).toBe(true);
    expectAllCachesCleared();
  });

  it("clears the SWR read cache and the service worker cache on logout", async () => {
    seedAdminSession();
    await mount();
    vi.clearAllMocks();

    act(() => requireCtx().logout());

    expect(requireCtx().user).toBeNull();
    expectAllCachesCleared();
  });

  it("clears both read caches when starting and stopping impersonation", async () => {
    seedAdminSession();
    await mount();
    vi.clearAllMocks();
    mockImpersonate.mockResolvedValueOnce({
      token: "seller-token",
      refresh_token: "seller-refresh",
      user: SELLER,
    });

    await act(async () => {
      await requireCtx().impersonate(SELLER.id as number);
    });
    expectAllCachesCleared();

    vi.clearAllMocks();
    await act(async () => {
      await requireCtx().stopImpersonating();
    });
    expectAllCachesCleared();
    expect(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY)).toBeNull();
    expect(requireCtx().user).toEqual(ADMIN);
  });
});

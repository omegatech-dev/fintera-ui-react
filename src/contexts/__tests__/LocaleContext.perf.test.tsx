import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { LocaleProvider, useLocale } from "../LocaleContext";
import AuthContext, { type AuthContextValue } from "../AuthContext";
import { useGeneralSettings } from "../generalSettings";

vi.mock("../generalSettings", () => ({
  useGeneralSettings: vi.fn(),
}));

const authValue = {
  user: null,
  token: null,
  loading: false,
  error: null,
  impersonating: false,
  setUser: () => {},
  login: async () => ({ success: false }),
  logout: () => {},
  refresh: async () => false,
  impersonate: async () => ({ success: false }),
  stopImpersonating: async () => ({ success: false }),
} as unknown as AuthContextValue;

const wrapper = ({ children }: { children?: ReactNode }) => (
  <AuthContext.Provider value={authValue}>
    <LocaleProvider>{children}</LocaleProvider>
  </AuthContext.Provider>
);

describe("LocaleContext performance", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.mocked(useGeneralSettings).mockReturnValue({
      settings: { default_locale: "es" },
    } as ReturnType<typeof useGeneralSettings>);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("caches dictionary lookups instead of walking the dictionary on every t() call", () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    const hasOwnSpy = vi.spyOn(Object, "hasOwn");

    const first = result.current.t("common.save");
    for (let i = 0; i < 1000; i += 1) {
      expect(result.current.t("common.save")).toBe(first);
    }

    expect(first).toBe("Guardar");
    // First lookup walks two path segments; the other 1000 calls hit the cache.
    expect(hasOwnSpy.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it("still resolves a lazily loaded dictionary after changing locale", async () => {
    const { result } = renderHook(() => useLocale(), { wrapper });
    expect(result.current.t("common.save")).toBe("Guardar");

    act(() => {
      result.current.setLocale("en");
    });

    await waitFor(() => expect(result.current.t("common.save")).toBe("Save"));
    expect(result.current.locale).toBe("en");
  });
});

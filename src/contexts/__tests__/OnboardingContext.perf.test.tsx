import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useEffect, type ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { OnboardingProvider, useOnboarding } from "../OnboardingContext";
import { LocaleProvider } from "../LocaleContext";
import AuthContext, { type AuthContextValue } from "../AuthContext";

const authValue = (id: number): AuthContextValue =>
  ({
    user: { id, role: "admin" },
    token: "token",
    loading: false,
    error: null,
    impersonating: false,
    setUser: () => {},
    login: async () => ({ success: false }),
    logout: () => {},
    refresh: async () => false,
    impersonate: async () => ({ success: false }),
    stopImpersonating: async () => ({ success: false }),
  }) as unknown as AuthContextValue;

function OnboardingProbe({ onCommit }: { onCommit: () => void }) {
  const { isTourCompleted } = useOnboarding();
  useEffect(() => {
    onCommit();
  });
  return <span data-testid="home-completed">{String(isTourCompleted("home"))}</span>;
}

const renderWithUser = (id: number, onCommit: () => void) => (
  <AuthContext.Provider value={authValue(id)}>
    <LocaleProvider>
      <OnboardingProvider>
        <OnboardingProbe onCommit={onCommit} />
      </OnboardingProvider>
    </LocaleProvider>
  </AuthContext.Provider>
);

describe("OnboardingContext Performance", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("should access local storage efficiently when checking tour completion multiple times", () => {
    const getItemSpy = vi.spyOn(localStorage, "getItem");

    const wrapper = ({ children }: { children?: ReactNode }) => (
      <LocaleProvider>
        <OnboardingProvider>{children}</OnboardingProvider>
      </LocaleProvider>
    );

    const { result } = renderHook(() => useOnboarding(), { wrapper });

    getItemSpy.mockClear();

    // Call isTourCompleted multiple times
    for (let i = 0; i < 100; i++) {
      result.current.isTourCompleted("home");
    }

    // It should only read from localStorage once during initialization, or not at all on subsequent calls
    expect(getItemSpy).toHaveBeenCalledTimes(0); // Assuming it caches after init
    getItemSpy.mockRestore();
  });

  it("switches users without committing a frame of the previous user's tours", () => {
    localStorage.setItem("fintera_onboarding_status:1", JSON.stringify({ home: true }));
    localStorage.setItem("fintera_onboarding_status:2", JSON.stringify({ home: false }));

    const commits = vi.fn();
    const { rerender } = render(renderWithUser(1, commits));
    expect(screen.getByTestId("home-completed").textContent).toBe("true");

    commits.mockClear();
    rerender(renderWithUser(2, commits));

    expect(screen.getByTestId("home-completed").textContent).toBe("false");
    expect(commits).toHaveBeenCalledTimes(1);
  });
});

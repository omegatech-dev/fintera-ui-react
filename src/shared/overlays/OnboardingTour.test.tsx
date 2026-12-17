import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";
import OnboardingTour from "./OnboardingTour";

const startTour = vi.fn();

vi.mock("../../contexts/OnboardingContext", () => ({
  useOnboarding: () => ({
    startTour,
    isTourCompleted: () => false,
  }),
}));

const authValue = (user: AuthContextValue["user"]): AuthContextValue => ({
  user,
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
});

function renderTour(pathname: string, role = "admin") {
  return render(
    <AuthContext.Provider value={authValue({ id: 1, role })}>
      <MemoryRouter initialEntries={[pathname]}>
        <OnboardingTour />
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  startTour.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("OnboardingTour", () => {
  it("does not auto-start a tour on contracts, where the targets were removed", () => {
    renderTour("/contracts");

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(startTour).not.toHaveBeenCalled();
  });

  it("auto-starts the tour for a page with a valid tour", () => {
    renderTour("/projects");

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(startTour).toHaveBeenCalledWith("projects");
  });

  it("maps the operational tours for collaborators", () => {
    const cases: Array<[string, string]> = [
      ["/", "home"],
      ["/users", "users"],
      ["/projects", "projects"],
      ["/financing/user/7", "financing"],
    ];

    cases.forEach(([path, tour]) => {
      const { unmount } = renderTour(path, "collaborator");
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      expect(startTour).toHaveBeenCalledWith(tour);
      unmount();
      startTour.mockClear();
    });
  });

  it("ignores the restart event on a page without a tour", () => {
    renderTour("/contracts");

    act(() => {
      window.dispatchEvent(new CustomEvent("start-onboarding-tour"));
      vi.advanceTimersByTime(500);
    });

    expect(startTour).not.toHaveBeenCalled();
  });

  it("keeps one window listener across route changes", () => {
    const addListenerSpy = vi.spyOn(window, "addEventListener");
    const listenerCalls = () =>
      addListenerSpy.mock.calls.filter(([type]) => type === "start-onboarding-tour")
        .length;

    function NavProbe() {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate("/users")}>
          go-users
        </button>
      );
    }

    render(
      <AuthContext.Provider value={authValue({ id: 1, role: "admin" })}>
        <MemoryRouter initialEntries={["/contracts"]}>
          <OnboardingTour />
          <NavProbe />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(listenerCalls()).toBe(1);
    fireEvent.click(screen.getByText("go-users"));
    expect(listenerCalls()).toBe(1);

    act(() => {
      window.dispatchEvent(new CustomEvent("start-onboarding-tour"));
      vi.advanceTimersByTime(400);
    });
    expect(startTour).toHaveBeenCalledWith("users");
    addListenerSpy.mockRestore();
  });

  it("cancels a pending restart timer when unmounted", () => {
    const view = renderTour("/users");
    act(() => {
      window.dispatchEvent(new CustomEvent("start-onboarding-tour"));
    });
    view.unmount();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(startTour).not.toHaveBeenCalled();
  });
});

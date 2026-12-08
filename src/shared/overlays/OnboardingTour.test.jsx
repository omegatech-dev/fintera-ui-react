import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuthContext from "@/contexts/AuthContext";
import OnboardingTour from "./OnboardingTour";

const startTour = vi.fn();

vi.mock("../../contexts/OnboardingContext", () => ({
  useOnboarding: () => ({
    startTour,
    isTourCompleted: () => false,
  }),
}));

function renderTour(pathname, role = "admin") {
  return render(
    <AuthContext.Provider value={{ user: { id: 1, role }, token: "token" }}>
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
    const cases = [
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
});

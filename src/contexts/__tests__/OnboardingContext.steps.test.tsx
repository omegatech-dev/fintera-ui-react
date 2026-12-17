import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OnboardingProvider, useOnboarding } from "../OnboardingContext";

const driverMock = vi.fn();
const drive = vi.fn();
type Translate = (key: string, params?: Record<string, unknown>) => string;
const localeState = vi.hoisted(() => ({
  t: ((key: string) => key) as Translate,
}));

vi.mock("driver.js", () => ({
  driver: (...args: unknown[]) => {
    driverMock(...args);
    return { drive };
  },
}));

vi.mock("../LocaleContext", () => ({
  useLocale: () => ({
    locale: "es",
    t: (key: string, params?: Record<string, unknown>) =>
      localeState.t(key, params),
  }),
}));

vi.mock("../branding", () => ({
  useBranding: () => ({ branding: { app_name: "Acme" } }),
}));

function wrapper({ children }: { children?: ReactNode }) {
  return <OnboardingProvider>{children}</OnboardingProvider>;
}

function addTarget(id: string) {
  const element = document.createElement("div");
  element.id = id;
  document.body.appendChild(element);
}

beforeEach(() => {
  driverMock.mockClear();
  drive.mockClear();
  localeState.t = (key: string) => key;
  document.body.innerHTML = "";
});

afterEach(() => {
  document.body.innerHTML = "";
});

/** First config passed to driver() in the latest run. */
interface DriverStepConfig {
  steps: { element?: string; popover?: { title?: string } }[];
}

const firstDriverConfig = (): DriverStepConfig => {
  const call = driverMock.mock.calls[0];
  if (!call) throw new Error("driver() was not called");
  return call[0] as DriverStepConfig;
};

describe("Onboarding tour steps", () => {
  it("does not drive the contracts tour now that its selectors are gone", () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    result.current.startTour("contracts");

    expect(driverMock).not.toHaveBeenCalled();
  });

  it("skips a tour when fewer than two targets exist", () => {
    addTarget("projects-filter-section");
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    result.current.startTour("projects");

    expect(driverMock).not.toHaveBeenCalled();
  });

  it("drives a tour with only the steps that exist on the page", async () => {
    addTarget("projects-filter-section");
    addTarget("add-project-btn");
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    result.current.startTour("projects");

    await waitFor(() => expect(driverMock).toHaveBeenCalledTimes(1));
    const config = firstDriverConfig();
    expect(config.steps).toHaveLength(2);
    expect(config.steps[0]?.element).toBe("#projects-filter-section");
    expect(config.steps[1]?.element).toBe("#add-project-btn");
    expect(drive).toHaveBeenCalled();
  });

  it("passes the configured app name to the home welcome title", async () => {
    addTarget("sidebar-home");
    addTarget("quick-actions");
    localeState.t = (key, params) =>
      params?.appName ? `${key}:${params.appName}` : key;
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    result.current.startTour("home");

    await waitFor(() => expect(driverMock).toHaveBeenCalled());
    const config = firstDriverConfig();
    expect(config.steps[0]?.popover?.title).toBe("onboarding.welcome.title:Acme");
  });

  it("passes the configured app name to the seller welcome title", async () => {
    addTarget("seller-dashboard-hero");
    addTarget("seller-dashboard-stats");
    localeState.t = (key, params) =>
      params?.appName ? `${key}:${params.appName}` : key;
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    result.current.startTour("sellerHome");

    await waitFor(() => expect(driverMock).toHaveBeenCalled());
    const config = firstDriverConfig();
    expect(config.steps[0]?.popover?.title).toBe(
      "onboarding.sellerHome.welcome.title:Acme"
    );
  });

  it("uses the configured app name in the welcome title fallback", async () => {
    addTarget("sidebar-home");
    addTarget("quick-actions");
    localeState.t = () => "";
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    result.current.startTour("home");

    await waitFor(() => expect(driverMock).toHaveBeenCalled());
    const config = firstDriverConfig();
    expect(config.steps[0]?.popover?.title).toBe("Welcome to Acme!");
    expect(config.steps[0]?.popover?.title).not.toContain("Fintera");
  });
});

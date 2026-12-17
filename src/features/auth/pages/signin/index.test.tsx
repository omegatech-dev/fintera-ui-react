import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";

import SignIn from "./index";

expect.extend(matchers);
afterEach(cleanup);

const brandingState = vi.hoisted(() => ({ appName: "Acme" }));

vi.mock("../../components/signin", () => ({
  default: () => <div>login form</div>,
}));

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({
    locale: "es",
    t: (key: string) => (key === "common.appName" ? "Fallback name" : key),
  }),
}));

vi.mock("@/contexts/branding", () => ({
  useBranding: () => ({ branding: { app_name: brandingState.appName } }),
}));

beforeEach(() => {
  brandingState.appName = "Acme";
});

describe("SignIn page branding", () => {
  it("uses the configured application name as the logo alt text", () => {
    render(<SignIn />);

    expect(screen.getByRole("img")).toHaveAttribute("alt", "Acme");
    expect(screen.queryByAltText("Fintera")).not.toBeInTheDocument();
  });

  it("falls back to the translated application name when branding has no name", () => {
    brandingState.appName = "";

    render(<SignIn />);

    expect(screen.getByRole("img")).toHaveAttribute("alt", "Fallback name");
  });
});

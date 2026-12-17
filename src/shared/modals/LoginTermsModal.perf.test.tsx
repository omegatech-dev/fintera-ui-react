import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import LoginTermsModal from "./LoginTermsModal";

expect.extend(matchers);

const mocks = vi.hoisted(() => ({
  t: vi.fn((key: string, params: Record<string, unknown> = {}) =>
    params.appName ? `${key}:${params.appName}` : key
  ),
}));

vi.mock("../../contexts/LocaleContext", () => ({
  useLocale: () => ({ locale: "es", t: mocks.t }),
}));

vi.mock("../../contexts/generalSettings", () => ({
  useGeneralSettings: () => ({
    loading: false,
    refresh: async () => null,
    update: async () => ({}),
    settings: {
      support_email: "support@example.test",
      support_whatsapp: "+50400000000",
      legal_name: "Acme",
      legal_address: "",
      website: "https://example.test",
      terms_effective_date: "",
      terms_content_es: "",
      terms_content_en: "",
    },
  }),
}));

vi.mock("../../contexts/branding", () => ({
  useBranding: () => ({ branding: { app_name: "Fintera" } }),
}));

afterEach(() => {
  cleanup();
  mocks.t.mockClear();
});

describe("LoginTermsModal performance", () => {
  it("does no translation work while closed", () => {
    render(<LoginTermsModal isActive={false} onClose={() => {}} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.t).not.toHaveBeenCalled();
  });

  it("builds the terms content when opened", () => {
    render(<LoginTermsModal isActive onClose={() => {}} />);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mocks.t).toHaveBeenCalled();
  });
});

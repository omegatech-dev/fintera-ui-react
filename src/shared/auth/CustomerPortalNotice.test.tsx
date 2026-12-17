import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";

import CustomerPortalNotice from "./CustomerPortalNotice";

expect.extend(matchers);
afterEach(cleanup);

const state = vi.hoisted(() => ({
  locale: "es",
  appName: "Acme",
  descriptions: {
    es: "Las reservas, pagos y el seguimiento ahora se gestionan en el portal de clientes de {appName}.",
    en: "Reservations, payments and tracking are now managed in the {appName} customer portal.",
  },
}));

vi.mock("../../contexts/LocaleContext", () => ({
  useLocale: () => ({
    locale: state.locale,
    t: (key: string, params: Record<string, string | number | boolean | null | undefined> = {}) => {
      if (key === "customerPortal.description") {
        return state.descriptions[state.locale as "es" | "en"].replace(
          "{appName}",
          String(params.appName ?? ""),
        );
      }
      return key;
    },
  }),
}));

vi.mock("../../contexts/branding", () => ({
  useBranding: () => ({ branding: { app_name: state.appName } }),
}));

beforeEach(() => {
  state.locale = "es";
  state.appName = "Acme";
});

describe("CustomerPortalNotice", () => {
  it("shows the configured application name in the Spanish description", () => {
    render(<CustomerPortalNotice />);

    expect(
      screen.getByText("Las reservas, pagos y el seguimiento ahora se gestionan en el portal de clientes de Acme.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/Fintera/)).not.toBeInTheDocument();
  });

  it("shows the configured application name in the English description", () => {
    state.locale = "en";

    render(<CustomerPortalNotice />);

    expect(
      screen.getByText("Reservations, payments and tracking are now managed in the Acme customer portal.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/Fintera/)).not.toBeInTheDocument();
  });
});

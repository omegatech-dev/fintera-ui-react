import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as matchers from "@testing-library/jest-dom/matchers";
import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";
import SettingsNav from "./SettingsNav";

expect.extend(matchers);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

describe("SettingsNav", () => {
  it("shows the financing banks catalog to admins", () => {
    render(
      <AuthContext.Provider
        value={{ user: { id: 1, role: "admin" } } as AuthContextValue}
      >
        <MemoryRouter>
          <SettingsNav showOrganization />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(
      screen.getByRole("link", { name: "settings.admin.financingBanks" })
    ).toHaveAttribute("href", "/settings/finance/banks");
  });
});

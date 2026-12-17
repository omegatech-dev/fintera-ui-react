import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";

import SettingsSidebar from "./SettingsSidebar";
import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

vi.mock("./SettingsNav", () => ({
  default: ({ showOrganization }: { showOrganization?: boolean }) => (
    <div data-testid="settings-nav" data-organization={String(showOrganization)} />
  ),
}));

const renderSidebar = (role: string) =>
  render(
    <AuthContext.Provider value={{ user: { id: 1, role } } as AuthContextValue}>
      <SettingsSidebar />
    </AuthContext.Provider>
  );

describe("SettingsSidebar", () => {
  it("shows the organisation group to admins and collaborators", () => {
    renderSidebar("admin");
    expect(screen.getByTestId("settings-nav")).toHaveAttribute(
      "data-organization",
      "true"
    );
    cleanup();

    renderSidebar("collaborator");
    expect(screen.getByTestId("settings-nav")).toHaveAttribute(
      "data-organization",
      "true"
    );
  });

  it("hides the organisation group from sellers and customers", () => {
    renderSidebar("seller");
    expect(screen.getByTestId("settings-nav")).toHaveAttribute(
      "data-organization",
      "false"
    );
    cleanup();

    renderSidebar("user");
    expect(screen.getByTestId("settings-nav")).toHaveAttribute(
      "data-organization",
      "false"
    );
  });
});

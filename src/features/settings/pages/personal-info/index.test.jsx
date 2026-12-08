import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import PersonalInfo from "./index";
import AuthContext from "@/contexts/AuthContext";
import { usersApi } from "@/features/users/api";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/features/users/api", () => ({
  usersApi: { get: vi.fn(), toggleStatus: vi.fn() },
}));

vi.mock("@/contexts/LocaleContext", () => {
  const t = (key) => key;
  return { useLocale: () => ({ t, locale: "en" }) };
});

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/features/users/components/PersonalInfoCard", () => ({
  default: () => <div data-testid="personal-info" />,
}));

vi.mock("@/features/users/components/AccountActivityCard", () => ({
  default: () => <div data-testid="account-activity" />,
}));

vi.mock("@/shared/forms/PersonalInfoForm", () => ({
  default: () => <div data-testid="personal-info-form" />,
}));

vi.mock("@/features/users/components/UserDetailsHeader", () => ({
  default: ({ showActions, showToggleStatus }) => (
    <div
      data-testid="details-header"
      data-actions={String(showActions)}
      data-toggle={String(showToggleStatus)}
    />
  ),
}));

const renderPage = (viewer, target) => {
  usersApi.get.mockResolvedValue({ user: target });
  return render(
    <AuthContext.Provider value={{ user: viewer }}>
      <MemoryRouter initialEntries={[`/settings/user/${target.id}`]}>
        <Routes>
          <Route path="/settings/user/:userId" element={<PersonalInfo />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PersonalInfo settings", () => {
  it("keeps administrator profiles read-only for collaborators", async () => {
    renderPage(
      { id: 5, role: "collaborator" },
      { id: 9, role: "admin", status: "active" }
    );

    await screen.findByTestId("details-header");
    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-actions",
      "false"
    );
    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-toggle",
      "false"
    );
  });

  it("lets collaborators edit non-administrator profiles", async () => {
    renderPage(
      { id: 5, role: "collaborator" },
      { id: 7, role: "seller", status: "active" }
    );

    await screen.findByTestId("details-header");
    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-actions",
      "true"
    );
    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-toggle",
      "true"
    );
  });

  it("does not let collaborators activate or deactivate themselves", async () => {
    renderPage(
      { id: 5, role: "collaborator" },
      { id: 5, role: "collaborator", status: "active" }
    );

    await screen.findByTestId("details-header");
    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-actions",
      "true"
    );
    expect(screen.getByTestId("details-header")).toHaveAttribute(
      "data-toggle",
      "false"
    );
  });
});

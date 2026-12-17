import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter } from "react-router-dom";

import UserForm from "./UserForm";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("../../../contexts/LocaleContext", () => {
  const t = (key: string): string => key;
  return { useLocale: () => ({ t, locale: "es" }) };
});

vi.mock("./SellerScorePanel", () => ({
  default: () => <div data-testid="seller-score" />,
}));

const renderForm = (props?: Partial<React.ComponentProps<typeof UserForm>>) =>
  render(
    <MemoryRouter>
      <UserForm onSubmit={vi.fn()} {...props} />
    </MemoryRouter>
  );

const roleSelect = () =>
  screen.getByRole("combobox", { name: /users\.roleLabel/ });

describe("UserForm role options", () => {
  it("offers all four roles to an administrator", () => {
    renderForm({ mode: "create", creatorRole: "admin" });

    const options = within(roleSelect())
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(options).toEqual([
      "users.userRole",
      "users.adminRole",
      "users.sellerRole",
      "users.collaboratorRole",
    ]);
    expect(roleSelect()).not.toBeDisabled();
  });

  it("never offers the administrator role to a collaborator", () => {
    renderForm({ mode: "create", creatorRole: "collaborator" });

    const options = within(roleSelect())
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(options).toEqual([
      "users.userRole",
      "users.sellerRole",
      "users.collaboratorRole",
    ]);
    expect(screen.getByText("users.collaboratorRoleNote")).toBeInTheDocument();
  });

  it("locks the role when a collaborator edits an existing user", () => {
    renderForm({
      mode: "edit",
      creatorRole: "collaborator",
      initialValues: { full_name: "Ana", role: "seller" },
      user: { id: 7, role: "seller" },
    });

    expect(roleSelect()).toBeDisabled();
    expect(roleSelect()).toHaveValue("seller");
    expect(
      screen.getByText("users.collaboratorRoleLocked")
    ).toBeInTheDocument();
  });
});

describe("UserForm collaborator permissions and security", () => {
  it("shows the collaborator permission matrix", () => {
    renderForm({
      mode: "edit",
      creatorRole: "admin",
      initialValues: { full_name: "Cora", role: "collaborator" },
      user: { id: 8, role: "collaborator" },
    });

    [
      "users.permissionsCollaboratorUsers",
      "users.permissionsCollaboratorApprove",
      "users.permissionsCollaboratorProjects",
      "users.permissionsCollaboratorSettings",
      "users.permissionsCollaboratorNoModules",
      "users.permissionsCollaboratorNoRoles",
      "users.permissionsCollaboratorNoPasswords",
    ].forEach((key) => expect(screen.getByText(key)).toBeInTheDocument());
  });

  it("hides the password section when a collaborator edits another user", () => {
    const { container } = renderForm({
      mode: "edit",
      creatorRole: "collaborator",
      canSetPassword: false,
      initialValues: { full_name: "Ana", role: "seller" },
      user: { id: 7, role: "seller" },
    });

    expect(container.querySelector('input[name="password"]')).toBeNull();
    expect(screen.queryByText("users.security")).not.toBeInTheDocument();
  });
});

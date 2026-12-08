import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter, useLocation } from "react-router-dom";

import Users from "./index";
import AuthContext from "../../../contexts/AuthContext";
import { confirmDialog } from "@/shared/ui/ConfirmProvider";

expect.extend(matchers);
afterEach(cleanup);

const impersonateMock = vi.fn();

vi.mock("../api", () => ({
  usersApi: {
    list: vi.fn(),
    getStats: vi.fn(),
    toggleStatus: vi.fn(),
    resendConfirmation: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/shared/ui/ConfirmProvider", () => ({
  confirmDialog: vi.fn(),
}));

vi.mock("../../../contexts/LocaleContext", () => {
  const t = (key) => key;
  return { useLocale: () => ({ t, locale: "es" }) };
});

const showToastMock = vi.hoisted(() => vi.fn());
vi.mock("../../../contexts/ToastContext", () => ({
  useToast: () => ({ showToast: showToastMock }),
}));

vi.mock("../components/RightSidebar", () => ({
  default: () => <div data-testid="drawer" />,
}));

vi.mock("@/features/auth/postLoginDestination", () => ({
  resolvePostLoginDestination: () => ({ type: "internal", path: "/" }),
}));

const { usersApi } = await import("../api");

const ADMIN = { id: 99, role: "admin", full_name: "Sergio Admin" };
const SELLER = {
  id: 7,
  full_name: "Ana Seller",
  email: "ana@example.com",
  role: "seller",
  status: "active",
};
const INACTIVE_SELLER = { ...SELLER, id: 8, full_name: "Old Seller", status: "inactive" };
const OTHER_ADMIN = {
  id: 9,
  full_name: "Eve Admin",
  email: "eve@example.com",
  role: "admin",
  status: "active",
};
const CLIENT = {
  id: 10,
  full_name: "Milton Perez",
  email: "milton@example.com",
  role: "user",
  status: "active",
};

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderUsers = (viewer = ADMIN) =>
  render(
    <MemoryRouter initialEntries={["/users"]}>
      <AuthContext.Provider
        value={{ user: viewer, impersonating: false, impersonate: impersonateMock }}
      >
        <Users />
        <LocationDisplay />
      </AuthContext.Provider>
    </MemoryRouter>
  );

const openRowMenu = async (fullName) => {
  const name = (await screen.findAllByText(fullName))[0];
  const row = name.closest("tr");
  fireEvent.click(within(row).getByRole("button", { name: "common.actions" }));
  await screen.findByRole("menu", { name: "common.actions" });
};

const openMenuFor = async (fullName) => {
  await screen.findAllByText(fullName);
  const index = ["Ana Seller", "Old Seller", "Eve Admin", "Milton Perez"].indexOf(
    fullName
  );
  fireEvent.click(screen.getAllByRole("button", { name: "common.actions" })[index]);
};

beforeEach(() => {
  vi.clearAllMocks();
  usersApi.list.mockResolvedValue({
    users: [SELLER, INACTIVE_SELLER, OTHER_ADMIN, CLIENT],
    pagination: { total: 4, pages: 1 },
  });
  confirmDialog.mockResolvedValue(false);
});

describe("Users impersonation action", () => {
  it("shows Log in as only for the active seller row", async () => {
    renderUsers();
    await openMenuFor("Ana Seller");
    expect(
      await screen.findByRole("menuitem", { name: "users.loginAs" })
    ).toBeInTheDocument();
  });

  for (const [fullName, label] of [
    ["Old Seller", "inactive seller"],
    ["Eve Admin", "another admin"],
    ["Milton Perez", "client"],
  ]) {
    it(`hides Log in as for the ${label} row`, async () => {
      renderUsers();
      await openMenuFor(fullName);
      await screen.findByRole("menu", { name: "common.actions" });
      expect(
        screen.queryByRole("menuitem", { name: "users.loginAs" })
      ).not.toBeInTheDocument();
    });
  }

  it("swaps the session and navigates after confirmation", async () => {
    impersonateMock.mockResolvedValueOnce({ success: true, user: SELLER });
    confirmDialog.mockResolvedValueOnce(true);
    renderUsers();
    await openMenuFor("Ana Seller");

    fireEvent.click(
      await screen.findByRole("menuitem", { name: "users.loginAs" })
    );

    await waitFor(() => expect(impersonateMock).toHaveBeenCalledWith(7));
    expect(showToastMock).toHaveBeenCalledWith(
      "users.impersonationStarted",
      "success"
    );
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/")
    );
  });

  it("does nothing when the confirmation is cancelled", async () => {
    confirmDialog.mockResolvedValueOnce(false);
    renderUsers();
    await openMenuFor("Ana Seller");

    fireEvent.click(
      await screen.findByRole("menuitem", { name: "users.loginAs" })
    );

    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(impersonateMock).not.toHaveBeenCalled();
  });

  it("keeps administrator rows read-only for collaborators", async () => {
    renderUsers({ id: 5, role: "collaborator", full_name: "Cora" });
    await openRowMenu("Eve Admin");

    expect(
      screen.getByRole("menuitem", { name: "users.userDetail" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "users.editUser" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "users.deactivate" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "users.loginAs" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "common.delete" })
    ).not.toBeInTheDocument();
  });

  it("lets collaborators action non-administrator rows but not impersonate", async () => {
    renderUsers({ id: 5, role: "collaborator", full_name: "Cora" });
    await openRowMenu("Ana Seller");

    expect(
      screen.getByRole("menuitem", { name: "users.editUser" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "users.deactivate" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "users.invite" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "common.delete" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "users.loginAs" })
    ).not.toBeInTheDocument();
  });

  it("hides deactivate and delete on a collaborator's own row", async () => {
    const self = {
      id: 5,
      full_name: "Cora Collaborator",
      email: "cora@example.com",
      role: "collaborator",
      status: "active",
    };
    usersApi.list.mockResolvedValue({
      users: [self],
      pagination: { total: 1, pages: 1 },
    });

    renderUsers(self);
    await openRowMenu("Cora Collaborator");

    expect(
      screen.getByRole("menuitem", { name: "users.editUser" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "users.deactivate" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "common.delete" })
    ).not.toBeInTheDocument();
  });

  it("keeps the session and toasts when the server rejects", async () => {
    impersonateMock.mockResolvedValueOnce({ success: false, status: 403 });
    confirmDialog.mockResolvedValueOnce(true);
    renderUsers();
    await openMenuFor("Ana Seller");

    fireEvent.click(
      await screen.findByRole("menuitem", { name: "users.loginAs" })
    );

    await waitFor(() =>
      expect(showToastMock).toHaveBeenCalledWith(
        "users.impersonationFailed",
        "error"
      )
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/users");
  });
});

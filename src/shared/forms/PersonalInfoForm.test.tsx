import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import PersonalInfoForm from "./PersonalInfoForm";
import AuthContext from "@/contexts/AuthContext";
import type { AuthContextValue } from "@/contexts/AuthContext";

expect.extend(matchers);
afterEach(cleanup);

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  setLocale: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("@/features/users/api", () => ({
  usersApi: {
    get: mocks.get,
    update: vi.fn(),
    uploadPicture: vi.fn(),
  },
}));

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({
    t: (key: string) => key,
    locale: "es",
    setLocale: mocks.setLocale,
  }),
}));

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}));

vi.mock("framer-motion", () => {
  const Motion = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return { motion: new Proxy({}, { get: () => Motion }) };
});

const renderForm = () =>
  render(
    <AuthContext.Provider
      value={{ setUser: vi.fn() } as unknown as AuthContextValue}
    >
      <PersonalInfoForm userId="5" />
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PersonalInfoForm", () => {
  it("loads the user through the query layer and applies the user locale", async () => {
    mocks.get.mockResolvedValue({
      user: {
        id: 5,
        full_name: "Ana Ramos",
        email: "ana@example.com",
        phone: "9999-8888",
        locale: "en",
        profile_picture_thumb: "/uploads/avatar.png",
      },
    });

    renderForm();

    expect(await screen.findByDisplayValue("Ana Ramos")).toBeInTheDocument();
    expect(screen.getByDisplayValue("ana@example.com")).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith("5");
    expect(mocks.setLocale).toHaveBeenCalledWith("en");
  });

  it("shows the fetch error when the user request fails", async () => {
    mocks.get.mockRejectedValue(new Error("network down"));

    renderForm();

    expect(await screen.findByText(/network down/)).toBeInTheDocument();
  });
});

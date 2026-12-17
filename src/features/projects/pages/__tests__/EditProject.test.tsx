import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import EditProject from "../edit";
import AuthContext, { type AuthContextValue } from "@/contexts/AuthContext";
import { projectsApi } from "../../api";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("../../api", () => ({
  projectsApi: {
    get: vi.fn(),
    update: vi.fn(),
    publish: vi.fn(),
    unpublish: vi.fn(),
  },
}));

vi.mock("@/contexts/LocaleContext", () => {
  const t = (key: string) => key;
  return { useLocale: () => ({ t }) };
});

const authValue: AuthContextValue = {
  user: { role: "admin" },
  token: null,
  setUser: () => {},
  loading: false,
  error: null,
  impersonating: false,
  login: async () => ({ success: false }),
  logout: () => {},
  refresh: async () => false,
  impersonate: async () => ({ success: false }),
  stopImpersonating: async () => ({ success: false }),
};

vi.mock("@/contexts/ToastContext", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("../../components/media/ProjectDrawingsPanel", () => ({
  default: () => <div data-testid="drawings-panel" />,
}));

vi.mock("../../components/media/ProjectPhotosPanel", () => ({
  default: () => <div data-testid="photos-panel" />,
}));

vi.mock("framer-motion", () => {
  const Motion = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return { motion: new Proxy({}, { get: () => Motion }) };
});

const renderEdit = () =>
  render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={["/projects/1/edit"]}>
        <Routes>
          <Route path="/projects/:id/edit" element={<EditProject />} />
          <Route path="/projects" element={<div>project list</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

describe("EditProject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(projectsApi.get).mockResolvedValue({
      project: {
        id: 1,
        name: "Altos de Santa María",
        lot_count: 10,
        sold_lots: 2,
        available_lots: 6,
        reserved_lots: 2,
        is_published: true,
      },
    });
    vi.mocked(projectsApi.update).mockResolvedValue({});
    vi.mocked(projectsApi.publish).mockResolvedValue({ project: { is_published: true } });
    vi.mocked(projectsApi.unpublish).mockResolvedValue({ project: { is_published: false } });
  });

  it("renders a single Save action after the media panels", async () => {
    renderEdit();
    await screen.findByDisplayValue("Altos de Santa María");

    const breadcrumbs = screen.getAllByRole("button", { name: "projectsPage.title" });
    const saveButtons = screen.getAllByRole("button", { name: "projects.saveChanges" });

    expect(breadcrumbs).toHaveLength(1);
    expect(saveButtons).toHaveLength(1);

    const save = saveButtons[0]!;
    expect(save).toHaveAttribute("form", "project-edit-form");

    const photos = screen.getByTestId("photos-panel");
    expect(
      photos.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("unpublishes the project from the edit page", async () => {
    renderEdit();
    await screen.findByDisplayValue("Altos de Santa María");

    fireEvent.click(
      screen.getByRole("switch", { name: "projects.visiblePortal" })
    );

    await waitFor(() => expect(projectsApi.unpublish).toHaveBeenCalledWith("1"));
    expect(await screen.findByText("projects.unpublished")).toBeInTheDocument();
  });

  it("loads and saves the direct financing markup", async () => {
    vi.mocked(projectsApi.get).mockResolvedValue({
      project: {
        id: 1,
        name: "Altos de Santa María",
        direct_financing_markup_percent: 15,
      },
    });
    const { container } = renderEdit();

    const markup = await screen.findByLabelText("projects.directFinancingMarkup");
    expect(markup).toHaveValue(15);

    fireEvent.change(markup, { target: { value: "20" } });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() => expect(projectsApi.update).toHaveBeenCalled());
    expect(
      vi.mocked(projectsApi.update).mock.calls[0]![1].project
        .direct_financing_markup_percent
    ).toBe(20);
  });

  it("blocks a markup outside 0-100", async () => {
    const { container } = renderEdit();
    await screen.findByDisplayValue("Altos de Santa María");

    fireEvent.change(
      screen.getByLabelText("projects.directFinancingMarkup"),
      { target: { value: "101" } }
    );
    fireEvent.submit(container.querySelector("form")!);

    expect(
      screen.getByText("projects.directFinancingMarkupInvalid")
    ).toBeInTheDocument();
    expect(projectsApi.update).not.toHaveBeenCalled();
  });

  it("still sends the edited project from the final action row", async () => {
    const { container } = renderEdit();
    const nameInput = await screen.findByDisplayValue("Altos de Santa María");

    fireEvent.change(nameInput, { target: { value: "Altos Renovados" } });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() => expect(projectsApi.update).toHaveBeenCalled());
    expect(vi.mocked(projectsApi.update).mock.calls[0]![0]).toBe("1");
    expect(vi.mocked(projectsApi.update).mock.calls[0]![1].project.name).toBe("Altos Renovados");
  });
});

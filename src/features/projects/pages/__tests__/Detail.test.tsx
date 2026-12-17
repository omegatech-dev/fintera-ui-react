import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProjectDetail from "../detail";
import AuthContext, { type AuthContextValue } from "@/contexts/AuthContext";
import { projectGetResponseSchema } from "../../schemas";

expect.extend(matchers);
afterEach(cleanup);

const apiGetMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apiClient")>();
  return {
    ...actual,
    apiClient: { ...actual.apiClient, get: apiGetMock },
  };
});

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "en" }),
}));

vi.mock("@/contexts/generalSettings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/contexts/generalSettings")>()),
  useGeneralSettings: () => ({
    settings: { default_currency: "HNL" },
    loading: false,
    refresh: vi.fn(),
    update: vi.fn(),
  }),
}));

vi.mock("../../components/media/ProjectDrawingsPanel", () => ({
  default: () => <div data-testid="drawings-panel" />,
}));

vi.mock("../../components/media/ProjectPhotosPanel", () => ({
  default: () => <div data-testid="photos-panel" />,
}));

vi.mock("framer-motion", () => {
  const Motion = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    motion: new Proxy({}, { get: () => Motion }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

const renderDetail = () =>
  render(
    <AuthContext.Provider
      value={{ user: { id: 1, role: "admin" } } as unknown as AuthContextValue}
    >
      <MemoryRouter initialEntries={["/projects/7"]}>
        <Routes>
          <Route path="/projects/:id" element={<ProjectDetail />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  apiGetMock.mockImplementation(async (url: string) => {
    const path = String(url).split("?")[0];
    if (path === "/api/v1/projects/7") {
      return {
        project: {
          id: 7,
          name: "Proyecto Alfa",
          is_published: true,
          city: "Tegucigalpa",
        },
      };
    }
    if (path === "/api/v1/projects/7/drawings") {
      return { drawings: [{ id: 1, name: "Plano general", size_bytes: 1024 }] };
    }
    if (path === "/api/v1/projects/7/photos") {
      return { photos: [{ id: 2, url: "/uploads/project-photo.jpg" }] };
    }
    if (path === "/api/v1/projects/7/lots") {
      return {
        lots: [{ id: 9, name: "Lote Nueve", status: "available" }],
        pagination: { total: 1, total_pages: 1 },
      };
    }
    if (path === "/api/v1/audits") {
      return {
        audits: [
          {
            id: 3,
            action: "project.updated",
            created_at: "2026-01-01T00:00:00Z",
          },
        ],
      };
    }
    if (path === "/api/v1/projects/7/payment-instructions") {
      return { payment_instructions: [] };
    }
    throw new Error(`Unexpected GET ${String(url)}`);
  });
});

describe("ProjectDetail", () => {
  it("loads the project, counts, and activity through cached GET queries", async () => {
    renderDetail();

    expect((await screen.findAllByText("Proyecto Alfa")).length).toBeGreaterThan(0);
    expect(apiGetMock).toHaveBeenCalledWith(
      "/api/v1/projects/7",
      expect.objectContaining({ schema: projectGetResponseSchema })
    );
    await waitFor(() =>
      expect(apiGetMock).toHaveBeenCalledWith(
        "/api/v1/projects/7/drawings",
        expect.anything()
      )
    );
    await waitFor(() =>
      expect(apiGetMock).toHaveBeenCalledWith(
        "/api/v1/projects/7/photos",
        expect.anything()
      )
    );
    expect(await screen.findByText("Plano general")).toBeInTheDocument();
    await waitFor(() =>
      expect(apiGetMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/audits"),
        expect.anything()
      )
    );
    // Lots are lazy-loaded only when their tab is opened.
    expect(
      apiGetMock.mock.calls.some(([url]) =>
        String(url).startsWith("/api/v1/projects/7/lots")
      )
    ).toBe(false);

    fireEvent.click(screen.getByRole("tab", { name: "projects.tabLots" }));

    expect(await screen.findByText("Lote Nueve")).toBeInTheDocument();
    const lotCall = apiGetMock.mock.calls.find(([url]) =>
      String(url).startsWith("/api/v1/projects/7/lots")
    );
    expect(lotCall).toBeDefined();
    const lotEndpoint = String(lotCall?.[0]);
    expect(lotEndpoint).toContain("page=1");
    expect(lotEndpoint).toContain("per_page=6");
    expect(lotEndpoint).toContain("sort=updated_at-asc");
  });
});

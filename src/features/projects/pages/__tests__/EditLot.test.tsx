import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import EditLot from "../lots/edit";
import AuthContext, { type AuthContextValue } from "@/contexts/AuthContext";
import { projectsApi } from "../../api";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("../../api", () => ({
  projectsApi: {
    getLot: vi.fn(),
    get: vi.fn(),
    updateLot: vi.fn(),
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

vi.mock("../../components/media/LotPhotosPanel", () => ({
  default: () => <div data-testid="lot-photos-panel" />,
}));

vi.mock("framer-motion", () => {
  const Motion = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    motion: new Proxy({}, { get: () => Motion }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

const renderEdit = () =>
  render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={["/projects/14/lots/239/edit"]}>
        <Routes>
          <Route path="/projects/:project_id/lots/:lot_id/edit" element={<EditLot />} />
          <Route path="/projects/:project_id/lots" element={<div>lot list</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

describe("EditLot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(projectsApi.getLot).mockResolvedValue({
      id: 239,
      name: "Lote 239",
      lot: {
        id: 239,
        guid: "lot-guid-239",
        name: "Lote 239",
        length: 10,
        width: 20,
        price: 2000,
        area: 200,
        status: "available",
        measurement_unit: "m2",
      },
    });
    vi.mocked(projectsApi.get).mockResolvedValue({
      project: {
        name: "Ciudad Coral",
        price_per_square_unit: 100,
        measurement_unit: "m2",
      },
    });
    vi.mocked(projectsApi.updateLot).mockResolvedValue({});
  });

  it("sends the existing guid when saving", async () => {
    const { container } = renderEdit();
    await screen.findByDisplayValue("Lote 239");

    fireEvent.submit(container.querySelector("#lot-edit-form")!);

    await waitFor(() => expect(projectsApi.updateLot).toHaveBeenCalled());
    expect(vi.mocked(projectsApi.updateLot).mock.calls[0]![0]).toBe("14");
    expect(vi.mocked(projectsApi.updateLot).mock.calls[0]![1]).toBe("239");
    expect(vi.mocked(projectsApi.updateLot).mock.calls[0]![2].lot.guid).toBe("lot-guid-239");
  });

  it("opens a varas² lot in computed mode and prices it with the converted area", async () => {
    vi.mocked(projectsApi.getLot).mockResolvedValue({
      id: 239,
      name: "Lote 239",
      lot: {
        id: 239,
        guid: "lot-guid-239",
        name: "Lote 239",
        length: 20,
        width: 10,
        price: 28620,
        area: 286.2, // unit-native: 200 m² = 286.2 varas²
        status: "available",
        measurement_unit: "vara2",
      },
    });
    vi.mocked(projectsApi.get).mockResolvedValue({
      project: {
        name: "Residencial Nueva Vista",
        price_per_square_unit: 100,
        measurement_unit: "vara2",
      },
    });

    const { container } = renderEdit();
    await screen.findByDisplayValue("Lote 239");

    await waitFor(() =>
      expect(screen.getAllByText("lots.calculatedArea").length).toBeGreaterThan(0)
    );

    // No manual-mode chip: the unit-native area matches the converted dims.
    expect(screen.queryAllByText("lots.manualMode")).toHaveLength(0);
    expect(screen.getAllByText("286.2").length).toBeGreaterThan(0);

    fireEvent.submit(container.querySelector("#lot-edit-form")!);

    await waitFor(() => expect(projectsApi.updateLot).toHaveBeenCalled());
    const payload = vi.mocked(projectsApi.updateLot).mock.calls[0]![2].lot;
    expect(payload.length).toBe(20);
    expect(payload.width).toBe(10);
    expect(payload.area).toBe(286.2);
    expect(payload.price).toBe(28620);
    expect(payload.override_area).toBeNull();
    expect(payload.override_price).toBeNull();
  });

  it("opens an override-area lot in manual mode with the stored value", async () => {
    const overrideArea = 300; // admin-entered, in the project unit
    vi.mocked(projectsApi.getLot).mockResolvedValue({
      id: 239,
      name: "Lote 239",
      lot: {
        id: 239,
        guid: "lot-guid-239",
        name: "Lote 239",
        length: 20,
        width: 10,
        price: 30000,
        area: 300,
        override_area: overrideArea,
        status: "available",
        measurement_unit: "vara2",
      },
    });

    const { container } = renderEdit();
    await screen.findByDisplayValue("Lote 239");

    await waitFor(() =>
      expect(screen.getAllByText("lots.manualMode").length).toBeGreaterThan(0)
    );
    expect(
      screen.getByDisplayValue(String(overrideArea))
    ).toBeInTheDocument();

    fireEvent.submit(container.querySelector("#lot-edit-form")!);

    await waitFor(() => expect(projectsApi.updateLot).toHaveBeenCalled());
    expect(
      vi.mocked(projectsApi.updateLot).mock.calls[0]![2].lot.override_area
    ).toBe(overrideArea);
  });
});

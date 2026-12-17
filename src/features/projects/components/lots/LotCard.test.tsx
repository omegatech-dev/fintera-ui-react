// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
import LotCard from "./LotCard";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => {
  const t = (key: string) => key;
  return { useLocale: () => ({ t }) };
});

vi.mock("../../../../shared/utils/statusUtils", () => ({
  getStatusLabel: (value: string) => value,
}));

const baseLot = {
  id: 239,
  name: "Lote 239",
  status: "available",
  length: 20,
  width: 10,
  area: 286.2, // unit-native: 200 m² = 286.2 varas²
  price: 28620,
  measurement_unit: "vara2",
};

describe("LotCard", () => {
  it("renders the area verbatim with the project-unit label", () => {
    render(
      <LotCard lot={baseLot} onReserve={() => {}} onView={() => {}} onEdit={() => {}} />
    );

    expect(screen.getByText(/10 × 20 m/)).toBeInTheDocument();
    expect(screen.getByText(/286.2 varas²/)).toBeInTheDocument();
    expect(screen.getByText(/28,620/)).toBeInTheDocument();
  });

  it("prefers the override area when set", () => {
    render(
      <LotCard
        lot={{ ...baseLot, override_area: 300 }}
        onReserve={() => {}}
        onView={() => {}}
        onEdit={() => {}}
      />
    );

    expect(screen.getByText(/300 varas²/)).toBeInTheDocument();
  });

  it("renders the lot address when present", () => {
    render(
      <LotCard
        lot={{ ...baseLot, address: "Calle Principal #12" }}
        onReserve={() => {}}
        onView={() => {}}
        onEdit={() => {}}
      />
    );

    expect(screen.getByText("Calle Principal #12")).toBeInTheDocument();
  });

  it("hides the address line when the lot has no address", () => {
    const { container } = render(
      <LotCard lot={baseLot} onReserve={() => {}} onView={() => {}} onEdit={() => {}} />
    );

    expect(container.querySelectorAll("p")).toHaveLength(3);
  });
});

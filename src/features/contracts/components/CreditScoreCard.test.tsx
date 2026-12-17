import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import CreditScoreCard from "./CreditScoreCard";

expect.extend(matchers);
afterEach(cleanup);

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t: (key: string) => key, locale: "es" }),
}));

describe("CreditScoreCard", () => {
  it("renders a low score in the bad band", () => {
    render(<CreditScoreCard creditScore={515} />);

    expect(screen.getByText("515")).toBeInTheDocument();
    expect(
      screen.getByText("creditScore.descriptorBad")
    ).toBeInTheDocument();
    expect(screen.getByText("creditScore.legendBad")).toBeInTheDocument();
    expect(screen.getByText("300")).toBeInTheDocument();
    expect(screen.getByText("580")).toBeInTheDocument();
    expect(screen.getByText("670")).toBeInTheDocument();
    expect(screen.getByText("850")).toBeInTheDocument();
  });

  it("renders a mid score in the regular band", () => {
    render(<CreditScoreCard creditScore={620} />);

    expect(screen.getByText("620")).toBeInTheDocument();
    expect(
      screen.getByText("creditScore.descriptorRegular")
    ).toBeInTheDocument();
  });

  it("renders a high score in the good band", () => {
    render(<CreditScoreCard creditScore={700} />);

    expect(screen.getByText("700")).toBeInTheDocument();
    expect(
      screen.getByText("creditScore.descriptorGood")
    ).toBeInTheDocument();
  });

  it("clamps scores to the FICO range", () => {
    render(<CreditScoreCard creditScore={1200} />);
    expect(screen.getAllByText("850").length).toBeGreaterThan(0);
  });

  it("shows an unknown state without a score", () => {
    render(<CreditScoreCard creditScore={null} />);

    expect(screen.getByText("creditScore.unknownScore")).toBeInTheDocument();
    expect(screen.queryByText("300")).not.toBeInTheDocument();
  });
});

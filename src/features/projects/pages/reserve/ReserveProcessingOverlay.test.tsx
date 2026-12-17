import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";
import en from "../../../../locales/en.json";
import ReserveProcessingOverlay from "./ReserveProcessingOverlay";

expect.extend(matchers);

import type { ReserveProcessingOverlayProps } from "./ReserveProcessingOverlay";

const getValue = (object: unknown, path: string): unknown =>
  path
    .split(".")
    .reduce<unknown>(
      (current, key) =>
        current && typeof current === "object"
          ? (current as Record<string, unknown>)[key]
          : undefined,
      object
    );

const t = (key: string, params: Record<string, unknown> = {}) => {
  const value = String(getValue(en, key) ?? key);
  return Object.entries(params).reduce(
    (text, [name, replacement]) =>
      text.replaceAll(`{${name}}`, String(replacement)),
    value
  );
};

vi.mock("@/contexts/LocaleContext", () => ({
  useLocale: () => ({ t, locale: "en" }),
}));

const key = (name: string) => `reservations.sellerWizard.processing.${name}`;

const renderOverlay = (props: ReserveProcessingOverlayProps) =>
  render(<ReserveProcessingOverlay {...props} />);

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

describe("ReserveProcessingOverlay", () => {
  it("renders nothing while the phase is closed", () => {
    const { container } = renderOverlay({ phase: null });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
    expect(document.body.style.overflow).toBe("");
  });

  it("locks the body scroll while open and restores it on close and unmount", () => {
    document.body.style.overflow = "scroll";
    const { rerender, unmount } = renderOverlay({ phase: "creating" });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    rerender(<ReserveProcessingOverlay phase="receipt" />);
    expect(document.body.style.overflow).toBe("hidden");

    rerender(<ReserveProcessingOverlay phase={null} />);
    expect(document.body.style.overflow).toBe("scroll");

    rerender(<ReserveProcessingOverlay phase="done" />);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("scroll");
  });

  it("shows the validation, creation and receipt rows while creating with a receipt", () => {
    renderOverlay({ phase: "creating", hasReceiptStep: true });

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(
      within(dialog).getByText(t(key("title")))
    ).toBeInTheDocument();

    const validate = within(dialog).getByText(t(key("stepValidate")));
    const create = within(dialog).getByText(t(key("stepCreate")));
    const receipt = within(dialog).getByText(t(key("stepReceipt")));

    expect(validate.closest("li")).toHaveAttribute("data-state", "done");
    expect(create.closest("li")).toHaveAttribute("data-state", "active");
    expect(create.closest("li")).toHaveAttribute("aria-current", "step");
    expect(receipt.closest("li")).toHaveAttribute("data-state", "pending");
    expect(
      within(dialog).getByText(t(key("keepOpen")))
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(t(key("slowHint")))
    ).toBeInTheDocument();
  });

  it("marks creation done and the receipt row active during the upload phase", () => {
    renderOverlay({ phase: "receipt", hasReceiptStep: true });

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(t(key("stepCreate"))).closest("li")
    ).toHaveAttribute("data-state", "done");
    const receipt = within(dialog)
      .getByText(t(key("stepReceipt")))
      .closest("li");
    expect(receipt).toHaveAttribute("data-state", "active");
    expect(receipt).toHaveAttribute("aria-current", "step");
  });

  it("hides the receipt row when no receipt is being uploaded", () => {
    renderOverlay({ phase: "creating", hasReceiptStep: false });

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).queryByText(t(key("stepReceipt")))
    ).not.toBeInTheDocument();
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows the success state with every row done and the drawn check", () => {
    renderOverlay({
      phase: "done",
      hasReceiptStep: true,
      lotName: "Lote 3",
      amountLabel: "L 100,000",
    });

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(t(key("successTitle")))
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(t(key("successSubtitle")))
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Lote 3")).toBeInTheDocument();
    expect(within(dialog).getByText("L 100,000")).toBeInTheDocument();
    within(dialog)
      .getAllByRole("listitem")
      .forEach((item) => expect(item).toHaveAttribute("data-state", "done"));
    expect(
      within(dialog).queryByText(t(key("keepOpen")))
    ).not.toBeInTheDocument();
    expect(document.querySelector(".animate-check-draw")).toBeInTheDocument();
  });
});

import { describe, expect, it, vi } from "vitest";
import { formatStatus } from "./formatStatus";

const translated: Record<string, string> = {
  "payments.pending": "Pendiente",
  "payments.statusOptions.paid": "Pagado",
  "payments.statusOptions.down_payment": "Prima",
  "filters.all": "Todos",
};

const translate = (key: string) => translated[key] ?? key;

describe("formatStatus", () => {
  it("translates a known status", () => {
    expect(formatStatus("pending", translate)).toBe("Pendiente");
    expect(formatStatus("down payment", translate)).toBe("Prima");
    expect(formatStatus("all", translate)).toBe("Todos");
    expect(formatStatus(null, translate)).toBe("Todos");
  });

  it("humanizes statuses without a translation and when t is omitted", () => {
    expect(formatStatus("in_review")).toBe("In Review");
    expect(formatStatus("custom status")).toBe("Custom Status");
    expect(formatStatus("pending")).toBe("Pending");
    expect(formatStatus("")).toBe("All");
  });

  it("falls back to the humanized key when the translator returns an empty value", () => {
    expect(formatStatus("pending", () => "")).toBe("Pending");
  });

  it("performs a single translation lookup per call", () => {
    const t = vi.fn(translate);
    expect(formatStatus("pending", t)).toBe("Pendiente");
    expect(t).toHaveBeenCalledTimes(1);
    expect(t).toHaveBeenCalledWith("payments.pending");

    // Unknown statuses must not probe every key either.
    t.mockClear();
    expect(formatStatus("something_else", t)).toBe("Something Else");
    expect(t).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatCurrency, formatDate, formatDateTime } from "./formatters";
import { setFormatSettings } from "./formatSettings";

beforeEach(() => {
  setFormatSettings({
    default_currency: "USD",
    default_locale: "en",
    timezone: "UTC",
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("formatters performance", () => {
  it("reuses Intl.NumberFormat across repeated currency formatting", () => {
    const numberFormatSpy = vi.spyOn(Intl, "NumberFormat");
    // Locale/currency pair not touched by the regular formatter tests.
    const before = numberFormatSpy.mock.calls.length;

    const first = formatCurrency(1234.5, { currency: "EUR", locale: "fr-FR" });
    const afterFirst = numberFormatSpy.mock.calls.length;
    for (let i = 0; i < 500; i += 1) {
      expect(formatCurrency(1234.5, { currency: "EUR", locale: "fr-FR" })).toBe(first);
    }
    const afterLoop = numberFormatSpy.mock.calls.length;

    expect(afterFirst - before).toBe(1);
    expect(afterLoop - afterFirst).toBe(0);
  });

  it("reuses Intl.DateTimeFormat for dates in the same locale and timezone", () => {
    setFormatSettings({
      default_currency: "USD",
      default_locale: "en",
      timezone: "Asia/Tokyo",
    });
    const dateTimeFormatSpy = vi.spyOn(Intl, "DateTimeFormat");
    const before = dateTimeFormatSpy.mock.calls.length;

    const date = formatDate("2026-01-15T12:00:00Z");
    const afterDate = dateTimeFormatSpy.mock.calls.length;
    for (let i = 0; i < 250; i += 1) {
      expect(formatDate("2026-01-15T12:00:00Z")).toBe(date);
    }
    expect(dateTimeFormatSpy.mock.calls.length - afterDate).toBe(0);

    const dateTime = formatDateTime("2026-01-15T12:00:00Z");
    const afterDateTime = dateTimeFormatSpy.mock.calls.length;
    for (let i = 0; i < 250; i += 1) {
      expect(formatDateTime("2026-01-15T12:00:00Z")).toBe(dateTime);
    }
    expect(dateTimeFormatSpy.mock.calls.length - afterDateTime).toBe(0);
    // At most one date formatter and one date-time formatter were constructed.
    expect(afterDateTime - before).toBeLessThanOrEqual(2);
  });
});

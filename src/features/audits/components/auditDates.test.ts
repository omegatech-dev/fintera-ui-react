import { describe, it, expect, beforeEach } from "vitest";
import {
  formatAuditDateLabel,
  formatAuditTime,
  getAuditDateKey,
} from "./auditDates";
import {
  DEFAULT_FORMAT_SETTINGS,
  setFormatSettings,
} from "../../../shared/utils/formatSettings";

const t = (key: string) => {
  if (key === "common.locale_code") return "es-ES";
  if (key === "common.notAvailable") return "n/d";
  return key;
};

beforeEach(() => {
  setFormatSettings({
    default_locale: "es",
    timezone: "UTC",
  });
});

describe("auditDates", () => {
  it("formats the hour in the configured timezone", () => {
    const value = "2026-01-15T21:30:00Z";

    setFormatSettings({ default_locale: "es", timezone: "UTC" });
    expect(formatAuditTime(value, "en", t)).toContain("9:30");

    setFormatSettings({
      default_locale: "es",
      timezone: "America/Tegucigalpa",
    });
    expect(formatAuditTime(value, "en", t)).toContain("3:30");
  });

  it("groups entries by day in the configured timezone", () => {
    const value = "2026-01-16T03:30:00Z";

    setFormatSettings({ default_locale: "es", timezone: "UTC" });
    expect(getAuditDateKey(value)).toBe("2026-01-16");

    setFormatSettings({
      default_locale: "es",
      timezone: "America/Tegucigalpa",
    });
    expect(getAuditDateKey(value)).toBe("2026-01-15");
  });

  it("labels day headers in the configured timezone and locale", () => {
    setFormatSettings({
      default_locale: "es",
      timezone: "America/Tegucigalpa",
    });
    const value = "2026-01-16T03:30:00Z";

    expect(formatAuditDateLabel(value, "es")).toBe("jueves, 15 de enero");
    expect(formatAuditDateLabel(value, "en")).toBe("Thursday, January 15");
  });

  it("falls back to the default timezone when settings are invalid", () => {
    setFormatSettings({ default_locale: "es", timezone: "Not/AZone" });

    expect(DEFAULT_FORMAT_SETTINGS.timezone).toBe("America/Tegucigalpa");
    expect(getAuditDateKey("2026-01-16T03:30:00Z")).toBe("2026-01-15");
  });
});

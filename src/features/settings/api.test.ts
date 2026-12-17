import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

import { apiClient } from "../../lib/apiClient";
import {
  generalSettingsResponseSchema,
  settingsApi,
} from "./api";

const settingsResponse = {
  settings: {
    support_email: "help@acme.test",
    reservation_hold_hours: 48,
    email_notifications_enabled: true,
    default_currency: "HNL",
  },
  message: "Configuración actualizada",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("settingsApi", () => {
  it("validates the settings read response", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(settingsResponse);

    const result = await settingsApi.get();

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/settings", {
      schema: generalSettingsResponseSchema,
    });
    expect(result).toEqual(settingsResponse);
  });

  it("sends only the changed fields and validates the response", async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce(settingsResponse);

    await settingsApi.update({ default_currency: "USD" });

    expect(apiClient.put).toHaveBeenCalledWith(
      "/api/v1/settings",
      { settings: { default_currency: "USD" } },
      { schema: generalSettingsResponseSchema }
    );
  });
});

describe("generalSettingsResponseSchema", () => {
  it("accepts valid settings and preserves extra fields", () => {
    const parsed = generalSettingsResponseSchema.safeParse({
      settings: {
        default_currency: "USD",
        payment_term_max: 36,
        require_identity_document: true,
        future_setting: "keep me",
      },
      message: "ok",
      request_id: "req-1",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.settings.default_currency).toBe("USD");
    expect(parsed.data.settings.future_setting).toBe("keep me");
    expect(parsed.data.request_id).toBe("req-1");
  });

  it("accepts an older API that omits newer settings", () => {
    expect(
      generalSettingsResponseSchema.safeParse({
        settings: { support_email: "help@acme.test" },
      }).success
    ).toBe(true);
  });

  it("rejects missing or mistyped required fields", () => {
    expect(generalSettingsResponseSchema.safeParse({}).success).toBe(false);
    expect(
      generalSettingsResponseSchema.safeParse({ settings: null }).success
    ).toBe(false);
    expect(
      generalSettingsResponseSchema.safeParse({
        settings: { default_currency: 123 },
      }).success
    ).toBe(false);
    expect(
      generalSettingsResponseSchema.safeParse({
        settings: { reservation_hold_hours: "48" },
      }).success
    ).toBe(false);
  });
});

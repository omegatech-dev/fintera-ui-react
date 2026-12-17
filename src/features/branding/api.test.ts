import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiClient } from "../../lib/apiClient";
import {
  brandingApi,
  brandingResponseSchema,
  brandingWriteResponseSchema,
} from "./api";

vi.mock("../../lib/apiClient", () => ({
  apiClient: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("brandingApi", () => {
  it("revalidates the branding GET so a fresh upload is visible", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      branding: { app_name: "Fintera" },
    });

    await brandingApi.get();

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/branding", {
      cache: "no-cache",
      schema: brandingResponseSchema,
    });
  });

  it("sends the application name as a nested branding payload", async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce({});

    await brandingApi.update("Acme");

    expect(apiClient.put).toHaveBeenCalledWith(
      "/api/v1/branding",
      { branding: { app_name: "Acme" } },
      { schema: brandingWriteResponseSchema }
    );
  });

  it("sends the theme palette as a nested branding payload", async () => {
    vi.mocked(apiClient.put).mockResolvedValueOnce({});
    const theme = { theme_primary: "#22C55E", theme_primary_dark: "#4ADE80" };

    await brandingApi.updateTheme(theme);

    expect(apiClient.put).toHaveBeenCalledWith(
      "/api/v1/branding",
      { branding: theme },
      { schema: brandingWriteResponseSchema }
    );
  });

  it("uploads a logo as multipart form data with its variant", async () => {
    const postMock = vi.mocked(apiClient.post);
    postMock.mockResolvedValueOnce({});
    const file = new File(["x"], "logo.png", { type: "image/png" });

    await brandingApi.uploadLogo(file, "dark");

    const [endpoint, formData, options] = postMock.mock.calls[0] ?? [];
    expect(endpoint).toBe("/api/v1/branding/logo");
    expect(formData).toBeInstanceOf(FormData);
    expect((formData as FormData).get("logo")).toBe(file);
    expect((formData as FormData).get("variant")).toBe("dark");
    expect(options).toEqual({ schema: brandingWriteResponseSchema });
  });

  it("deletes the requested variant", async () => {
    vi.mocked(apiClient.delete).mockResolvedValueOnce({});

    await brandingApi.deleteLogo("dark");

    expect(apiClient.delete).toHaveBeenCalledWith(
      "/api/v1/branding/logo?variant=dark",
      { schema: brandingWriteResponseSchema }
    );
  });
});

describe("branding schemas", () => {
  it("accepts a complete read and preserves extra fields", () => {
    const parsed = brandingResponseSchema.safeParse({
      branding: {
        app_name: "Fintera",
        logo_url: "/uploads/branding/logo.png",
        logo_dark_url: null,
        theme_primary: "#16A34A",
        updated_at: "2026-11-27T10:00:00Z",
        future_field: "keep me",
      },
      request_id: "req-1",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.branding.app_name).toBe("Fintera");
    expect(parsed.data.branding.future_field).toBe("keep me");
    expect(parsed.data.request_id).toBe("req-1");
  });

  it("accepts partial write responses", () => {
    expect(
      brandingWriteResponseSchema.safeParse({
        branding: { logo_url: "/uploads/branding/logo.png" },
      }).success
    ).toBe(true);
    expect(
      brandingWriteResponseSchema.safeParse({ branding: {} }).success
    ).toBe(true);
  });

  it("rejects invalid branding payloads", () => {
    expect(brandingResponseSchema.safeParse({}).success).toBe(false);
    expect(
      brandingResponseSchema.safeParse({ branding: {} }).success
    ).toBe(false);
    expect(
      brandingResponseSchema.safeParse({
        branding: { app_name: 123 },
      }).success
    ).toBe(false);
    expect(
      brandingResponseSchema.safeParse({
        branding: { app_name: "Fintera", logo_url: 42 },
      }).success
    ).toBe(false);
    expect(brandingWriteResponseSchema.safeParse({}).success).toBe(false);
    expect(
      brandingWriteResponseSchema.safeParse({
        branding: { theme_primary: false },
      }).success
    ).toBe(false);
  });
});

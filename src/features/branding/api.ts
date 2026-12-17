import { z } from "zod";
import { apiClient } from "../../lib/apiClient";
import type { ThemeBrandingSlice } from "./themePalette";

const BRANDING_ENDPOINT = "/api/v1/branding";

export type LogoVariant = "light" | "dark";

const nullableString = z.string().nullable();

const brandingPayloadFields = {
  logo_url: nullableString.optional(),
  logo_dark_url: nullableString.optional(),
  theme_primary: nullableString.optional(),
  theme_secondary: nullableString.optional(),
  theme_accent: nullableString.optional(),
  theme_primary_dark: nullableString.optional(),
  theme_secondary_dark: nullableString.optional(),
  theme_accent_dark: nullableString.optional(),
  updated_at: z.string().optional(),
};

/** A complete branding read: `app_name` is always part of the public payload. */
export const brandingResponseSchema = z.looseObject({
  branding: z.looseObject({
    app_name: z.string(),
    ...brandingPayloadFields,
  }),
  message: z.string().optional(),
});

/**
 * Write responses are merged over the current branding by the provider, so
 * they may legitimately return only the fields that changed.
 */
export const brandingWriteResponseSchema = z.looseObject({
  branding: z.looseObject({
    app_name: z.string().optional(),
    ...brandingPayloadFields,
  }),
  message: z.string().optional(),
});

/**
 * API wrapper for the global branding settings
 */
export const brandingApi = {
  /**
   * Get the current branding (public).
   *
   * `no-cache` forces revalidation: the API serves this endpoint with
   * `Cache-Control: public, max-age=60`, so a cached copy can hide a logo
   * that was just uploaded. The endpoint is small and public, so the extra
   * revalidation is cheap.
   */
  get: () =>
    apiClient.get(BRANDING_ENDPOINT, {
      cache: "no-cache",
      schema: brandingResponseSchema,
    }),

  /** Update the application name (admin) */
  update: (appName: string) =>
    apiClient.put(
      BRANDING_ENDPOINT,
      { branding: { app_name: appName } },
      { schema: brandingWriteResponseSchema }
    ),

  /** Update the brand theme palette (admin) */
  updateTheme: (theme: ThemeBrandingSlice) =>
    apiClient.put(
      BRANDING_ENDPOINT,
      { branding: theme },
      { schema: brandingWriteResponseSchema }
    ),

  /** Upload or replace a logo variant: "light" | "dark" (admin) */
  uploadLogo: (file: File, variant: LogoVariant = "light") => {
    const formData = new FormData();
    formData.append("logo", file);
    formData.append("variant", variant);
    return apiClient.post(`${BRANDING_ENDPOINT}/logo`, formData, {
      schema: brandingWriteResponseSchema,
    });
  },

  /** Remove a logo variant: "light" | "dark" (admin) */
  deleteLogo: (variant: LogoVariant = "light") =>
    apiClient.delete(`${BRANDING_ENDPOINT}/logo?variant=${variant}`, {
      schema: brandingWriteResponseSchema,
    }),
};

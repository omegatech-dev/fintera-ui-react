import { z } from "zod";
import { apiClient } from "../../lib/apiClient";

import type { GeneralSettings } from "../../contexts/generalSettings";

const SETTINGS_ENDPOINT = "/api/v1/settings";

/**
 * Wire shape of the deployment settings. Every field is optional on the
 * response because older API versions omit newer settings and the provider
 * fills them from defaults; when present, each value must have its wire type.
 */
const generalSettingsPayloadSchema = z.looseObject({
  support_whatsapp: z.string().optional(),
  support_email: z.string().optional(),
  supports_partial_updates: z.boolean().optional(),
  reservation_hold_hours: z.number().optional(),
  reservation_min_amount: z.number().optional(),
  reservation_target_amount: z.number().optional(),
  direct_financing_markup_percent: z.number().optional(),
  reservation_due_days: z.number().optional(),
  down_payment_due_days: z.number().optional(),
  down_payment_due_days_with_reservation: z.number().optional(),
  bank_payment_due_months: z.number().optional(),
  cash_payment_due_months: z.number().optional(),
  down_payment_min_percent: z.number().optional(),
  down_payment_default_percent: z.number().optional(),
  down_payment_max_percent: z.number().optional(),
  payment_term_min: z.number().optional(),
  payment_term_max: z.number().optional(),
  reservation_min_percent: z.number().optional(),
  email_notifications_enabled: z.boolean().optional(),
  overdue_reminders_enabled: z.boolean().optional(),
  upcoming_reminder_days: z.number().optional(),
  require_identity_document: z.boolean().optional(),
  require_tax_document: z.boolean().optional(),
  default_currency: z.string().optional(),
  default_locale: z.string().optional(),
  timezone: z.string().optional(),
  legal_name: z.string().optional(),
  legal_tax_id: z.string().optional(),
  legal_address: z.string().optional(),
  website: z.string().optional(),
  terms_effective_date: z.string().optional(),
  terms_content_es: z.string().optional(),
  terms_content_en: z.string().optional(),
});

export const generalSettingsResponseSchema = z.looseObject({
  settings: generalSettingsPayloadSchema,
  message: z.string().optional(),
});

export type GeneralSettingsResponse = z.infer<typeof generalSettingsResponseSchema>;

/**
 * API wrapper for the deployment-wide customer settings.
 *
 * `update` accepts the fields of a single settings section and the provider
 * sends only those fields: `PUT /api/v1/settings` merges them into the
 * singleton row, so a save never rewrites the other sections.
 */
export const settingsApi = {
  get: (): Promise<GeneralSettingsResponse> =>
    apiClient.get(SETTINGS_ENDPOINT, { schema: generalSettingsResponseSchema }),
  update: (settings: Partial<GeneralSettings>): Promise<GeneralSettingsResponse> =>
    apiClient.put(SETTINGS_ENDPOINT, { settings }, {
      schema: generalSettingsResponseSchema,
    }),
};

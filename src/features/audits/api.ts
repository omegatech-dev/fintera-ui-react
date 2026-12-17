import { z } from "zod";
import { apiClient } from "../../lib/apiClient";

export type AuditParams = Record<string, string | number>;

const idSchema = z.union([z.string(), z.number()]);
const totalSchema = z.union([z.number(), z.string()]);

const auditActorSchema = z.looseObject({
  id: idSchema.nullable().optional(),
  full_name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
});

const auditRecordSchema = z.looseObject({
  id: idSchema,
  action: z.string(),
  entity: z.string().nullable().optional(),
  entity_id: idSchema.nullable().optional(),
  user_id: idSchema.nullable().optional(),
  user: auditActorSchema.nullable().optional(),
  details: z.string().nullable().optional(),
  parsed_changes: z.record(z.string(), z.unknown()).nullable().optional(),
  created_at: z.string().nullable().optional(),
  ip_address: z.string().nullable().optional(),
  user_agent: z.string().nullable().optional(),
});

const paginationSchema = z.looseObject({
  total: totalSchema.optional(),
  count: totalSchema.optional(),
  page: z.number().optional(),
  per_page: z.number().optional(),
});

export const auditsListResponseSchema = z.looseObject({
  // The API serializes an empty Go slice as null; the UI always consumes a list.
  audits: z
    .array(auditRecordSchema)
    .nullable()
    .transform((audits) => audits ?? []),
  pagination: paginationSchema.nullable().optional(),
  total: totalSchema.optional(),
  total_count: totalSchema.optional(),
  meta: z
    .looseObject({ pagination: paginationSchema.nullable().optional() })
    .nullable()
    .optional(),
});

export const auditsApi = {
    // The shared response is intentionally exposed as an open record: audit
    // consumers read alternate payload aliases (`data`, `meta.pagination`).
    list: (params: AuditParams = {}): Promise<Record<string, unknown>> => {
        const query = new URLSearchParams(
            params as Record<string, string>
        ).toString();
        return apiClient.get(`/api/v1/audits?${query}`, {
            schema: auditsListResponseSchema,
        });
    },
};

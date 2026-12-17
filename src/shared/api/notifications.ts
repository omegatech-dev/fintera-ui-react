import { z } from "zod";
import { apiClient } from "../../lib/apiClient";

export interface NotificationListParams {
    [key: string]: string | number | boolean | undefined | null;
}

const notificationIdSchema = z.union([z.string(), z.number()]);
const timestampSchema = z.union([z.string(), z.number()]);

export const notificationSchema = z.looseObject({
    id: notificationIdSchema,
    title: z.string().nullable().optional(),
    message: z.string().nullable().optional(),
    notification_type: z.string().nullable().optional(),
    type: z.string().nullable().optional(),
    read: z.boolean().optional(),
    read_at: timestampSchema.nullable().optional(),
    created_at: timestampSchema.nullable().optional(),
});

/**
 * UI-facing notification row keeps an open shape: the bell enriches it with
 * assignment metadata coming from older/alternate notification payloads.
 */
export interface Notification {
    id?: string | number;
    [key: string]: unknown;
}

export const notificationsListResponseSchema = z.looseObject({
    notifications: z.array(notificationSchema),
    next_cursor: notificationIdSchema.nullable().optional(),
    has_more: z.boolean().optional(),
    unread_count: z.number().optional(),
    pagination: z
        .looseObject({
            total: z.union([z.number(), z.string()]).nullable().optional(),
        })
        .nullable()
        .optional(),
});

export const notificationResponseSchema = z.looseObject({
    message: z.string(),
});

export const notificationsApi = {
    list: (params: NotificationListParams = {}) => {
        const query = new URLSearchParams(
            Object.entries(params)
                .filter(([, value]) => value !== undefined && value !== null)
                .map(([key, value]) => [key, String(value)] as [string, string])
        ).toString();
        const suffix = query ? `?${query}` : "";
        return apiClient.get(`/api/v1/notifications${suffix}`, {
            schema: notificationsListResponseSchema,
        });
    },
    markAllAsRead: () =>
        apiClient.post("/api/v1/notifications/mark_all_as_read", undefined, {
            schema: notificationResponseSchema,
        }),
    markAsRead: (id: string | number) =>
        apiClient.post(`/api/v1/notifications/${id}/mark_as_read`, undefined, {
            schema: notificationResponseSchema,
        }),
};

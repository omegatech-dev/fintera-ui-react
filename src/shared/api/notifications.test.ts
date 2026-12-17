import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  notificationResponseSchema,
  notificationSchema,
  notificationsApi,
  notificationsListResponseSchema,
} from "./notifications";
import { apiClient } from "../../lib/apiClient";

vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(apiClient.get).mockResolvedValue({});
  vi.mocked(apiClient.post).mockResolvedValue({ message: "ok" });
});

describe("notificationsApi.list", () => {
  it("omits the query string when there are no params", () => {
    notificationsApi.list();

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/notifications", {
      schema: notificationsListResponseSchema,
    });
  });

  it("serializes pagination and status params", () => {
    notificationsApi.list({ limit: 20, cursor: 30, status: "unread" });

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/notifications?limit=20&cursor=30&status=unread",
      { schema: notificationsListResponseSchema }
    );
  });
});

describe("notificationsApi mutations", () => {
  it("marks every notification as read with the validated response", async () => {
    await notificationsApi.markAllAsRead();

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/notifications/mark_all_as_read",
      undefined,
      { schema: notificationResponseSchema }
    );
  });

  it("marks one notification as read with the validated response", async () => {
    await notificationsApi.markAsRead(12);

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/notifications/12/mark_as_read",
      undefined,
      { schema: notificationResponseSchema }
    );
  });
});

describe("notification schemas", () => {
  it("accepts a valid list and preserves extra notification fields", () => {
    const parsed = notificationsListResponseSchema.safeParse({
      notifications: [
        {
          id: 12,
          title: "Payment overdue",
          message: "Contract #95",
          notification_type: "payment_overdue",
          read: false,
          read_at: null,
          created_at: "2026-11-10T12:17:00Z",
          status: "pending",
          extra_field: "keep me",
        },
      ],
      next_cursor: 12,
      has_more: true,
      unread_count: 3,
      pagination: { total: 40 },
      request_id: "req-1",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.notifications[0]?.extra_field).toBe("keep me");
    expect(parsed.data.next_cursor).toBe(12);
    expect(parsed.data.request_id).toBe("req-1");
  });

  it("accepts the optional pagination metadata and nullable timestamps", () => {
    expect(
      notificationsListResponseSchema.safeParse({ notifications: [] }).success
    ).toBe(true);
    expect(
      notificationSchema.safeParse({
        id: "n-1",
        title: null,
        message: null,
        created_at: 1762777020000,
        read_at: null,
      }).success
    ).toBe(true);
  });

  it("rejects invalid notification payloads", () => {
    expect(notificationsListResponseSchema.safeParse({}).success).toBe(false);
    expect(
      notificationsListResponseSchema.safeParse({ notifications: "nope" })
        .success
    ).toBe(false);
    expect(
      notificationsListResponseSchema.safeParse({
        notifications: [{ title: "Missing id" }],
      }).success
    ).toBe(false);
    expect(
      notificationsListResponseSchema.safeParse({
        notifications: [{ id: 1, title: 42 }],
      }).success
    ).toBe(false);
    expect(
      notificationsListResponseSchema.safeParse({
        notifications: [],
        unread_count: "3",
      }).success
    ).toBe(false);
  });

  it("validates the mark-as-read message response", () => {
    const parsed = notificationResponseSchema.safeParse({
      message: "Notificación marcada como leída",
      future_field: true,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.future_field).toBe(true);
    expect(notificationResponseSchema.safeParse({}).success).toBe(false);
    expect(notificationResponseSchema.safeParse({ message: 1 }).success).toBe(false);
  });
});

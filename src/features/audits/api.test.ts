import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

import { apiClient } from "../../lib/apiClient";
import { auditsApi, auditsListResponseSchema } from "./api";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("auditsApi", () => {
  it("serializes params and validates the JSON response", async () => {
    const response = {
      audits: [],
      pagination: { total: 0, page: 1, per_page: 20 },
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce(response);

    const result = await auditsApi.list({ page: 2, entity_id: 9 });

    expect(apiClient.get).toHaveBeenCalledWith(
      "/api/v1/audits?page=2&entity_id=9",
      { schema: auditsListResponseSchema }
    );
    expect(result).toEqual(response);
  });
});

describe("auditsListResponseSchema", () => {
  it("accepts a valid payload and preserves extra fields", () => {
    const parsed = auditsListResponseSchema.safeParse({
      audits: [
        {
          id: 1,
          action: "approve",
          entity: "Payment",
          entity_id: 191,
          user: { full_name: "Ana Admin", email: "ana@acme.test" },
          details: "Pago aprobado",
          created_at: "2026-11-10T12:17:00Z",
          ip_address: "10.0.0.1",
          user_agent: "Firefox",
          parsed_changes: { status: "active" },
          future_field: "keep me",
        },
      ],
      pagination: { total: 1, page: 1, per_page: 20 },
      request_id: "req-1",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.audits[0]?.future_field).toBe("keep me");
    expect(parsed.data.audits[0]?.user?.full_name).toBe("Ana Admin");
    expect(parsed.data.request_id).toBe("req-1");
  });

  it("normalizes a null audit list to an empty array", () => {
    const parsed = auditsListResponseSchema.safeParse({
      audits: null,
      pagination: { total: 0, page: 1, per_page: 20 },
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.audits).toEqual([]);
  });

  it("rejects missing or mistyped required fields", () => {
    expect(auditsListResponseSchema.safeParse({}).success).toBe(false);
    expect(
      auditsListResponseSchema.safeParse({ audits: "nope" }).success
    ).toBe(false);
    expect(
      auditsListResponseSchema.safeParse({
        audits: [{ id: 1, action: "approve" }],
        pagination: { total: {} },
      }).success
    ).toBe(false);
    expect(
      auditsListResponseSchema.safeParse({
        audits: [{ action: "approve" }],
      }).success
    ).toBe(false);
    expect(
      auditsListResponseSchema.safeParse({
        audits: [{ id: 1, action: 42 }],
      }).success
    ).toBe(false);
  });
});

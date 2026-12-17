import { describe, expect, it } from "vitest";
import {
  commissionsReportSchema,
  markPaidResponseSchema,
  payoutPreviewSchema,
} from "./schemas";

describe("commissions response schemas", () => {
  it("accepts a valid report and preserves extra fields", () => {
    const parsed = commissionsReportSchema.parse({
      commissions: [
        {
          contract_id: 11,
          contract_guid: "contract-guid",
          seller: "Ana",
          client_name: "Cliente Demo",
          project: "Altos del Valle",
          lot: "Lote 4",
          amount: "100000",
          commission: 5000,
          date: "2026-11-01T00:00:00Z",
          commission_paid_at: null,
          commission_rate: "5",
          is_historical: false,
          score_metrics: { closing: 0.8 },
          extra_commission_field: "kept",
        },
      ],
      totals: {
        commission: 5000,
        amount: "100000",
        paid: 0,
        pending: "5000",
        paid_count: 0,
        average_rate: 5,
        net_pending: 5000,
      },
      pagination: {
        page: 1,
        per_page: 20,
        total: 1,
        total_pages: 1,
        extra_pagination_field: "kept",
      },
      sellers: [{ id: 7, name: "Ana", extra_seller_field: "kept" }],
      credits: [{ arbitrary: "shape" }],
      credits_pagination: {
        page: 1,
        per_page: 20,
        total: 0,
        total_pages: 0,
      },
      seller_balance: "15000",
      pending_credits: null,
      extra_report_field: "kept",
    });

    expect(parsed.commissions?.[0]?.extra_commission_field).toBe("kept");
    expect(parsed.pagination?.extra_pagination_field).toBe("kept");
    expect(parsed.sellers?.[0]?.extra_seller_field).toBe("kept");
    expect(parsed.credits).toEqual([{ arbitrary: "shape" }]);
    expect(parsed.extra_report_field).toBe("kept");
  });

  it("rejects empty or incomplete commission report payloads", () => {
    expect(commissionsReportSchema.safeParse({}).success).toBe(false);
    const complete = {
      commissions: [],
      totals: {
        commission: 0,
        amount: 0,
        paid: 0,
        pending: 0,
        paid_count: 0,
        average_rate: 0,
        net_pending: 0,
      },
      pagination: { page: 1, per_page: 20, total: 0, total_pages: 0 },
    };
    expect(commissionsReportSchema.safeParse(complete).success).toBe(true);
    for (const field of ["commissions", "totals", "pagination"] as const) {
      expect(
        commissionsReportSchema.safeParse({ ...complete, [field]: undefined })
          .success
      ).toBe(false);
    }
    expect(
      commissionsReportSchema.safeParse({
        ...complete,
        commissions: [{ contract_id: 1, amount: { value: 10 } }],
      }).success
    ).toBe(false);
    expect(
      commissionsReportSchema.safeParse({
        ...complete,
        commissions: [{ contract_id: 1 }],
      }).success
    ).toBe(false);
    expect(
      commissionsReportSchema.safeParse({
        ...complete,
        totals: { ...complete.totals, paid_count: "one" },
      }).success
    ).toBe(false);
    expect(
      commissionsReportSchema.safeParse({
        ...complete,
        pagination: { page: "1", per_page: 20, total: 1, total_pages: 1 },
      }).success
    ).toBe(false);
    expect(
      commissionsReportSchema.safeParse({
        ...complete,
        commissions: "not-an-array",
      }).success
    ).toBe(false);
  });

  it("accepts a valid payout preview and preserves extra fields", () => {
    const parsed = payoutPreviewSchema.parse({
      commission: 5000,
      applicable: "1000",
      net_cash: "4000",
      remaining_credit: 0,
      enabled: true,
      applications: [{ credit_id: 3, amount: "1000", extra_app_field: "kept" }],
      extra_preview_field: "kept",
    });

    expect(parsed.applications?.[0]?.extra_app_field).toBe("kept");
    expect(parsed.extra_preview_field).toBe("kept");
  });

  it("rejects empty or incomplete payout previews", () => {
    expect(payoutPreviewSchema.safeParse({}).success).toBe(false);
    const complete = {
      commission: 5000,
      applicable: "1000",
      net_cash: "4000",
      remaining_credit: 0,
    };
    expect(payoutPreviewSchema.safeParse(complete).success).toBe(true);
    for (const field of [
      "commission",
      "applicable",
      "net_cash",
      "remaining_credit",
    ] as const) {
      expect(
        payoutPreviewSchema.safeParse({ ...complete, [field]: undefined }).success
      ).toBe(false);
    }
    expect(
      payoutPreviewSchema.safeParse({ ...complete, commission: "5000" }).success
    ).toBe(false);
    expect(
      payoutPreviewSchema.safeParse({ ...complete, enabled: "yes" }).success
    ).toBe(false);
    expect(
      payoutPreviewSchema.safeParse({
        ...complete,
        applications: [{ amount: [] }],
      }).success
    ).toBe(false);
  });

  it("accepts a valid mark-paid response with payout extras", () => {
    const parsed = markPaidResponseSchema.parse({
      payout: {
        commission: 5000,
        applied_total: "1000",
        net_cash: 4000,
        remaining_credit: 0,
        applications: [{ id: 1, amount: 1000, extra_app_field: "kept" }],
        extra_payout_field: "kept",
      },
      extra_response_field: "kept",
    });

    expect(parsed.payout?.extra_payout_field).toBe("kept");
    expect(parsed.payout?.applications?.[0]?.extra_app_field).toBe("kept");
    expect(parsed.extra_response_field).toBe("kept");
  });

  it("rejects empty or incomplete mark-paid responses", () => {
    expect(markPaidResponseSchema.safeParse({}).success).toBe(false);
    expect(markPaidResponseSchema.safeParse({ payout: {} }).success).toBe(false);
    expect(markPaidResponseSchema.safeParse({ payout: { net_cash: [] } }).success).toBe(
      false
    );
    expect(markPaidResponseSchema.safeParse({ payout: "invalid" }).success).toBe(false);
  });
});

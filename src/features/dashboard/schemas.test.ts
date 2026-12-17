import { describe, expect, it } from "vitest";
import { sellerStatsSchema } from "./schemas";

const completeStats = {
    month_sales: "250000",
    previous_month_sales: 180000,
    chart_data: {
        data: [1, "2", 3],
        extra_chart_field: "kept",
    },
    pending_commission: null,
    paid_commission: 9000,
    commission_approvals_pending: 2,
    extra_stats_field: "kept",
};

describe("dashboard response schemas", () => {
    it("accepts valid seller stats and preserves extra fields", () => {
        const parsed = sellerStatsSchema.parse(completeStats);

        expect(parsed.month_sales).toBe("250000");
        expect(parsed.chart_data?.extra_chart_field).toBe("kept");
        expect(parsed.extra_stats_field).toBe("kept");
    });

    it("accepts the chart_data fallback for sales and any paid commission alias", () => {
        expect(
            sellerStatsSchema.safeParse({
                chart_data: { data: [100, 200] },
                pending_commission: 0,
                approved_commission: 50,
            }).success
        ).toBe(true);
    });

    it("rejects empty or incomplete seller stats", () => {
        expect(sellerStatsSchema.safeParse({}).success).toBe(false);
        expect(
            sellerStatsSchema.safeParse({ ...completeStats, pending_commission: undefined })
                .success
        ).toBe(false);
        expect(
            sellerStatsSchema.safeParse({
                pending_commission: 0,
                paid_commission: 0,
            }).success
        ).toBe(false);
        expect(
            sellerStatsSchema.safeParse({
                month_sales: 1000,
                pending_commission: 0,
            }).success
        ).toBe(false);
        expect(
            sellerStatsSchema.safeParse({
                chart_data: {},
                pending_commission: 0,
                paid_commission: 0,
            }).success
        ).toBe(false);
    });

    it("rejects invalid seller stats field types", () => {
        expect(
            sellerStatsSchema.safeParse({ ...completeStats, month_sales: { value: 1 } })
                .success
        ).toBe(false);
        expect(
            sellerStatsSchema.safeParse({ ...completeStats, chart_data: { data: [{ value: 1 }] } })
                .success
        ).toBe(false);
        expect(
            sellerStatsSchema.safeParse({ ...completeStats, pending_commission_count: true })
                .success
        ).toBe(false);
    });
});

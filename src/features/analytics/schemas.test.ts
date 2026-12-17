import { describe, expect, it } from "vitest";
import {
    analyticsOverviewSchema,
    distributionSchema,
    incomeMixSchema,
    performanceListSchema,
    sellerPerformanceListSchema,
} from "./schemas";

describe("analytics response schemas", () => {
    it("accepts a valid overview and preserves extra fields", () => {
        const parsed = analyticsOverviewSchema.parse({
            total_revenue: "150000",
            active_contracts: 12,
            reservations_count: 4,
            average_payment: null,
            revenue_trend: [
                { label: "Jan", real: "10", projected: 20, extra_point: "kept" },
            ],
            income_mix: {
                down_payment: 500,
                installments: "700",
                late_interest: null,
                other: 100,
                extra_bucket: 9,
            },
            extra_top_level: "kept",
        });

        expect(parsed.total_revenue).toBe("150000");
        expect(parsed.extra_top_level).toBe("kept");
        expect(parsed.revenue_trend?.[0]?.extra_point).toBe("kept");
        expect(parsed.income_mix?.extra_bucket).toBe(9);
    });

    it("rejects empty or incomplete overview payloads", () => {
        expect(analyticsOverviewSchema.safeParse({}).success).toBe(false);
        const complete = {
            total_revenue: "150000",
            active_contracts: 12,
            reservations_count: 4,
            average_payment: null,
            revenue_trend: [],
        };
        expect(analyticsOverviewSchema.safeParse(complete).success).toBe(true);
        for (const field of [
            "total_revenue",
            "active_contracts",
            "reservations_count",
            "average_payment",
            "revenue_trend",
        ] as const) {
            expect(
                analyticsOverviewSchema.safeParse({ ...complete, [field]: undefined })
                    .success
            ).toBe(false);
        }
        expect(
            analyticsOverviewSchema.safeParse({ ...complete, total_revenue: { amount: 1 } })
                .success
        ).toBe(false);
        expect(
            analyticsOverviewSchema.safeParse({ ...complete, revenue_trend: "not-an-array" })
                .success
        ).toBe(false);
        expect(
            analyticsOverviewSchema.safeParse({
                ...complete,
                revenue_trend: [{ label: 42, real: "1", projected: "2" }],
            }).success
        ).toBe(false);
    });

    it("rejects incomplete income mix buckets", () => {
        expect(incomeMixSchema.safeParse({}).success).toBe(false);
        expect(
            incomeMixSchema.safeParse({ down_payment: 1, installments: 2, late_interest: 3 })
                .success
        ).toBe(false);
        expect(
            incomeMixSchema.safeParse({
                down_payment: 1,
                installments: 2,
                late_interest: 3,
                other: null,
            }).success
        ).toBe(true);
    });

    it("accepts a valid distribution and preserves extra fields", () => {
        const parsed = distributionSchema.parse({
            total_lots: 40,
            available: "12",
            reserved: 8,
            financed: 10,
            fully_paid: 10,
            projects: [
                {
                    project_id: 3,
                    project_name: "Residencial",
                    available: 12,
                    reserved: 8,
                    financed: 10,
                    fully_paid: 10,
                    total: 40,
                    extra_project_field: true,
                },
            ],
            extra_distribution_field: "kept",
        });

        expect(parsed.projects?.[0]?.extra_project_field).toBe(true);
        expect(parsed.extra_distribution_field).toBe("kept");
    });

    it("rejects empty or incomplete distribution payloads", () => {
        expect(distributionSchema.safeParse({}).success).toBe(false);
        const complete = {
            total_lots: 40,
            available: 12,
            reserved: 8,
            financed: 10,
            fully_paid: 10,
        };
        for (const field of [
            "total_lots",
            "available",
            "reserved",
            "financed",
            "fully_paid",
        ] as const) {
            expect(
                distributionSchema.safeParse({ ...complete, [field]: undefined })
                    .success
            ).toBe(false);
        }
        expect(
            distributionSchema.safeParse({
                ...complete,
                projects: [{ project_id: 3, project_name: "Residencial", total: 40 }],
            }).success
        ).toBe(false);
        expect(
            distributionSchema.safeParse({
                ...complete,
                projects: [
                    {
                        project_id: 3,
                        project_name: "Residencial",
                        available: 12,
                        reserved: 8,
                        financed: 10,
                        fully_paid: 10,
                        total: [],
                    },
                ],
            }).success
        ).toBe(false);
        expect(
            distributionSchema.safeParse({ ...complete, projects: "not-an-array" })
                .success
        ).toBe(false);
    });

    it("accepts valid performance rows with extra fields", () => {
        const parsed = performanceListSchema.parse([
            {
                project_id: "7",
                project_name: "Altos",
                growth_percentage: "12.5",
                has_previous_period: true,
                current_amount: 100,
                previous_amount: null,
                extra_row_field: "kept",
            },
        ]);

        expect(parsed[0]?.extra_row_field).toBe("kept");
    });

    it("rejects empty or incomplete performance rows", () => {
        expect(performanceListSchema.safeParse([{}]).success).toBe(false);
        expect(
            performanceListSchema.safeParse([
                {
                    project_id: 1,
                    project_name: "Altos",
                    growth_percentage: 1,
                    current_amount: 100,
                },
            ]).success
        ).toBe(true);
        expect(
            performanceListSchema.safeParse([
                {
                    project_id: 1,
                    project_name: "Altos",
                    growth_percentage: 1,
                },
            ]).success
        ).toBe(false);
        expect(
            performanceListSchema.safeParse([
                {
                    project_id: 1,
                    project_name: "Altos",
                    growth_percentage: 1,
                    current_amount: 100,
                    has_previous_period: "yes",
                },
            ]).success
        ).toBe(false);
        expect(performanceListSchema.safeParse({ rows: [] }).success).toBe(false);
    });

    it("accepts valid seller rows with extra fields", () => {
        const parsed = sellerPerformanceListSchema.parse([
            {
                seller_id: 7,
                seller_name: "Ana",
                total_sales: "900",
                active_contracts: 4,
                extra_seller_field: "kept",
            },
        ]);

        expect(parsed[0]?.extra_seller_field).toBe("kept");
    });

    it("rejects empty or incomplete seller rows", () => {
        expect(sellerPerformanceListSchema.safeParse([{}]).success).toBe(false);
        expect(
            sellerPerformanceListSchema.safeParse([{ seller_id: 7 }]).success
        ).toBe(false);
        expect(
            sellerPerformanceListSchema.safeParse([
                { seller_id: 7, seller_name: "Ana", total_sales: "900" },
            ]).success
        ).toBe(false);
        expect(
            sellerPerformanceListSchema.safeParse([
                { seller_id: { id: 7 }, seller_name: "Ana" },
            ]).success
        ).toBe(false);
    });
});

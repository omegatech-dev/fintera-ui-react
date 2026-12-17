import { describe, expect, it } from "vitest";
import {
    paymentListResponseSchema,
    paymentMutationResponseSchema,
    paymentSchema,
    paymentStatsBlockSchema,
    paymentStatsSchema,
    moraAgingSchema,
    moraBucketSchema,
    moraTopClientsSchema,
} from "./schemas";

const payment = {
    id: 11,
    amount: "95000",
    status: "pending",
    payment_type: "installment",
    due_date: "2026-12-01T00:00:00Z",
    description: "Cuota 1",
    applicant_name: "Cliente Demo",
    has_receipt: true,
    contract: {
        status: "approved",
        guid: "contract-guid",
        currency: "HNL",
        lot: {
            name: "Lote 4",
            project: { name: "Altos" },
            extra_lot_field: "kept",
        },
        extra_contract_field: "kept",
    },
    extra_payment_field: "kept",
};

const pagination = {
    page: 2,
    per_page: "20",
    total: 41,
    extra_pagination_field: "kept",
};

describe("payments response schemas", () => {
    it("accepts a valid payment list and preserves extra fields", () => {
        const parsed = paymentListResponseSchema.parse({
            payments: [payment],
            pagination,
            extra_list_field: "kept",
        });

        expect(parsed.payments?.[0]?.extra_payment_field).toBe("kept");
        expect(parsed.payments?.[0]?.contract?.extra_contract_field).toBe("kept");
        expect(parsed.payments?.[0]?.contract?.lot?.extra_lot_field).toBe("kept");
        expect(parsed.pagination?.extra_pagination_field).toBe("kept");
        expect(parsed.extra_list_field).toBe("kept");
    });

    it("accepts the exported data envelope with pagination", () => {
        expect(
            paymentListResponseSchema.safeParse({
                data: [payment],
                pagination: { count: 1 },
            }).success
        ).toBe(true);
    });

    it("rejects empty or incomplete payment list payloads", () => {
        expect(paymentListResponseSchema.safeParse({}).success).toBe(false);
        expect(
            paymentListResponseSchema.safeParse({ payments: [] }).success
        ).toBe(false);
        expect(
            paymentListResponseSchema.safeParse({ pagination }).success
        ).toBe(false);
        expect(
            paymentListResponseSchema.safeParse({
                payments: [payment],
                pagination: {},
            }).success
        ).toBe(false);
        expect(
            paymentListResponseSchema.safeParse({
                payments: [{ ...payment, amount: { value: 10 } }],
                pagination,
            }).success
        ).toBe(false);
        expect(
            paymentListResponseSchema.safeParse({
                payments: [{ ...payment, has_receipt: "yes" }],
                pagination,
            }).success
        ).toBe(false);
    });

    it("rejects invalid payment rows and requires every relied-upon field", () => {
        expect(paymentSchema.safeParse({ amount: 100 }).success).toBe(false);
        expect(paymentSchema.safeParse({}).success).toBe(false);
        expect(paymentSchema.safeParse(payment).success).toBe(true);
        for (const field of [
            "id",
            "amount",
            "status",
            "payment_type",
            "due_date",
            "description",
            "applicant_name",
        ] as const) {
            expect(
                paymentSchema.safeParse({ ...payment, [field]: undefined }).success
            ).toBe(false);
        }
        expect(
            paymentSchema.safeParse({ ...payment, contract: { guid: "c-1" } })
                .success
        ).toBe(false);
        expect(
            paymentSchema.safeParse({ ...payment, contract: { status: "approved", lot: {} } })
                .success
        ).toBe(false);
        expect(
            paymentSchema.safeParse({
                ...payment,
                contract: {
                    status: "approved",
                    applicant_user: {},
                },
            }).success
        ).toBe(false);
    });

    it("accepts a valid payment mutation response and preserves extras", () => {
        const parsed = paymentMutationResponseSchema.parse({
            success: true,
            message: "Payment approved",
            payment: { ...payment, id: "11", amount: 100, extra_payment_field: "kept" },
            extra_mutation_field: "kept",
        });

        expect(parsed.success).toBe(true);
        expect(parsed.payment?.extra_payment_field).toBe("kept");
        expect(parsed.extra_mutation_field).toBe("kept");
    });

    it("rejects invalid payment mutation responses", () => {
        expect(
            paymentMutationResponseSchema.safeParse({ success: "yes" }).success
        ).toBe(false);
        expect(
            paymentMutationResponseSchema.safeParse({ payment: { amount: 1 } })
                .success
        ).toBe(false);
    });

    it("accepts valid payment stats and preserves extra fields", () => {
        const parsed = paymentStatsSchema.parse({
            pending_this_month: "1200",
            collected_this_month: 800,
            total_overdue: null,
            overdue: {
                aging: {
                    days_30: {
                        amount: "100",
                        installments: 2,
                        clients: 1,
                        extra_bucket_field: "kept",
                    },
                    days_60: { amount: 0, installments: 0, clients: 0 },
                    days_90_plus: { amount: 0, installments: 0, clients: 0 },
                    extra_aging_field: "kept",
                },
                previous_month_total: "100",
                top_clients: { count: 3, share: "25" },
                extra_block_field: "kept",
            },
            extra_stats_field: "kept",
        });

        expect(parsed.overdue?.aging?.days_30?.extra_bucket_field).toBe("kept");
        expect(parsed.overdue?.aging?.extra_aging_field).toBe("kept");
        expect(parsed.overdue?.extra_block_field).toBe("kept");
        expect(parsed.extra_stats_field).toBe("kept");
    });

    it("rejects empty or incomplete payment stats", () => {
        expect(paymentStatsSchema.safeParse({}).success).toBe(false);
        for (const field of [
            "pending_this_month",
            "collected_this_month",
            "total_overdue",
        ] as const) {
            expect(
                paymentStatsSchema.safeParse({
                    pending_this_month: 0,
                    collected_this_month: 0,
                    total_overdue: 0,
                    [field]: undefined,
                }).success
            ).toBe(false);
        }
        expect(
            paymentStatsSchema.safeParse({ paid_count: { total: 1 } }).success
        ).toBe(false);
        expect(
            paymentStatsSchema.safeParse({
                pending_this_month: 0,
                collected_this_month: 0,
                total_overdue: 0,
                overdue: {},
            }).success
        ).toBe(false);
        expect(
            paymentStatsSchema.safeParse({
                pending_this_month: 0,
                collected_this_month: 0,
                total_overdue: 0,
                overdue: { aging: "not-an-object", previous_month_total: 0, top_clients: null },
            }).success
        ).toBe(false);
        expect(
            paymentStatsSchema.safeParse({
                pending_this_month: 0,
                collected_this_month: 0,
                total_overdue: 0,
                overdue: {
                    aging: {
                        days_30: { amount: 100, installments: 1, clients: 1 },
                        days_60: { amount: 0, installments: 0, clients: 0 },
                        days_90_plus: { amount: 0, installments: 0, clients: 0 },
                    },
                    previous_month_total: 0,
                    top_clients: { count: 1, share: 0 },
                },
            }).success
        ).toBe(true);
    });

    it("requires complete overdue buckets, aging buckets and top clients", () => {
        expect(paymentStatsBlockSchema.safeParse({}).success).toBe(false);
        expect(moraBucketSchema.safeParse({}).success).toBe(false);
        expect(
            moraBucketSchema.safeParse({ amount: 1, installments: 1 }).success
        ).toBe(false);
        expect(moraAgingSchema.safeParse({}).success).toBe(false);
        expect(
            moraAgingSchema.safeParse({
                days_30: { amount: 1, installments: 1, clients: 1 },
            }).success
        ).toBe(false);
        expect(moraTopClientsSchema.safeParse({}).success).toBe(false);
        expect(moraTopClientsSchema.safeParse({ count: 1 }).success).toBe(false);
        expect(
            moraBucketSchema.safeParse({
                amount: 1,
                installments: 1,
                clients: 1,
                previous_amount: null,
            }).success
        ).toBe(true);
    });
});

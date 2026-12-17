import { z } from "zod";
import { isNumericLikeString } from "@/shared/utils/text";

const numericLike = z.union([
    z.number(),
    z.string().refine(isNumericLikeString),
]);
const nullableNumeric = numericLike.nullable();
const nullableString = z.string().nullable();

const paymentContractLotSchema = z.looseObject({
    name: nullableString,
    project: z
        .looseObject({
            name: nullableString,
        })
        .nullable()
        .optional(),
});

const paymentContractApplicantSchema = z.looseObject({
    full_name: nullableString,
});

const paymentContractSchema = z.looseObject({
    status: nullableString,
    guid: nullableString.optional(),
    currency: nullableString.optional(),
    lot: paymentContractLotSchema.nullable().optional(),
    applicant_user: paymentContractApplicantSchema.nullable().optional(),
});

export const paymentSchema = z.looseObject({
    id: z.union([z.string(), z.number()]),
    amount: nullableNumeric,
    status: nullableString,
    payment_type: nullableString,
    due_date: nullableString,
    description: nullableString,
    applicant_name: nullableString,
    interest_amount: nullableNumeric.optional(),
    paid_amount: nullableNumeric.optional(),
    declared_amount: nullableNumeric.optional(),
    payment_date: nullableString.optional(),
    contract_status: nullableString.optional(),
    has_receipt: z.boolean().optional(),
    document_url: nullableString.optional(),
    project_name: nullableString.optional(),
    lot_name: nullableString.optional(),
    contract_guid: nullableString.optional(),
    contract: paymentContractSchema.nullable().optional(),
    guid: nullableString.optional(),
    authorization_number: nullableString.optional(),
    payer_account_name: nullableString.optional(),
    payment_method: nullableString.optional(),
    collection_note: nullableString.optional(),
    bank_name: nullableString.optional(),
    approved_at: nullableString.optional(),
    approver: nullableString.optional(),
    approved_by_name: nullableString.optional(),
    rejection_reason: nullableString.optional(),
    rejection_reason_notes: nullableString.optional(),
    rejection_note: nullableString.optional(),
});

const paymentPaginationSchema = z
    .looseObject({
        page: numericLike.optional(),
        per_page: numericLike.optional(),
        total: numericLike.optional(),
        count: numericLike.optional(),
        total_pages: numericLike.optional(),
        pages: numericLike.optional(),
    })
    .refine(
        (pagination) =>
            pagination.total !== undefined || pagination.count !== undefined,
        { message: "Expected payment pagination totals" }
    );

export const paymentListResponseSchema = z
    .looseObject({
        payments: z.array(paymentSchema).optional(),
        data: z.array(paymentSchema).optional(),
        pagination: paymentPaginationSchema.optional(),
    })
    .refine(
        (response) =>
            response.payments !== undefined || response.data !== undefined,
        { message: "Expected a payments list" }
    )
    .refine((response) => response.pagination !== undefined, {
        message: "Expected payment pagination",
    });

export const paymentMutationResponseSchema = z.looseObject({
    success: z.boolean().optional(),
    message: z.string().optional(),
    payment: paymentSchema.optional(),
});

export const moraBucketSchema = z.looseObject({
    amount: nullableNumeric,
    installments: nullableNumeric,
    clients: nullableNumeric,
    previous_amount: nullableNumeric.optional(),
});

export const moraAgingSchema = z.looseObject({
    days_30: moraBucketSchema.nullable(),
    days_60: moraBucketSchema.nullable(),
    days_90_plus: moraBucketSchema.nullable(),
});

export const moraTopClientsSchema = z.looseObject({
    count: nullableNumeric,
    share: nullableNumeric,
});

export const paymentStatsBlockSchema = z
    .looseObject({
        aging: moraAgingSchema.nullable().optional(),
        previous_month_total: nullableNumeric.optional(),
        top_clients: moraTopClientsSchema.nullable().optional(),
    })
    .refine(
        (block) =>
            block.aging !== undefined &&
            block.previous_month_total !== undefined &&
            block.top_clients !== undefined,
        { message: "Expected the overdue stats block" }
    );

export const paymentStatsSchema = z
    .looseObject({
        pending_this_month: nullableNumeric.optional(),
        collected_this_month: nullableNumeric.optional(),
        total_overdue: nullableNumeric.optional(),
        overdue_count: nullableNumeric.optional(),
        overdue_clients: nullableNumeric.optional(),
        total_count: nullableNumeric.optional(),
        pending_count: nullableNumeric.optional(),
        paid_count: nullableNumeric.optional(),
        overdue: paymentStatsBlockSchema.nullable().optional(),
    })
    .refine(
        (stats) =>
            stats.pending_this_month !== undefined &&
            stats.collected_this_month !== undefined &&
            stats.total_overdue !== undefined,
        { message: "Expected the payment statistics totals" }
    );

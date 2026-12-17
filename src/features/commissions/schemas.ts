import { z } from "zod";
import { isNumericLikeString } from "@/shared/utils/text";

const numericLike = z.union([
    z.number(),
    z.string().refine(isNumericLikeString),
]);
const nullableNumeric = numericLike.nullable();
const nullableString = z.string().nullable();
const nullableId = z.union([z.string(), z.number()]).nullable();

export const paginationSchema = z.looseObject({
    page: z.number(),
    per_page: z.number(),
    total: z.number(),
    total_pages: z.number(),
});

const payoutApplicationSchema = z.looseObject({
    id: nullableId.optional(),
    credit_id: nullableId.optional(),
    applied_contract_id: nullableId.optional(),
    applied_contract_guid: nullableString.optional(),
    amount: nullableNumeric,
});

export const payoutResultSchema = z.looseObject({
    commission: nullableNumeric,
    applied_total: nullableNumeric,
    net_cash: nullableNumeric,
    remaining_credit: nullableNumeric,
    applications: z.array(payoutApplicationSchema).optional(),
});

export const payoutPreviewSchema = z.looseObject({
    commission: z.number(),
    applicable: nullableNumeric,
    net_cash: nullableNumeric,
    remaining_credit: nullableNumeric,
    enabled: z.boolean().optional(),
    applications: z.array(payoutApplicationSchema).optional(),
});

export const markPaidResponseSchema = z.looseObject({
    payout: payoutResultSchema,
});

export const commissionTotalsSchema = z.looseObject({
    commission: numericLike,
    amount: numericLike,
    paid: numericLike,
    pending: numericLike,
    paid_count: numericLike,
    average_rate: numericLike,
    net_pending: numericLike,
});

export const commissionSellerSummarySchema = z.looseObject({
    id: z.union([z.string(), z.number()]),
    name: z.string(),
});

export const commissionRowSchema = z.looseObject({
    contract_id: nullableId,
    contract_guid: nullableString,
    seller: nullableString,
    client_name: nullableString,
    project: nullableString,
    lot: nullableString,
    amount: nullableNumeric,
    commission: nullableNumeric,
    date: nullableString,
    commission_paid_at: nullableString,
    is_historical: z.boolean().optional(),
    commission_rate: nullableNumeric.optional(),
    rate: nullableNumeric.optional(),
    commission_percentage: nullableNumeric.optional(),
    credit_applied: nullableNumeric.optional(),
    contract_status: nullableString.optional(),
    historical_sale_id: nullableId.optional(),
    score: nullableNumeric.optional(),
    acceptance_score: nullableNumeric.optional(),
    seller_score: nullableNumeric.optional(),
    score_metrics: z.record(z.string(), z.unknown()).optional(),
    acceptance_metrics: z.record(z.string(), z.unknown()).optional(),
});

export const commissionsReportSchema = z.looseObject({
    commissions: z.array(commissionRowSchema),
    totals: commissionTotalsSchema,
    pagination: paginationSchema,
    sellers: z.array(commissionSellerSummarySchema).optional(),
    credits: z.unknown().optional(),
    credits_pagination: paginationSchema.optional(),
    seller_balance: nullableNumeric.optional(),
    pending_credits: nullableNumeric.optional(),
});

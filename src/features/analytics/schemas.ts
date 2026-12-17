import { z } from "zod";
import { isNumericLikeString } from "@/shared/utils/text";

const numericLike = z.union([
    z.number(),
    z.string().refine(isNumericLikeString),
]);
const nullableNumeric = numericLike.nullable();
const nullableId = z.union([z.string(), z.number()]).nullable();

export const revenueTrendPointSchema = z.looseObject({
    label: z.string(),
    real: numericLike,
    projected: numericLike,
});

export const incomeMixSchema = z.looseObject({
    down_payment: nullableNumeric,
    installments: nullableNumeric,
    late_interest: nullableNumeric,
    other: nullableNumeric,
});

export const analyticsOverviewSchema = z.looseObject({
    total_revenue: nullableNumeric,
    active_contracts: nullableNumeric,
    reservations_count: nullableNumeric,
    average_payment: nullableNumeric,
    revenue_trend: z.array(revenueTrendPointSchema).nullable(),
    income_mix: incomeMixSchema.nullable().optional(),
});

export const performanceRowSchema = z.looseObject({
    project_id: nullableId,
    project_name: z.string().nullable(),
    growth_percentage: nullableNumeric,
    current_amount: nullableNumeric,
    has_previous_period: z.boolean().nullable().optional(),
    previous_amount: nullableNumeric.optional(),
});

export const distributionProjectSchema = z
    .looseObject({
        project_id: nullableId.optional(),
        project_name: z.string().nullable().optional(),
        available: nullableNumeric,
        reserved: nullableNumeric,
        financed: nullableNumeric,
        fully_paid: nullableNumeric,
        total: nullableNumeric,
        project_count: nullableNumeric.optional(),
    })
    .refine(
        (project) =>
            (project.project_id !== undefined || project.project_count !== undefined) &&
            (project.project_name !== undefined || project.project_count !== undefined),
        { message: "Expected a project id and name" }
    );

export const distributionSchema = z.looseObject({
    total_lots: nullableNumeric,
    available: nullableNumeric,
    reserved: nullableNumeric,
    financed: nullableNumeric,
    fully_paid: nullableNumeric,
    projects: z.array(distributionProjectSchema).nullable().optional(),
});

export const sellerPerformanceRowSchema = z.looseObject({
    seller_id: z.union([z.string(), z.number()]),
    seller_name: z.string(),
    total_sales: nullableNumeric,
    active_contracts: nullableNumeric,
});

export const performanceListSchema = z.array(performanceRowSchema);
export const sellerPerformanceListSchema = z.array(sellerPerformanceRowSchema);

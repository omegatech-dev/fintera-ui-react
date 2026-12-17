import { z } from "zod";
import { isNumericLikeString } from "@/shared/utils/text";

const numericLike = z.union([
    z.number(),
    z.string().refine(isNumericLikeString),
]);
const nullableNumeric = numericLike.nullable();

export const sellerStatsSchema = z
    .looseObject({
        month_sales: nullableNumeric.optional(),
        sales_this_month: nullableNumeric.optional(),
        current_month_sales: nullableNumeric.optional(),
        previous_month_sales: nullableNumeric.optional(),
        sales_previous_month: nullableNumeric.optional(),
        chart_data: z
            .looseObject({
                data: z.array(numericLike),
            })
            .nullable()
            .optional(),
        new_clients_this_month: nullableNumeric.optional(),
        active_leads: nullableNumeric.optional(),
        pending_commission: nullableNumeric,
        paid_commission: nullableNumeric.optional(),
        approved_commission: nullableNumeric.optional(),
        month_paid_commission: nullableNumeric.optional(),
        paid_this_month: nullableNumeric.optional(),
        month_commission: nullableNumeric.optional(),
        commission_this_month: nullableNumeric.optional(),
        accumulated_commission: nullableNumeric.optional(),
        total_commission_year: nullableNumeric.optional(),
        year_commission: nullableNumeric.optional(),
        pending_commission_count: nullableNumeric.optional(),
        commission_approvals_pending: nullableNumeric.optional(),
    })
    .refine(
        (stats) =>
            stats.month_sales !== undefined ||
            stats.sales_this_month !== undefined ||
            stats.current_month_sales !== undefined ||
            Array.isArray(stats.chart_data?.data),
        { message: "Expected seller sales statistics" }
    )
    .refine(
        (stats) =>
            stats.paid_commission !== undefined ||
            stats.approved_commission !== undefined ||
            stats.month_paid_commission !== undefined ||
            stats.paid_this_month !== undefined,
        { message: "Expected seller paid commission statistics" }
    );

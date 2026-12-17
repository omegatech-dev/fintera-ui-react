import { z } from "zod";

const idSchema = z.union([z.string(), z.number()]);
const numericLike = z.union([z.number(), z.string()]);
const nullableNumeric = numericLike.nullable().optional();
const nullableString = z.string().nullable().optional();
const nullableId = idSchema.nullable().optional();

const paginationSchema = z.looseObject({
    page: nullableNumeric,
    per_page: nullableNumeric,
    total: nullableNumeric,
    total_pages: nullableNumeric,
    count: nullableNumeric,
    pages: nullableNumeric,
});

const scoreMetricsSchema = z.looseObject({
    accepted_count: nullableNumeric,
    expired_count: nullableNumeric,
    window_days: nullableNumeric,
});

const userShape = {
    id: idSchema.optional(),
    ID: idSchema.optional(),
    identity: nullableString,
    email: nullableString,
    full_name: nullableString,
    name: nullableString,
    role: nullableString,
    status: nullableString,
    is_active: z.boolean().nullable().optional(),
    phone: nullableString,
    address: nullableString,
    rtn: nullableString,
    locale: nullableString,
    created_at: nullableString,
    updated_at: nullableString,
    confirmed_at: nullableString,
    last_sign_in_at: nullableString,
    last_login_at: nullableString,
    last_access_at: nullableString,
    last_seen_at: nullableString,
    client_count: nullableNumeric,
    clients_count: nullableNumeric,
    total_clients: nullableNumeric,
    clients: z.array(z.unknown()).nullable().optional(),
    contracts: z.array(z.unknown()).nullable().optional(),
    historical_client: z.boolean().nullable().optional(),
    email_notifications: z.boolean().optional(),
    must_change_password: z.boolean().optional(),
    credit_score: nullableNumeric,
    score: nullableNumeric,
    score_level: nullableString,
    score_override: nullableNumeric,
    score_override_reason: nullableString,
    score_override_by: nullableId,
    score_override_at: nullableString,
    score_metrics: scoreMetricsSchema.nullable().optional(),
    profile_picture: nullableString,
    profile_picture_thumb: nullableString,
    referral_guid: nullableString,
    commission_rate_override: nullableNumeric,
    created_by: nullableId,
    creator: nullableString,
    creator_id: nullableId,
    creator_name: nullableString,
    creator_role: nullableString,
    seller: nullableString,
    seller_id: nullableId,
    seller_name: nullableString,
    note: nullableString,
};

const userCoreFields = ["id", "full_name", "email", "role", "status"] as const;

export const userSchema = z.looseObject(userShape).superRefine((value, ctx) => {
    for (const field of userCoreFields) {
        if (value[field] === undefined) {
            ctx.addIssue({
                code: "custom",
                message: `Expected user.${field}`,
                path: [field],
            });
        }
    }
});

export type User = z.infer<typeof userSchema>;

export const userStatsSchema = z.looseObject({
    total: numericLike.nullable(),
    admin: numericLike.nullable(),
    collaborator: nullableNumeric,
    seller: numericLike.nullable(),
    user: numericLike.nullable(),
    historical: numericLike.nullable(),
});

export type UserStats = z.infer<typeof userStatsSchema>;

export const userListResponseSchema = z
    .looseObject({
        users: z.array(userSchema).optional(),
        items: z.array(userSchema).optional(),
        data: z.array(userSchema).optional(),
        total: nullableNumeric,
        total_count: nullableNumeric,
        pagination: paginationSchema.nullable().optional(),
        meta: z
            .looseObject({
                pagination: paginationSchema.nullable().optional(),
            })
            .nullable()
            .optional(),
    })
    .refine(
        (value) =>
            value.users !== undefined ||
            value.items !== undefined ||
            value.data !== undefined,
        { message: "Expected a users list", path: ["users"] }
    );

export type UserListResponse = z.infer<typeof userListResponseSchema>;

// User detail/mutation endpoints wrap the user in `{ user, message }`; older
// deployments also answered with the user at the root or under `data`.
export const userResponseSchema = z
    .looseObject({
        ...userShape,
        user: userSchema.optional(),
        data: userSchema.optional(),
        message: z.string().optional(),
    })
    .superRefine((value, ctx) => {
        if (value.user !== undefined || value.data !== undefined) return;
        const requiredFields = ["id", "full_name", "email", "role", "status"] as const;
        if (value.id === undefined) {
            ctx.addIssue({
                code: "custom",
                message: "Expected a user payload or a wrapped user",
                path: ["user"],
            });
            return;
        }
        for (const field of requiredFields) {
            if (value[field] === undefined) {
                ctx.addIssue({
                    code: "custom",
                    message: `Expected user.${field}`,
                    path: [field],
                });
            }
        }
    });

export const messageResponseSchema = z
    .looseObject({
        message: z.string().optional(),
    })
    .refine((value) => value.message !== undefined, {
        message: "Expected a message",
        path: ["message"],
    });

export const verifyRecoveryCodeResponseSchema = z.looseObject({
    valid: z.boolean(),
    error: nullableString,
});

export const userSummarySchema = z.looseObject({
    balance: numericLike.nullable(),
    totalDue: nullableNumeric,
    totalFees: nullableNumeric,
    currency: z.string().nullable(),
});

const userContractSchema = z.looseObject({
    id: idSchema,
    contract_id: idSchema.optional(),
    guid: z.string().nullable(),
    lot_name: z.string().nullable(),
    project_name: nullableString,
    status: z.string().nullable(),
});

export const userContractsResponseSchema = z.looseObject({
    contracts: z.array(userContractSchema),
});

const portfolioContractSchema = z.looseObject({
    id: idSchema,
    guid: nullableString,
    lot_name: z.string().nullable(),
    project_name: z.string().nullable(),
    status: nullableString,
});

const portfolioReservedLotSchema = z.looseObject({
    contract_id: idSchema.optional(),
    lot_name: z.string().nullable(),
    project_name: z.string().nullable(),
});

const portfolioClientSchema = z.looseObject({
    id: idSchema,
    full_name: z.string().nullable(),
    email: z.string().nullable(),
    phone: nullableString,
    identity: nullableString,
    status: nullableString,
    historical_client: z.boolean().nullable().optional(),
    created_at: nullableString,
    creator_id: nullableId,
    creator_name: nullableString,
    creator_role: nullableString,
    contracts: z.array(portfolioContractSchema),
    reserved_lot: portfolioReservedLotSchema.nullable().optional(),
    state: z.string().nullable(),
});

const portfolioSummarySchema = z.looseObject({
    clients: numericLike.nullable(),
    contracts: numericLike.nullable(),
    in_reservation: numericLike.nullable(),
    prospects: numericLike.nullable(),
});

const portfolioSellerSchema = z.looseObject({
    id: idSchema,
    full_name: z.string().nullable(),
});

const portfolioRootShape = {
    clients: z.array(portfolioClientSchema).optional(),
    summary: portfolioSummarySchema.nullable().optional(),
    seller: portfolioSellerSchema.nullable().optional(),
    pagination: paginationSchema.nullable().optional(),
};

const portfolioRootSchema = z.looseObject(portfolioRootShape);

// The portfolio normalizer accepts both the current root payload and an older
// `{ data: ... }` envelope.
export const clientsPortfolioResponseSchema = z
    .looseObject({
        ...portfolioRootShape,
        data: portfolioRootSchema.optional(),
    })
    .refine(
        (value) =>
            value.clients !== undefined ||
            (value.data !== undefined && value.data.clients !== undefined),
        { message: "Expected a clients portfolio list", path: ["clients"] }
    );

export const reassignClientsResponseSchema = z.looseObject({
    reassigned: numericLike.nullable(),
    remaining: numericLike.nullable(),
    message: z.string().optional(),
});

const paymentContractSchema = z.looseObject({
    guid: nullableString,
    currency: nullableString,
    status: nullableString,
    lot: z
        .looseObject({
            name: nullableString,
            project: z
                .looseObject({ name: nullableString })
                .nullable()
                .optional(),
        })
        .nullable()
        .optional(),
});

const userPaymentSchema = z.looseObject({
    id: idSchema,
    contract_id: idSchema.optional(),
    amount: numericLike.nullable(),
    interest_amount: numericLike.nullable(),
    paid_amount: numericLike.nullable(),
    due_date: z.string().nullable(),
    status: z.string().nullable(),
    payment_type: nullableString,
    description: nullableString,
    project_name: nullableString,
    lot_name: nullableString,
    is_overpayment: z.boolean().nullable().optional(),
    contract: paymentContractSchema.nullable().optional(),
    rejection_reason: nullableString,
    rejection_reason_notes: nullableString,
    rejection_note: nullableString,
    reason: nullableString,
});

// The financing summary handles both the current `{ payments }` envelope and a
// bare payments array.
export const userPaymentsResponseSchema = z.union([
    z.looseObject({ payments: z.array(userPaymentSchema) }),
    z.array(userPaymentSchema),
]);

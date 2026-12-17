import { z } from "zod";

/**
 * Runtime contracts for the JSON responses consumed by `contracts/api.ts`.
 * Object schemas are loose so the backend can add fields without breaking the
 * client. Dates, ids and money accept the shapes the UI already tolerates
 * (numeric strings, nullable values) while invalid types are rejected.
 */

const idSchema = z.union([z.string(), z.number()]);
const numericSchema = z.union([z.number(), z.string()]);
const nullableIdSchema = idSchema.nullable().optional();
const nullableNumericSchema = numericSchema.nullable().optional();
const nullableStringSchema = z.string().nullable().optional();

const paymentScheduleRowSchema = z
    .looseObject({
    id: idSchema.optional(),
    payment_id: idSchema.optional(),
    number: z.number().optional(),
    installment_number: z.number().optional(),
    step: z.number().optional(),
    index: z.number().optional(),
    type: z.string().optional(),
    payment_type: z.string().optional(),
    description: nullableStringSchema,
    concept: nullableStringSchema,
    due_date: nullableStringSchema,
    payment_date: nullableStringSchema,
    paid_at: nullableStringSchema,
    approved_at: nullableStringSchema,
    value: nullableNumericSchema,
    payment_amount: nullableNumericSchema,
    amount: nullableNumericSchema,
    total_amount: nullableNumericSchema,
    principal_amount: nullableNumericSchema,
    interest_amount: nullableNumericSchema,
    moratory_interest: nullableNumericSchema,
    late_fee: nullableNumericSchema,
    paid_amount: nullableNumericSchema,
    balance: nullableNumericSchema,
    remaining_amount: nullableNumericSchema,
    status: nullableStringSchema,
    has_receipt: z.boolean().optional(),
    receipt_url: nullableStringSchema,
    is_pdf: z.boolean().optional(),
    authorization_number: nullableStringSchema,
    payer_account_name: nullableStringSchema,
    applied_at: nullableStringSchema,
    days_late: z.number().optional(),
    created_at: nullableStringSchema,
    })
    .superRefine((value, ctx) => {
        if (value.id === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected payment id", path: ["id"] });
        }
        if (value.status === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected payment status", path: ["status"] });
        }
        if (value.due_date === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected payment due_date", path: ["due_date"] });
        }
        const amountFields = ["amount", "value", "payment_amount", "total_amount"] as const;
        if (amountFields.every((field) => value[field] === undefined)) {
            ctx.addIssue({ code: "custom", message: "Expected a payment amount", path: ["amount"] });
        }
        if (value.payment_type === undefined && value.type === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected a payment type", path: ["payment_type"] });
        }
    });

const ledgerEntrySchema = z
    .looseObject({
    id: idSchema.optional(),
    entry_type: z.string().optional(),
    entry_date: nullableStringSchema,
    date: nullableStringSchema,
    amount: nullableNumericSchema,
    description: nullableStringSchema,
    reference: nullableStringSchema,
    running_balance: z.number().optional(),
    created_at: nullableStringSchema,
    })
    .superRefine((value, ctx) => {
        if (value.id === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected ledger entry id", path: ["id"] });
        }
        if (value.entry_type === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected ledger entry_type", path: ["entry_type"] });
        }
        if (value.amount === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected ledger amount", path: ["amount"] });
        }
        if (value.entry_date === undefined && value.date === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected ledger date", path: ["entry_date"] });
        }
    });

const contractDocumentSchema = z.looseObject({
    id: idSchema.optional(),
    name: z.string().optional(),
    title: z.string().optional(),
    document_name: z.string().optional(),
    document_type: z.string().optional(),
    file_name: z.string().optional(),
    url: nullableStringSchema,
    download_url: nullableStringSchema,
    preview_url: nullableStringSchema,
    content_url: nullableStringSchema,
    mime_type: nullableStringSchema,
    size: z.number().nullable().optional(),
    uploaded_at: nullableStringSchema,
    created_at: nullableStringSchema,
    read_only: z.boolean().optional(),
    kind: z.string().optional(),
    status: z.string().optional(),
});

const identityFileSchema = z.looseObject({
    id: idSchema.optional(),
    kind: nullableStringSchema,
    original_filename: nullableStringSchema,
    mime_type: nullableStringSchema,
    size_bytes: z.number().nullable().optional(),
    uploaded_at: nullableStringSchema,
    preview_url: nullableStringSchema,
    download_url: nullableStringSchema,
    created_at: nullableStringSchema,
}).superRefine((value, ctx) => {
    if (value.id === undefined) {
        ctx.addIssue({ code: "custom", message: "Expected identity file id", path: ["id"] });
    }
});

const identitySlotSchema = z
    .looseObject({
        kind: nullableStringSchema,
        source: nullableStringSchema,
        read_only: z.boolean().optional(),
        document: identityFileSchema.nullable().optional(),
    })
    .superRefine((value, ctx) => {
        if (value.kind === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected slot kind", path: ["kind"] });
        }
        if (value.source === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected slot source", path: ["source"] });
        }
        if (value.read_only === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected slot read_only", path: ["read_only"] });
        }
        if (value.document === undefined) {
            ctx.addIssue({ code: "custom", message: "Expected slot document", path: ["document"] });
        }
    });

const identityDocumentsListingSchema = z.looseObject({
    user_id: idSchema.optional(),
    contract_id: nullableIdSchema,
    slots: z.array(identitySlotSchema),
    legacy: z.array(identitySlotSchema).optional(),
});

const contractAssignmentSchema = z
    .looseObject({
        id: idSchema.optional(),
        user_id: idSchema.optional(),
        seller_id: nullableIdSchema,
        name: nullableStringSchema,
        full_name: nullableStringSchema,
        email: nullableStringSchema,
        phone: nullableStringSchema,
        role: nullableStringSchema,
        seller_name: nullableStringSchema,
        status: nullableStringSchema,
        origin: nullableStringSchema,
        assigned_at: nullableStringSchema,
        created_at: nullableStringSchema,
        active: z.boolean().optional(),
    })
    .superRefine((value, ctx) => {
        if (value.id === undefined) {
            ctx.addIssue({
                code: "custom",
                message: "Expected assignment.id",
                path: ["id"],
            });
        }
    });

const contractClientSchema = z.looseObject({
    id: idSchema.optional(),
    user_id: idSchema.optional(),
    name: nullableStringSchema,
    full_name: nullableStringSchema,
    first_name: nullableStringSchema,
    last_name: nullableStringSchema,
    email: nullableStringSchema,
    phone: nullableStringSchema,
    dni: nullableStringSchema,
    rtn: nullableStringSchema,
    identification: nullableStringSchema,
});

const contractLotSchema = z.looseObject({
    id: idSchema.optional(),
    lot_id: idSchema.optional(),
    code: z.union([z.string(), z.number()]).nullable().optional(),
    name: nullableStringSchema,
    status: nullableStringSchema,
    price: nullableNumericSchema,
    area: nullableNumericSchema,
    block: nullableStringSchema,
    project_id: idSchema.optional(),
});

const contractProjectSchema = z.looseObject({
    id: idSchema.optional(),
    name: nullableStringSchema,
    code: nullableStringSchema,
});

const contractBankSchema = z.looseObject({
    id: idSchema.optional(),
    name: nullableStringSchema,
});

const contractCoreFields = [
    "id",
    "guid",
    "project_id",
    "lot_id",
    "status",
    "financing_type",
    "amount",
    "applicant_name",
    "project_name",
    "lot_name",
    "created_at",
    "balance",
] as const;

const requireContractCore = (
    value: Partial<Record<(typeof contractCoreFields)[number], unknown>>,
    ctx: { addIssue: (issue: { code: "custom"; message: string; path: string[] }) => void }
) => {
    for (const field of contractCoreFields) {
        if (value[field] === undefined) {
            ctx.addIssue({
                code: "custom",
                message: `Expected contract.${field}`,
                path: [field],
            });
        }
    }
};

const contractShape = {
    id: idSchema.optional(),
    guid: nullableStringSchema,
    project_id: idSchema.optional(),
    lot_id: idSchema.optional(),
    user_id: idSchema.optional(),
    client_user_id: idSchema.optional(),
    applicant_user_id: idSchema.optional(),
    status: nullableStringSchema,
    state: nullableStringSchema,
    financing_type: nullableStringSchema,
    bank_id: nullableIdSchema,
    bank_name: nullableStringSchema,
    bank: z.union([z.string(), contractBankSchema]).nullable().optional(),
    amount: nullableNumericSchema,
    total_amount: nullableNumericSchema,
    lot_price: nullableNumericSchema,
    negotiated_price: nullableNumericSchema,
    price: nullableNumericSchema,
    reserve_amount: nullableNumericSchema,
    down_payment: nullableNumericSchema,
    prima_percentage: nullableNumericSchema,
    payment_term: nullableNumericSchema,
    term: nullableNumericSchema,
    interest_rate: nullableNumericSchema,
    balance: nullableNumericSchema,
    total_paid: nullableNumericSchema,
    note: nullableStringSchema,
    notes: nullableStringSchema,
    rejection_reason: nullableStringSchema,
    special_conditions: nullableStringSchema,
    max_payment_date: nullableStringSchema,
    applicant_name: nullableStringSchema,
    applicant_identity: nullableStringSchema,
    applicant_phone: nullableStringSchema,
    applicant_email: nullableStringSchema,
    applicant_credit_score: nullableNumericSchema,
    lot_name: nullableStringSchema,
    lot_status: nullableStringSchema,
    lot_area: nullableNumericSchema,
    lot_width: nullableNumericSchema,
    lot_length: nullableNumericSchema,
    lot_measurement_unit: nullableStringSchema,
    lot_address: nullableStringSchema,
    project_name: nullableStringSchema,
    seller_name: nullableStringSchema,
    assignments: z.array(contractAssignmentSchema).nullable().optional(),
    next_payment: paymentScheduleRowSchema.nullable().optional(),
    next_payment_amount: nullableNumericSchema,
    next_payment_date: nullableStringSchema,
    next_due_date: nullableStringSchema,
    created_at: nullableStringSchema,
    updated_at: nullableStringSchema,
    approved_at: nullableStringSchema,
    client: contractClientSchema.nullable().optional(),
    customer: contractClientSchema.nullable().optional(),
    applicant: contractClientSchema.nullable().optional(),
    lot: contractLotSchema.nullable().optional(),
    project: contractProjectSchema.nullable().optional(),
    seller: z.union([z.string(), contractAssignmentSchema]).nullable().optional(),
    payment_schedule: z.array(paymentScheduleRowSchema).nullable().optional(),
    ledger_entries: z.array(ledgerEntrySchema).nullable().optional(),
    documents: z.array(contractDocumentSchema).nullable().optional(),
    identity_documents: z.array(identitySlotSchema).nullable().optional(),
    credit_score: nullableNumericSchema,
    risk_level: nullableStringSchema,
};

export const contractSchema = z.looseObject(contractShape).superRefine((value, ctx) => {
    requireContractCore(value, ctx);
});

export const contractListSchema = z.looseObject({
    contracts: z.array(contractSchema).nullable(),
    pagination: z
        .looseObject({
            page: z.number().optional(),
            per_page: z.number().optional(),
            total: z.number().optional(),
            total_pages: z.number().optional(),
        })
        .nullable()
        .optional(),
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
});
const contractStatKeys = [
    "total",
    "pending",
    "approved",
    "rejected",
    "cancelled",
    "active",
    "pending_balance",
    "overdue",
    "overdue_count",
    "reservations_without_contract",
] as const;

export const contractStatsSchema = z
    .looseObject({
        stats: z.record(z.string(), z.unknown()).nullable().optional(),
        total: z.number().nullable().optional(),
        pending: z.number().nullable().optional(),
        approved: z.number().nullable().optional(),
        rejected: z.number().nullable().optional(),
        cancelled: z.number().nullable().optional(),
        active: z.number().nullable().optional(),
        pending_balance: z.number().nullable().optional(),
        overdue: z.number().nullable().optional(),
        overdue_count: z.number().nullable().optional(),
        reservations_without_contract: z.number().nullable().optional(),
    })
    .refine(
        (value) =>
            contractStatKeys.some((key) => value[key] !== undefined) ||
            (value.stats != null &&
                contractStatKeys.some((key) => value.stats?.[key] !== undefined)),
        { message: "Expected contract stats", path: ["stats"] }
    );
export type ContractStatsData = z.infer<typeof contractStatsSchema>;

export const contractResponseSchema = z
    .looseObject({
        ...contractShape,
        contract: contractSchema.nullable().optional(),
        message: nullableStringSchema,
    })
    .superRefine((value, ctx) => {
        if (value.contract !== undefined) return;
        if (value.id === undefined) {
            ctx.addIssue({
                code: "custom",
                message: "Expected a contract payload or a wrapped contract",
                path: ["contract"],
            });
            return;
        }
        requireContractCore(value, ctx);
    });

export const contractAssignmentsSchema = z.looseObject({
    assignments: z.array(contractAssignmentSchema).nullable(),
});

export const reassignResponseSchema = z
    .looseObject({
        contract: contractSchema.nullable().optional(),
        assignment: contractAssignmentSchema.nullable().optional(),
        message: nullableStringSchema,
    })
    .refine(
        (value) =>
            value.contract !== undefined ||
            value.assignment !== undefined ||
            value.message !== undefined,
        { message: "Expected a reassignment result", path: ["assignment"] }
    );

export const contractMutationSchema = z
    .looseObject({
        contract: contractSchema.nullable().optional(),
        schedule: z.array(paymentScheduleRowSchema).nullable().optional(),
        audit_id: nullableIdSchema,
        message: nullableStringSchema,
    })
    .refine(
        (value) =>
            value.contract !== undefined ||
            value.schedule !== undefined ||
            value.audit_id !== undefined ||
            value.message !== undefined,
        { message: "Expected a contract mutation result", path: ["contract"] }
    );

export const contractDeleteSchema = z.looseObject({
    message: z.string().nullable(),
});

export const identityDocumentsResponseSchema = z.looseObject({
    identity_documents: identityDocumentsListingSchema.nullable(),
});

export const identityDocumentUploadSchema = z
    .looseObject({
        identity_document: identityFileSchema.nullable().optional(),
        identity_documents: identityDocumentsListingSchema.nullable().optional(),
        message: nullableStringSchema,
    })
    .refine(
        (value) =>
            value.identity_document !== undefined ||
            value.identity_documents !== undefined ||
            value.message !== undefined,
        { message: "Expected an identity document result", path: ["identity_document"] }
    );

const paymentResultSchema = z.looseObject({
    id: idSchema,
    contract_id: nullableIdSchema,
    contract: contractSchema.nullable().optional(),
    status: z.string().nullable(),
    paid_amount: numericSchema.nullable(),
    interest_amount: numericSchema.nullable(),
    payment_date: z.string().nullable(),
    approved_at: nullableStringSchema,
});

export const paymentMutationSchema = z
    .looseObject({
        payment: paymentResultSchema.nullable().optional(),
        contract: contractSchema.nullable().optional(),
        reajusted_payments_count: z.number().nullable().optional(),
        message: nullableStringSchema,
    })
    .refine(
        (value) =>
            value.payment !== undefined ||
            value.contract !== undefined ||
            value.reajusted_payments_count !== undefined ||
            value.message !== undefined,
        { message: "Expected a payment mutation result", path: ["payment"] }
    );
export type PaymentMutationData = z.infer<typeof paymentMutationSchema>;

export const moratoryUpdateSchema = z.looseObject({
    payment: z.looseObject({
        id: idSchema,
        interest_amount: numericSchema.nullable(),
    }),
    message: nullableStringSchema,
});

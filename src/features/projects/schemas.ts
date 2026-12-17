import { z } from "zod";

const idSchema = z.union([z.number(), z.string()]);
const numericStringSchema = z.union([z.number(), z.string()]);
const optionalNumericString = numericStringSchema.optional();
const nullableNumericString = numericStringSchema.nullable().optional();
const nullableString = z.string().nullable().optional();

const paginationMetaSchema = z.looseObject({
    total: optionalNumericString,
    count: optionalNumericString,
    pages: optionalNumericString,
    total_pages: optionalNumericString,
    per_page: optionalNumericString,
    current_page: optionalNumericString,
});

export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

const projectPhotoSchema = z.looseObject({
    id: idSchema.optional(),
    position: z.number().nullable().optional(),
    url: z.string(),
    thumb_url: z.string().optional(),
    alt: nullableString,
});

const projectShape = {
    id: idSchema.optional(),
    guid: z.string().optional(),
    name: z.string().optional(),
    project_type: z.string().optional(),
    code: nullableString,
    description: nullableString,
    address: nullableString,
    city: nullableString,
    lot_count: z.number().optional(),
    available_lots: z.number().optional(),
    reserved_lots: z.number().optional(),
    sold_lots: z.number().optional(),
    price_per_square_unit: nullableNumericString,
    measurement_unit: nullableString,
    interest_rate: nullableNumericString,
    commission_rate_direct: nullableNumericString,
    commission_rate_bank: nullableNumericString,
    commission_rate_cash: nullableNumericString,
    direct_financing_markup_percent: nullableNumericString,
    delivery_date: nullableString,
    is_published: z.boolean().optional(),
    cover_photo_url: nullableString,
    created_at: nullableString,
    photos: z.array(projectPhotoSchema).optional(),
};

const projectCoreFields = [
    "is_published",
    "lot_count",
    "available_lots",
    "reserved_lots",
    "sold_lots",
] as const;

export const projectSchema = z.looseObject(projectShape).superRefine((value, ctx) => {
    if (value.id === undefined) {
        ctx.addIssue({ code: "custom", message: "Expected project.id", path: ["id"] });
    }
    if (value.name === undefined) {
        ctx.addIssue({ code: "custom", message: "Expected project.name", path: ["name"] });
    }
    for (const field of projectCoreFields) {
        if (value[field] === undefined) {
            ctx.addIssue({
                code: "custom",
                message: `Expected project.${field}`,
                path: [field],
            });
        }
    }
});

export type Project = z.infer<typeof projectSchema>;

// A project detail may arrive bare or wrapped in `{ project }` / `{ data }`.
export const projectGetResponseSchema = z
    .looseObject({
        ...projectShape,
        project: projectSchema.optional(),
        data: projectSchema.optional(),
    })
    .superRefine((value, ctx) => {
        if (value.project !== undefined || value.data !== undefined) return;
        if (value.id === undefined || value.name === undefined) {
            ctx.addIssue({
                code: "custom",
                message: "Expected a project payload or a wrapped project",
                path: ["project"],
            });
            return;
        }
        for (const field of projectCoreFields) {
            if (value[field] === undefined) {
                ctx.addIssue({
                    code: "custom",
                    message: `Expected project.${field}`,
                    path: [field],
                });
            }
        }
    });

export type ProjectGetResponse = z.infer<typeof projectGetResponseSchema>;

export const projectListResponseSchema = z.looseObject({
    projects: z.array(projectSchema),
    data: z.array(projectSchema).optional(),
    pagination: paginationMetaSchema.optional(),
});

export type ProjectListResponse = z.infer<typeof projectListResponseSchema>;

const lotFields = {
    guid: z.string().optional(),
    project_id: idSchema.optional(),
    project_name: z.string().optional(),
    status: z.string().optional(),
    effective_price: z.number().nullable().optional(),
    override_price: z.number().nullable().optional(),
    price: z.number().nullable().optional(),
    length: z.number().nullable().optional(),
    width: z.number().nullable().optional(),
    area: z.number().nullable().optional(),
    override_area: z.number().nullable().optional(),
    measurement_unit: z.string().optional(),
    unit: z.string().nullable().optional(),
    reserved_by: z.string().nullable().optional(),
    address: nullableString,
    registration_number: nullableString,
    registrationNumber: nullableString,
    note: nullableString,
    north: nullableString,
    east: nullableString,
    west: nullableString,
    south: nullableString,
    cover_photo_url: nullableString,
    photos: z.array(projectPhotoSchema).optional(),
};

const projectLotSchema = z.looseObject({
    ...lotFields,
    id: z.number(),
    name: z.string(),
});

export type ProjectLot = z.infer<typeof projectLotSchema>;

// `GET /projects/:id/lots/:lot_id` has historically been read as either a
// bare lot or a `{ lot }` / `{ data }` envelope, so both shapes stay valid.
export const lotGetResponseSchema = z
    .looseObject({
        ...lotFields,
        id: z.number().optional(),
        name: z.string().optional(),
        lot: projectLotSchema.optional(),
        data: projectLotSchema.optional(),
    })
    .refine(
        (value) =>
            (typeof value.id === "number" && typeof value.name === "string") ||
            value.lot !== undefined ||
            value.data !== undefined,
        { message: "Expected a lot payload or a wrapped lot" }
    );

export type LotGetResponse = z.infer<typeof lotGetResponseSchema>;

export const lotListResponseSchema = z
    .looseObject({
        lots: z.array(projectLotSchema).optional(),
        data: z.array(projectLotSchema).optional(),
        pagination: paginationMetaSchema.optional(),
        total: optionalNumericString,
    })
    .refine((value) => value.lots !== undefined || value.data !== undefined, {
        message: "Expected a lots list",
        path: ["lots"],
    });

export type LotListResponse = z.infer<typeof lotListResponseSchema>;

export const lotMutationResponseSchema = z
    .looseObject({
        lot: projectLotSchema.optional(),
        data: projectLotSchema.optional(),
        message: z.string().optional(),
        errors: z.array(z.unknown()).optional(),
    })
    .refine(
        (value) =>
            value.lot !== undefined ||
            value.data !== undefined ||
            value.message !== undefined,
        { message: "Expected a lot mutation result", path: ["lot"] }
    );

const projectDrawingSchema = z.looseObject({
    id: z.number(),
    name: z.string(),
    file_type: z.string().optional(),
    version: z.string().nullable().optional(),
    size_bytes: nullableNumericString,
    note: nullableString,
    download_url: z.string().optional(),
});

export type ProjectDrawing = z.infer<typeof projectDrawingSchema>;

export const drawingsResponseSchema = z
    .looseObject({
        drawings: z.array(projectDrawingSchema).optional(),
        data: z.array(projectDrawingSchema).optional(),
        errors: z.array(z.unknown()).optional(),
    })
    .refine(
        (value) => value.drawings !== undefined || value.data !== undefined,
        { message: "Expected a drawings list", path: ["drawings"] }
    );

export type DrawingsResponse = z.infer<typeof drawingsResponseSchema>;

export const drawingMutationResponseSchema = z
    .looseObject({
        drawing: projectDrawingSchema.optional(),
        data: projectDrawingSchema.optional(),
        message: z.string().optional(),
        errors: z.array(z.unknown()).optional(),
    })
    .refine(
        (value) =>
            value.drawing !== undefined ||
            value.data !== undefined ||
            value.message !== undefined,
        { message: "Expected a drawing mutation result", path: ["drawing"] }
    );

export const projectPhotosResponseSchema = z
    .looseObject({
        photos: z.array(projectPhotoSchema).optional(),
        data: z.array(projectPhotoSchema).optional(),
    })
    .refine((value) => value.photos !== undefined || value.data !== undefined, {
        message: "Expected a photos list",
        path: ["photos"],
    });

export type ProjectPhotosResponse = z.infer<typeof projectPhotosResponseSchema>;

export const photoMutationResponseSchema = z
    .looseObject({
        photo: projectPhotoSchema.optional(),
        data: projectPhotoSchema.optional(),
        message: z.string().optional(),
        errors: z.array(z.unknown()).optional(),
    })
    .refine(
        (value) =>
            value.photo !== undefined ||
            value.data !== undefined ||
            value.message !== undefined,
        { message: "Expected a photo mutation result", path: ["photo"] }
    );

const paymentInstructionSchema = z
    .looseObject({
        id: z.number(),
        project_id: idSchema.optional(),
        bank_name: z.string(),
        bank: z.string().optional(),
        beneficiary_name: z.string(),
        account_number: z.string(),
        account_type: z.string(),
        type: z.string().optional(),
        currency: z.string(),
        notes: z.string().nullable(),
        is_default: z.boolean().optional(),
        position: z.number().optional(),
    })
    .superRefine((value, ctx) => {
        if (value.is_default === undefined) {
            ctx.addIssue({
                code: "custom",
                message: "Expected payment instruction is_default",
                path: ["is_default"],
            });
        }
    });

export type PaymentInstruction = z.infer<typeof paymentInstructionSchema>;

export const paymentInstructionsResponseSchema = z
    .looseObject({
        payment_instructions: z.array(paymentInstructionSchema).optional(),
        data: z.array(paymentInstructionSchema).optional(),
    })
    .refine(
        (value) =>
            value.payment_instructions !== undefined || value.data !== undefined,
        { message: "Expected a payment instructions list", path: ["payment_instructions"] }
    );

export type PaymentInstructionsResponse = z.infer<typeof paymentInstructionsResponseSchema>;

export const paymentInstructionMutationResponseSchema = z
    .looseObject({
        payment_instruction: paymentInstructionSchema.optional(),
        data: paymentInstructionSchema.optional(),
        message: z.string().optional(),
        errors: z.array(z.unknown()).optional(),
    })
    .refine(
        (value) =>
            value.payment_instruction !== undefined ||
            value.data !== undefined ||
            value.message !== undefined,
        { message: "Expected a payment instruction mutation result", path: ["payment_instruction"] }
    );

export const importResultSchema = z.looseObject({
    imported: z.number(),
    updated: z.number(),
    skipped: z.number(),
    errors: z.array(z.unknown()).nullable(),
});

export type ImportResult = z.infer<typeof importResultSchema>;

const contractStubSchema = z
    .looseObject({
        id: idSchema.optional(),
        guid: z.string().optional(),
        reservation_payment: z
            .looseObject({ id: idSchema })
            .optional(),
    })
    .refine((value) => value.id !== undefined || value.guid !== undefined, {
        message: "Expected a contract id or guid",
        path: ["id"],
    });

export const createContractResponseSchema = z
    .looseObject({
        contract: contractStubSchema.optional(),
        data: contractStubSchema.optional(),
        id: idSchema.optional(),
        guid: z.string().optional(),
        reservation_payment: z
            .looseObject({ id: idSchema })
            .optional(),
    })
    .refine(
        (value) =>
            value.contract !== undefined ||
            value.data !== undefined ||
            value.id !== undefined ||
            value.guid !== undefined ||
            value.reservation_payment !== undefined,
        { message: "Expected a created contract payload", path: ["contract"] }
    );

export type CreateContractResponse = z.infer<typeof createContractResponseSchema>;

export const financingPreviewSchema = z.looseObject({});

export const deleteResponseSchema = z.looseObject({
    message: z.string().optional(),
    errors: z.array(z.unknown()).optional(),
});

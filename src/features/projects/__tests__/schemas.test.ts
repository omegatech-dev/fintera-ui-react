import { describe, expect, it } from "vitest";
import {
    createContractResponseSchema,
    deleteResponseSchema,
    drawingMutationResponseSchema,
    drawingsResponseSchema,
    financingPreviewSchema,
    importResultSchema,
    lotGetResponseSchema,
    lotListResponseSchema,
    lotMutationResponseSchema,
    paymentInstructionMutationResponseSchema,
    paymentInstructionsResponseSchema,
    projectGetResponseSchema,
    projectListResponseSchema,
    projectPhotosResponseSchema,
    projectSchema,
} from "../schemas";

describe("project response schemas", () => {
    it("accepts valid project data and preserves extra fields", () => {
        const parsed = projectListResponseSchema.parse({
            projects: [
                {
                    id: 1,
                    guid: "project-guid",
                    name: "Altos de Santa María",
                    lot_count: 10,
                    available_lots: 6,
                    reserved_lots: 2,
                    sold_lots: 2,
                    price_per_square_unit: "1250.50",
                    is_published: true,
                    server_only_field: "keep-me",
                    pagination_metadata: { extra: true },
                },
            ],
            pagination: { total: 1, pages: 1, total_pages: 1, custom_cursor: "next" },
            extra_top_level: "keep-me-too",
        });

        expect(parsed.projects?.[0]).toMatchObject({
            id: 1,
            name: "Altos de Santa María",
            lot_count: 10,
            price_per_square_unit: "1250.50",
            is_published: true,
        });
        expect((parsed.projects?.[0] as Record<string, unknown>)["server_only_field"]).toBe("keep-me");
        expect((parsed.projects?.[0] as Record<string, unknown>)["pagination_metadata"]).toEqual({
            extra: true,
        });
        expect(parsed.pagination).toMatchObject({ total: 1, custom_cursor: "next" });
        expect((parsed as Record<string, unknown>)["extra_top_level"]).toBe("keep-me-too");
    });

    it("accepts wrapped project detail responses", () => {
        const parsed = projectGetResponseSchema.parse({
            project: {
                id: 1,
                name: "Altos de Santa María",
                is_published: true,
                lot_count: 10,
                available_lots: 6,
                reserved_lots: 2,
                sold_lots: 2,
                photos: [{ id: 4, url: "/uploads/cover.jpg", alt: "Portada", width: 800 }],
            },
            message: "ok",
        });

        expect(parsed.project?.name).toBe("Altos de Santa María");
        expect(parsed.project?.photos?.[0]).toMatchObject({ id: 4, url: "/uploads/cover.jpg" });
        expect((parsed.project?.photos?.[0] as Record<string, unknown>)["width"]).toBe(800);
    });

    it("accepts a raw project detail payload and rejects invalid relied-upon fields", () => {
        const core = {
            is_published: false,
            lot_count: 4,
            available_lots: 3,
            reserved_lots: 1,
            sold_lots: 0,
        };
        expect(projectSchema.parse({ id: "7", name: "Proyecto", ...core })).toMatchObject({
            id: "7",
            name: "Proyecto",
        });

        const result = projectGetResponseSchema.safeParse({
            id: 1,
            name: 123,
            ...core,
            is_published: "yes",
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.map((issue) => issue.path.join("."))).toEqual(
                expect.arrayContaining(["name", "is_published"])
            );
        }

        expect(projectSchema.safeParse({ name: "Proyecto", ...core, photos: [{}] }).success).toBe(false);
        expect(projectSchema.safeParse({}).success).toBe(false);
        expect(projectSchema.safeParse({ id: 1, name: "Proyecto" }).success).toBe(false);
        expect(projectSchema.safeParse({ id: 1, name: "Proyecto", ...core, is_published: "yes" }).success).toBe(
            false
        );
        expect(projectGetResponseSchema.safeParse({}).success).toBe(false);
        expect(projectListResponseSchema.safeParse({}).success).toBe(false);
        expect(projectListResponseSchema.safeParse({ data: [] }).success).toBe(false);
        expect(projectListResponseSchema.safeParse({ projects: [] }).success).toBe(true);
    });
});

describe("lot response schemas", () => {
    const lot = {
        id: 239,
        name: "Lote 239",
        guid: "lot-guid",
        project_id: 14,
        project_name: "Ciudad Coral",
        status: "available",
        effective_price: 2000,
        length: 10,
        width: 20,
        area: 200,
        measurement_unit: "m2",
        photos: [{ id: 1, url: "/uploads/lot.jpg" }],
        boundary_color: "blue",
    };

    it("accepts valid lot list and detail data with extra fields", () => {
        const list = lotListResponseSchema.parse({
            lots: [lot],
            pagination: { total: 1, count: "1" },
            extra: true,
        });
        expect(list.lots?.[0]).toMatchObject({ id: 239, name: "Lote 239", status: "available" });
        expect((list.lots?.[0] as Record<string, unknown>)["boundary_color"]).toBe("blue");

        const detail = lotGetResponseSchema.parse({ id: 239, name: "Lote 239", lot });
        expect(detail.lot?.guid).toBe("lot-guid");
        expect((detail.lot as Record<string, unknown>)["boundary_color"]).toBe("blue");
    });

    it("accepts a wrapped lot detail without duplicating the top-level identity", () => {
        const detail = lotGetResponseSchema.parse({ lot, extra: "kept" });
        expect(detail.lot).toMatchObject({ id: 239, name: "Lote 239" });
        expect((detail as Record<string, unknown>)["extra"]).toBe("kept");
        expect(lotGetResponseSchema.safeParse({ data: lot }).success).toBe(true);
    });

    it("rejects missing required lot identity and non-numeric relied-upon values", () => {
        expect(lotListResponseSchema.safeParse({}).success).toBe(false);
        expect(lotListResponseSchema.safeParse({ lots: [{ name: "Lote" }] }).success).toBe(false);
        expect(
            lotListResponseSchema.safeParse({
                lots: [{ id: 1, name: "Lote", effective_price: "2000" }],
            }).success
        ).toBe(false);
        expect(lotGetResponseSchema.safeParse({}).success).toBe(false);
        expect(lotGetResponseSchema.safeParse({ id: 1 }).success).toBe(false);
        expect(lotGetResponseSchema.safeParse({ lot: { id: 1 } }).success).toBe(false);
        expect(lotGetResponseSchema.safeParse("not-a-lot").success).toBe(false);
    });

    it("accepts compact mutation responses and validates nested lots when present", () => {
        expect(lotMutationResponseSchema.parse({ message: "Actualizado" })).toMatchObject({
            message: "Actualizado",
        });
        expect(lotMutationResponseSchema.safeParse({}).success).toBe(false);
        expect(lotMutationResponseSchema.parse({ lot }).lot?.id).toBe(239);
        expect(lotMutationResponseSchema.safeParse({ lot: { id: 1 } }).success).toBe(false);
        expect(lotMutationResponseSchema.safeParse("not-an-object").success).toBe(false);
    });
});

describe("media response schemas", () => {
    it("accepts drawings and preserves extra fields", () => {
        const parsed = drawingsResponseSchema.parse({
            drawings: [
                {
                    id: 1,
                    name: "Levantamiento",
                    file_type: "dwg",
                    version: "v2",
                    size_bytes: "1024",
                    download_url: "/uploads/a.dwg",
                    uploaded_by: "admin",
                },
            ],
            errors: [{ index: 1, message: "ignored" }],
            extra: "kept",
        });

        expect(parsed.drawings?.[0]).toMatchObject({ id: 1, name: "Levantamiento", size_bytes: "1024" });
        expect((parsed.drawings?.[0] as Record<string, unknown>)["uploaded_by"]).toBe("admin");
        expect(parsed.errors).toHaveLength(1);
    });

    it("rejects malformed drawing rows", () => {
        expect(drawingsResponseSchema.safeParse({}).success).toBe(false);
        expect(drawingMutationResponseSchema.safeParse({}).success).toBe(false);
        expect(drawingsResponseSchema.safeParse({ drawings: [{ id: "1", name: "Plano" }] }).success).toBe(
            false
        );
        expect(drawingsResponseSchema.safeParse({ drawings: [{ id: 1 }] }).success).toBe(false);
        expect(
            drawingMutationResponseSchema.safeParse({ drawing: { id: 1, name: 2 } }).success
        ).toBe(false);
        expect(drawingMutationResponseSchema.parse({ message: "ok" })).toBeTruthy();
    });

    it("accepts photo lists for projects and lots and rejects photos without a URL", () => {
        const parsed = projectPhotosResponseSchema.parse({
            photos: [{ id: 1, position: 0, url: "/uploads/photo.jpg", thumb_url: "/thumb.jpg", width: 100 }],
            extra: true,
        });
        expect(parsed.photos?.[0]?.url).toBe("/uploads/photo.jpg");
        expect((parsed.photos?.[0] as Record<string, unknown>)["width"]).toBe(100);
        expect(projectPhotosResponseSchema.safeParse({}).success).toBe(false);
        expect(projectPhotosResponseSchema.safeParse({ photos: [{ id: 1 }] }).success).toBe(false);
        expect(projectPhotosResponseSchema.safeParse({ photos: "nope" }).success).toBe(false);
    });
});

describe("payment instruction response schemas", () => {
    const instruction = {
        id: 10,
        project_id: 1,
        bank_name: "BAC Credomatic",
        beneficiary_name: "Fintera S.A.",
        account_number: "741-209-4321",
        account_type: "savings",
        currency: "HNL",
        is_default: true,
        notes: "Indica tu lote",
        extra_display_order: 1,
    };

    it("accepts valid instructions and preserves extra fields", () => {
        const parsed = paymentInstructionsResponseSchema.parse({
            payment_instructions: [instruction],
            extra: "kept",
        });
        expect(parsed.payment_instructions?.[0]).toMatchObject({
            id: 10,
            bank_name: "BAC Credomatic",
            account_number: "741-209-4321",
        });
        expect(
            (parsed.payment_instructions?.[0] as Record<string, unknown>)["extra_display_order"]
        ).toBe(1);
    });

    it("rejects invalid instruction rows", () => {
        expect(paymentInstructionsResponseSchema.safeParse({}).success).toBe(false);
        expect(
            paymentInstructionsResponseSchema.safeParse({
                payment_instructions: [{ ...instruction, bank_name: undefined }],
            }).success
        ).toBe(false);
        expect(
            paymentInstructionsResponseSchema.safeParse({
                payment_instructions: [{ ...instruction, notes: undefined }],
            }).success
        ).toBe(false);
        expect(
            paymentInstructionsResponseSchema.safeParse({
                payment_instructions: [{ ...instruction, is_default: undefined }],
            }).success
        ).toBe(false);
        expect(
            paymentInstructionsResponseSchema.safeParse({
                payment_instructions: [{ ...instruction, id: "10" }],
            }).success
        ).toBe(false);
        expect(
            paymentInstructionsResponseSchema.safeParse({
                payment_instructions: [{ ...instruction, account_number: 123 }],
            }).success
        ).toBe(false);
        expect(paymentInstructionsResponseSchema.safeParse({ payment_instructions: {} }).success).toBe(
            false
        );
    });

    it("accepts sparse mutation responses and validates nested instructions", () => {
        expect(paymentInstructionMutationResponseSchema.parse({ message: "ok" })).toBeTruthy();
        expect(paymentInstructionMutationResponseSchema.safeParse({}).success).toBe(false);
        expect(
            paymentInstructionMutationResponseSchema.parse({ payment_instruction: instruction })
                .payment_instruction?.id
        ).toBe(10);
        expect(
            paymentInstructionMutationResponseSchema.safeParse({
                payment_instruction: { ...instruction, is_default: "yes" },
            }).success
        ).toBe(false);
    });
});

describe("auxiliary response schemas", () => {
    it("accepts import results with the expected counts", () => {
        const parsed = importResultSchema.parse({
            imported: 2,
            updated: 1,
            skipped: 0,
            errors: [{ row: 3, message: "duplicado" }],
            duration_ms: 42,
        });
        expect(parsed).toMatchObject({ imported: 2, updated: 1, skipped: 0 });
        expect((parsed as Record<string, unknown>)["duration_ms"]).toBe(42);
        expect(importResultSchema.safeParse({}).success).toBe(false);
        expect(importResultSchema.safeParse({ imported: "2" }).success).toBe(false);
        expect(
            importResultSchema.safeParse({ imported: 2, updated: 1, skipped: 0 }).success
        ).toBe(false);
    });

    it("accepts contract creation envelopes and validates relied-upon ids", () => {
        const parsed = createContractResponseSchema.parse({
            contract: {
                id: "abc",
                guid: "contract-guid",
                reservation_payment: { id: 5, extra: true },
                status: "reserved",
            },
            extra: true,
        });
        expect(parsed.contract?.guid).toBe("contract-guid");
        expect(parsed.contract?.reservation_payment?.id).toBe(5);
        expect(
            createContractResponseSchema.safeParse({
                contract: { guid: 12, reservation_payment: { id: {} } },
            }).success
        ).toBe(false);
        expect(createContractResponseSchema.safeParse({}).success).toBe(false);
        expect(createContractResponseSchema.safeParse({ contract: {} }).success).toBe(false);
    });

    it("accepts arbitrary financing preview objects while rejecting non-objects", () => {
        const payload = { payments: [], summary: { amount: 1000 }, custom_key: { nested: true } };
        expect(financingPreviewSchema.parse(payload)).toEqual(payload);
        expect(financingPreviewSchema.safeParse([]).success).toBe(false);
        expect(financingPreviewSchema.safeParse(null).success).toBe(false);
        expect(financingPreviewSchema.safeParse("preview").success).toBe(false);
    });

    it("accepts empty delete responses and rejects wrong message types", () => {
        expect(deleteResponseSchema.parse({})).toEqual({});
        expect(deleteResponseSchema.parse({ message: "Eliminado", extra: true })).toMatchObject({
            message: "Eliminado",
        });
        expect(deleteResponseSchema.safeParse({ message: 123 }).success).toBe(false);
        expect(deleteResponseSchema.safeParse([]).success).toBe(false);
    });
});

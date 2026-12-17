import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { ApiError, setAuthToken } from "../../../lib/apiClient";
import { INVALID_RESPONSE_CODE, setApiValidationReporter } from "../../../lib/apiValidation";
import { projectsApi } from "../api";

interface FakeResponse {
    ok: boolean;
    status: number;
    headers: { get: (name: string) => string };
    text: () => Promise<string>;
}

const makeResponse = (status: number, body: unknown): FakeResponse => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => "application/json" },
    text: async () => JSON.stringify(body),
});

const mockFetch = () => fetch as unknown as Mock;

beforeEach(() => {
    localStorage.clear();
    setAuthToken(null);
    setApiValidationReporter(() => {});
    vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
    setApiValidationReporter(null);
    vi.unstubAllGlobals();
    setAuthToken(null);
    localStorage.clear();
});

describe("projectsApi response validation", () => {
    it("returns validated project lists and preserves extra server fields", async () => {
        mockFetch().mockResolvedValue(
            makeResponse(200, {
                projects: [
                    {
                        id: 7,
                        name: "Altos de Santa María",
                        is_published: true,
                        lot_count: 10,
                        available_lots: 6,
                        reserved_lots: 2,
                        sold_lots: 2,
                        server_extra: "kept",
                    },
                ],
                pagination: { total: 1, pages: 1, server_page_extra: true },
            })
        );

        const result = await projectsApi.list({ page: 1 });

        expect(result.projects?.[0]).toMatchObject({
            id: 7,
            name: "Altos de Santa María",
            is_published: true,
            lot_count: 10,
            available_lots: 6,
            reserved_lots: 2,
            sold_lots: 2,
        });
        expect((result.projects?.[0] as Record<string, unknown>)["server_extra"]).toBe("kept");
        expect((result.pagination as Record<string, unknown>)["server_page_extra"]).toBe(true);
    });

    it("rejects a project list that violates the schema", async () => {
        mockFetch().mockResolvedValue(
            makeResponse(200, {
                projects: [{ id: 7, name: 42 }],
            })
        );

        const error = await projectsApi.list({ page: 1 }).catch((err: unknown) => err);

        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).code).toBe(INVALID_RESPONSE_CODE);
        expect((error as ApiError).issues?.some((issue) => issue.path.join(".") === "projects.0.name")).toBe(
            true
        );
    });

    it("validates nested lot fields through getLot", async () => {
        mockFetch().mockResolvedValue(
            makeResponse(200, {
                id: 9,
                name: "Lote 9",
                lot: { id: 9, name: "Lote 9", effective_price: "not-a-number" },
            })
        );

        const error = await projectsApi.getLot(7, 9).catch((err: unknown) => err);

        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).code).toBe(INVALID_RESPONSE_CODE);
        expect(
            (error as ApiError).issues?.some(
                (issue) => issue.path.join(".") === "lot.effective_price"
            )
        ).toBe(true);
    });

    it("returns validated payment instructions including extra fields", async () => {
        mockFetch().mockResolvedValue(
            makeResponse(200, {
                payment_instructions: [
                    {
                        id: 10,
                        bank_name: "BAC Credomatic",
                        beneficiary_name: "Fintera S.A.",
                        account_number: "741-209-4321",
                        account_type: "savings",
                        currency: "HNL",
                        notes: null,
                        is_default: true,
                        custom_theme: "brand",
                    },
                ],
            })
        );

        const result = await projectsApi.listPaymentInstructions(7);

        expect(result.payment_instructions?.[0]?.bank_name).toBe("BAC Credomatic");
        expect(
            (result.payment_instructions?.[0] as Record<string, unknown>)["custom_theme"]
        ).toBe("brand");
    });
});

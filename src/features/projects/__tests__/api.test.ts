import type { ZodType } from "zod";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/apiClient", () => ({
    apiClient: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn(),
    },
}));

import { apiClient } from "../../../lib/apiClient";
import { financingPreviewAPI, projectsApi } from "../api";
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
    photoMutationResponseSchema,
    projectGetResponseSchema,
    projectListResponseSchema,
    projectPhotosResponseSchema,
} from "../schemas";

type Method = "get" | "post" | "put" | "patch" | "delete";

interface ApiCase {
    name: string;
    method: Method;
    endpoint: string;
    schema: ZodType;
    call: () => Promise<unknown>;
}

const projectPayload = { project: { name: "Proyecto" } };
const formData = () => new FormData();

const cases: ApiCase[] = [
    {
        name: "financing preview",
        method: "get",
        endpoint: "/api/v1/public/financing/preview",
        schema: financingPreviewSchema,
        call: () => financingPreviewAPI.preview({ price: 1000 }),
    },
    {
        name: "list projects",
        method: "get",
        endpoint: "/api/v1/projects?page=1",
        schema: projectListResponseSchema,
        call: () => projectsApi.list({ page: 1 }),
    },
    {
        name: "get project",
        method: "get",
        endpoint: "/api/v1/projects/7",
        schema: projectGetResponseSchema,
        call: () => projectsApi.get(7),
    },
    {
        name: "create project",
        method: "post",
        endpoint: "/api/v1/projects",
        schema: projectGetResponseSchema,
        call: () => projectsApi.create({ project: { name: "Proyecto" } }),
    },
    {
        name: "update project",
        method: "put",
        endpoint: "/api/v1/projects/7",
        schema: projectGetResponseSchema,
        call: () => projectsApi.update(7, { project: { name: "Proyecto" } }),
    },
    {
        name: "delete project",
        method: "delete",
        endpoint: "/api/v1/projects/7",
        schema: deleteResponseSchema,
        call: () => projectsApi.delete(7),
    },
    {
        name: "publish project",
        method: "post",
        endpoint: "/api/v1/projects/7/publish",
        schema: projectGetResponseSchema,
        call: () => projectsApi.publish(7),
    },
    {
        name: "unpublish project",
        method: "post",
        endpoint: "/api/v1/projects/7/unpublish",
        schema: projectGetResponseSchema,
        call: () => projectsApi.unpublish(7),
    },
    {
        name: "import projects",
        method: "post",
        endpoint: "/api/v1/projects/import",
        schema: importResultSchema,
        call: () => projectsApi.import(formData()),
    },
    {
        name: "create lot",
        method: "post",
        endpoint: "/api/v1/projects/7/lots",
        schema: lotMutationResponseSchema,
        call: () => projectsApi.createLot(7, { lot: { name: "Lote" } }),
    },
    {
        name: "list lots",
        method: "get",
        endpoint: "/api/v1/projects/7/lots?page=1",
        schema: lotListResponseSchema,
        call: () => projectsApi.listLots(7, { page: 1 }),
    },
    {
        name: "get lot",
        method: "get",
        endpoint: "/api/v1/projects/7/lots/9",
        schema: lotGetResponseSchema,
        call: () => projectsApi.getLot(7, 9),
    },
    {
        name: "update lot",
        method: "put",
        endpoint: "/api/v1/projects/7/lots/9",
        schema: lotMutationResponseSchema,
        call: () => projectsApi.updateLot(7, 9, { lot: { name: "Lote" } }),
    },
    {
        name: "create contract",
        method: "post",
        endpoint: "/api/v1/projects/7/lots/9/contracts",
        schema: createContractResponseSchema,
        call: () => projectsApi.createContract(7, 9, formData()),
    },
    {
        name: "list drawings",
        method: "get",
        endpoint: "/api/v1/projects/7/drawings",
        schema: drawingsResponseSchema,
        call: () => projectsApi.listDrawings(7),
    },
    {
        name: "upload drawings",
        method: "post",
        endpoint: "/api/v1/projects/7/drawings",
        schema: drawingsResponseSchema,
        call: () => projectsApi.uploadDrawings(7, formData()),
    },
    {
        name: "update drawing",
        method: "patch",
        endpoint: "/api/v1/drawings/3",
        schema: drawingMutationResponseSchema,
        call: () => projectsApi.updateDrawing(3, { name: "Plano" }),
    },
    {
        name: "delete drawing",
        method: "delete",
        endpoint: "/api/v1/drawings/3",
        schema: deleteResponseSchema,
        call: () => projectsApi.deleteDrawing(3),
    },
    {
        name: "list project photos",
        method: "get",
        endpoint: "/api/v1/projects/7/photos",
        schema: projectPhotosResponseSchema,
        call: () => projectsApi.listProjectPhotos(7),
    },
    {
        name: "upload project photos",
        method: "post",
        endpoint: "/api/v1/projects/7/photos",
        schema: projectPhotosResponseSchema,
        call: () => projectsApi.uploadProjectPhotos(7, formData()),
    },
    {
        name: "update project photo",
        method: "patch",
        endpoint: "/api/v1/project-photos/3",
        schema: photoMutationResponseSchema,
        call: () => projectsApi.updateProjectPhoto(3, { alt: "Foto" }),
    },
    {
        name: "delete project photo",
        method: "delete",
        endpoint: "/api/v1/project-photos/3",
        schema: deleteResponseSchema,
        call: () => projectsApi.deleteProjectPhoto(3),
    },
    {
        name: "list lot photos",
        method: "get",
        endpoint: "/api/v1/projects/7/lots/9/photos",
        schema: projectPhotosResponseSchema,
        call: () => projectsApi.listLotPhotos(7, 9),
    },
    {
        name: "upload lot photos",
        method: "post",
        endpoint: "/api/v1/projects/7/lots/9/photos",
        schema: projectPhotosResponseSchema,
        call: () => projectsApi.uploadLotPhotos(7, 9, formData()),
    },
    {
        name: "update lot photo",
        method: "patch",
        endpoint: "/api/v1/photos/3",
        schema: photoMutationResponseSchema,
        call: () => projectsApi.updateLotPhoto(3, { alt: "Foto" }),
    },
    {
        name: "delete lot photo",
        method: "delete",
        endpoint: "/api/v1/photos/3",
        schema: deleteResponseSchema,
        call: () => projectsApi.deleteLotPhoto(3),
    },
    {
        name: "list payment instructions",
        method: "get",
        endpoint: "/api/v1/projects/7/payment-instructions",
        schema: paymentInstructionsResponseSchema,
        call: () => projectsApi.listPaymentInstructions(7),
    },
    {
        name: "get public payment instructions",
        method: "get",
        endpoint: "/api/v1/public/projects/project-guid/payment-instructions",
        schema: paymentInstructionsResponseSchema,
        call: () => projectsApi.getPublicPaymentInstructions("project-guid"),
    },
    {
        name: "create payment instruction",
        method: "post",
        endpoint: "/api/v1/projects/7/payment-instructions",
        schema: paymentInstructionMutationResponseSchema,
        call: () =>
            projectsApi.createPaymentInstruction(7, {
                bank_name: "BAC",
                beneficiary_name: "Fintera",
                account_number: "123",
                account_type: "savings",
                currency: "HNL",
            }),
    },
    {
        name: "update payment instruction",
        method: "patch",
        endpoint: "/api/v1/projects/7/payment-instructions/1",
        schema: paymentInstructionMutationResponseSchema,
        call: () => projectsApi.updatePaymentInstruction(7, 1, { is_default: true }),
    },
    {
        name: "delete payment instruction",
        method: "delete",
        endpoint: "/api/v1/projects/7/payment-instructions/1",
        schema: deleteResponseSchema,
        call: () => projectsApi.deletePaymentInstruction(7, 1),
    },
];

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue(projectPayload);
    vi.mocked(apiClient.post).mockResolvedValue(projectPayload);
    vi.mocked(apiClient.put).mockResolvedValue(projectPayload);
    vi.mocked(apiClient.patch).mockResolvedValue({});
    vi.mocked(apiClient.delete).mockResolvedValue({});
});

describe("projectsApi schema options", () => {
    it.each(cases)("$name passes its response schema to $method $endpoint", async (testCase) => {
        await testCase.call();

        const fn = apiClient[testCase.method];
        const args = vi.mocked(fn).mock.calls.at(-1) as unknown[] | undefined;

        expect(args?.[0]).toBe(testCase.endpoint);
        const options = testCase.method === "get" || testCase.method === "delete"
            ? args?.[1]
            : args?.[2];
        expect(options).toMatchObject({ schema: testCase.schema });
    });

    it("preserves the signal, params and schema for the financing preview", async () => {
        const controller = new AbortController();
        await financingPreviewAPI.preview(
            { price: 750000, financing_type: "direct" },
            { signal: controller.signal }
        );

        expect(apiClient.get).toHaveBeenCalledWith(
            "/api/v1/public/financing/preview",
            expect.objectContaining({
                params: { price: 750000, financing_type: "direct" },
                signal: controller.signal,
                schema: financingPreviewSchema,
            })
        );
    });

    it("keeps the contract invalidation prefixes alongside the schema", async () => {
        await projectsApi.createContract(7, 9, formData());

        expect(apiClient.post).toHaveBeenCalledWith(
            "/api/v1/projects/7/lots/9/contracts",
            expect.any(FormData),
            expect.objectContaining({
                invalidate: ["/api/v1/projects", "/api/v1/contracts"],
                schema: createContractResponseSchema,
            })
        );
    });

    it("invalidates cached project media reads for global-id drawing and photo mutations", async () => {
        await projectsApi.updateDrawing(3, { name: "Plano" });
        await projectsApi.deleteDrawing(3);
        await projectsApi.updateProjectPhoto(3, { alt: "Foto" });
        await projectsApi.deleteProjectPhoto(3);
        await projectsApi.updateLotPhoto(3, { alt: "Foto" });
        await projectsApi.deleteLotPhoto(3);

        expect(apiClient.patch).toHaveBeenNthCalledWith(
            1,
            "/api/v1/drawings/3",
            { name: "Plano" },
            {
                invalidate: ["/api/v1/drawings", "/api/v1/projects"],
                schema: drawingMutationResponseSchema,
            }
        );
        expect(apiClient.delete).toHaveBeenNthCalledWith(1, "/api/v1/drawings/3", {
            invalidate: ["/api/v1/drawings", "/api/v1/projects"],
            schema: deleteResponseSchema,
        });
        expect(apiClient.patch).toHaveBeenNthCalledWith(
            2,
            "/api/v1/project-photos/3",
            { alt: "Foto" },
            {
                invalidate: ["/api/v1/project-photos", "/api/v1/projects"],
                schema: photoMutationResponseSchema,
            }
        );
        expect(apiClient.delete).toHaveBeenNthCalledWith(
            2,
            "/api/v1/project-photos/3",
            {
                invalidate: ["/api/v1/project-photos", "/api/v1/projects"],
                schema: deleteResponseSchema,
            }
        );
        expect(apiClient.patch).toHaveBeenNthCalledWith(
            3,
            "/api/v1/photos/3",
            { alt: "Foto" },
            {
                invalidate: ["/api/v1/photos", "/api/v1/projects"],
                schema: photoMutationResponseSchema,
            }
        );
        expect(apiClient.delete).toHaveBeenNthCalledWith(3, "/api/v1/photos/3", {
            invalidate: ["/api/v1/photos", "/api/v1/projects"],
            schema: deleteResponseSchema,
        });
    });

    it("keeps URLSearchParams query strings intact", async () => {
        await projectsApi.list(new URLSearchParams({ search_term: "Coral", page: "2" }));
        await projectsApi.listLots(7, new URLSearchParams({ status: "available" }));

        expect(apiClient.get).toHaveBeenNthCalledWith(
            1,
            "/api/v1/projects?search_term=Coral&page=2",
            expect.objectContaining({ schema: projectListResponseSchema })
        );
        expect(apiClient.get).toHaveBeenNthCalledWith(
            2,
            "/api/v1/projects/7/lots?status=available",
            expect.objectContaining({ schema: lotListResponseSchema })
        );
    });

    it("leaves the lot mutation payload on the request body", async () => {
        const payload = { lot: { name: "Lote" } };
        await projectsApi.updateLot(7, 9, payload);

        expect(apiClient.put).toHaveBeenCalledWith(
            "/api/v1/projects/7/lots/9",
            payload,
            expect.objectContaining({ schema: lotMutationResponseSchema })
        );
    });
});

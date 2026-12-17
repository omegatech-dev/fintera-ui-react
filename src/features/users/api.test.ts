import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { ZodType } from "zod";
import { apiClient } from "../../lib/apiClient";
import { usersApi } from "./api";
import {
    clientsPortfolioResponseSchema,
    messageResponseSchema,
    reassignClientsResponseSchema,
    userContractsResponseSchema,
    userListResponseSchema,
    userPaymentsResponseSchema,
    userResponseSchema,
    userSchema,
    userStatsSchema,
    userSummarySchema,
    verifyRecoveryCodeResponseSchema,
} from "./schemas";

const mockedApiClient = vi.mocked(apiClient, true);

vi.mock("../../lib/apiClient", () => ({
    apiClient: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn(),
    },
}));

beforeEach(() => {
    vi.clearAllMocks();
    mockedApiClient.get.mockResolvedValue({});
    mockedApiClient.post.mockResolvedValue({});
    mockedApiClient.put.mockResolvedValue({});
    mockedApiClient.patch.mockResolvedValue({});
    mockedApiClient.delete.mockResolvedValue({});
});

describe("usersApi response schemas", () => {
    it("passes a schema on every JSON request", async () => {
        const picture = new FormData();
        picture.append("image", new Blob(["image"]), "avatar.png");
        const passwordPayload = {
            email: "ada@example.com",
            code: "123456",
            new_password: "Secret1",
            new_password_confirmation: "Secret1",
        };

        await usersApi.getStats();
        await usersApi.list({ role: "admin" });
        await usersApi.get(7);
        await usersApi.create({ email: "ada@example.com" });
        await usersApi.update(7, { full_name: "Ada Lovelace" });
        await usersApi.delete(7);
        await usersApi.uploadPicture(7, picture);
        await usersApi.toggleStatus(7);
        await usersApi.resendConfirmation(7);
        await usersApi.getSummary(7);
        await usersApi.getContracts(7);
        await usersApi.listClients();
        await usersApi.listClients({ sellerId: 5 });
        await usersApi.getClients(5);
        await usersApi.reassignClients(7, { target_seller_id: 5 });
        await usersApi.getPayments(7);
        await usersApi.changePassword(7, { new_password: "Secret1" });
        await usersApi.sendRecoveryCode("ada@example.com");
        await usersApi.verifyRecoveryCode("ada@example.com", "123456");
        await usersApi.updatePasswordWithCode(passwordPayload);

        const calls: Array<{ mock: Mock; args: unknown[] }> = [
            {
                mock: mockedApiClient.get,
                args: ["/api/v1/users/stats", { schema: userStatsSchema }],
            },
            {
                mock: mockedApiClient.get,
                args: [
                    "/api/v1/users?role=admin",
                    { schema: userListResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.get,
                args: ["/api/v1/users/7", { schema: userResponseSchema }],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users",
                    { email: "ada@example.com" },
                    { schema: userResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.put,
                args: [
                    "/api/v1/users/7",
                    { full_name: "Ada Lovelace" },
                    { schema: userResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.delete,
                args: [
                    "/api/v1/users/7",
                    { schema: messageResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users/7/picture",
                    picture,
                    { schema: userResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.put,
                args: [
                    "/api/v1/users/7/toggle_status",
                    undefined,
                    { schema: userResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users/7/resend_confirmation",
                    undefined,
                    { schema: messageResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.get,
                args: [
                    "/api/v1/users/7/summary",
                    { schema: userSummarySchema },
                ],
            },
            {
                mock: mockedApiClient.get,
                args: [
                    "/api/v1/users/7/contracts",
                    { schema: userContractsResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.get,
                args: [
                    "/api/v1/users/clients",
                    { schema: clientsPortfolioResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.get,
                args: [
                    "/api/v1/users/5/clients",
                    { schema: clientsPortfolioResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users/7/clients/reassign",
                    { target_seller_id: 5 },
                    { schema: reassignClientsResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.get,
                args: [
                    "/api/v1/users/7/payments",
                    { schema: userPaymentsResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.patch,
                args: [
                    "/api/v1/users/7/change_password",
                    { new_password: "Secret1" },
                    { schema: messageResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users/send_recovery_code",
                    { email: "ada@example.com" },
                    { schema: messageResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users/verify_recovery_code",
                    { email: "ada@example.com", code: "123456" },
                    { schema: verifyRecoveryCodeResponseSchema },
                ],
            },
            {
                mock: mockedApiClient.post,
                args: [
                    "/api/v1/users/update_password_with_code",
                    passwordPayload,
                    { schema: messageResponseSchema },
                ],
            },
        ];

        for (const { mock, args } of calls) {
            expect(mock).toHaveBeenCalledWith(...args);
        }

        for (const mock of Object.values(mockedApiClient)) {
            for (const call of mock.mock.calls) {
                const options = call.at(-1) as
                    | { schema?: unknown; responseType?: unknown }
                    | undefined;
                expect(options?.schema).toBeDefined();
                expect(options?.responseType).toBeUndefined();
            }
        }
    });
});

type SchemaCase = {
    name: string;
    schema: ZodType;
    valid: unknown;
    invalid: unknown;
};

const schemaCases: SchemaCase[] = [
    {
        name: "user",
        schema: userSchema,
        valid: {
            id: 7,
            email: "ada@example.com",
            full_name: "Ada Lovelace",
            role: "seller",
            status: "active",
            historical_client: false,
            score: 92,
            __extra: "kept",
        },
        invalid: { id: 7, email: 42 },
    },
    {
        name: "user stats",
        schema: userStatsSchema,
        valid: {
            total: 3,
            admin: 1,
            collaborator: 0,
            seller: 1,
            user: 1,
            historical: 0,
            __extra: "kept",
        },
        invalid: { total: {} },
    },
    {
        name: "user list response",
        schema: userListResponseSchema,
        valid: {
            users: [
                {
                    id: 7,
                    email: "ada@example.com",
                    full_name: "Ada Lovelace",
                    role: "seller",
                    status: "active",
                    __user_extra: "kept",
                },
            ],
            pagination: { page: 1, per_page: 20, total: 1, total_pages: 1 },
            __extra: "kept",
        },
        invalid: { users: "not-an-array" },
    },
    {
        name: "user response",
        schema: userResponseSchema,
        valid: {
            user: {
                id: 7,
                email: "ada@example.com",
                full_name: "Ada Lovelace",
                role: "seller",
                status: "active",
            },
            message: "ok",
            __extra: "kept",
        },
        invalid: { user: { id: 7, email: "ada@example.com", role: 42 } },
    },
    {
        name: "message response",
        schema: messageResponseSchema,
        valid: { message: "done", __extra: "kept" },
        invalid: { message: 42 },
    },
    {
        name: "recovery code verification",
        schema: verifyRecoveryCodeResponseSchema,
        valid: { valid: true, __extra: "kept" },
        invalid: { valid: "yes" },
    },
    {
        name: "user summary",
        schema: userSummarySchema,
        valid: {
            balance: 1250.5,
            totalDue: 100,
            totalFees: 10,
            currency: "HNL",
            __extra: "kept",
        },
        invalid: { balance: {}, currency: "HNL" },
    },
    {
        name: "user contracts response",
        schema: userContractsResponseSchema,
        valid: {
            contracts: [
                {
                    id: 16,
                    guid: "g-16",
                    lot_name: "Lote 011",
                    status: "approved",
                    __contract_extra: "kept",
                },
            ],
            __extra: "kept",
        },
        invalid: { contracts: "not-an-array" },
    },
    {
        name: "clients portfolio response",
        schema: clientsPortfolioResponseSchema,
        valid: {
            clients: [
                {
                    id: 10,
                    full_name: "Milton Perez",
                    email: "milton@example.com",
                    contracts: [
                        {
                            id: 16,
                            guid: "g-16",
                            lot_name: "Lote 011",
                            project_name: "Mar de Plata",
                            status: "approved",
                        },
                    ],
                    state: "active",
                    __client_extra: "kept",
                },
            ],
            summary: {
                clients: 1,
                contracts: 1,
                in_reservation: 0,
                prospects: 0,
            },
            seller: { id: 5, full_name: "Sergio Peralta" },
            pagination: { total: 1 },
            __extra: "kept",
        },
        invalid: {
            clients: [{ id: 10, contracts: "not-an-array" }],
        },
    },
    {
        name: "reassign clients response",
        schema: reassignClientsResponseSchema,
        valid: {
            reassigned: 2,
            remaining: 0,
            message: "Clientes reasignados",
            __extra: "kept",
        },
        invalid: { reassigned: {}, remaining: 0 },
    },
    {
        name: "user payments response",
        schema: userPaymentsResponseSchema,
        valid: {
            payments: [
                {
                    id: 30,
                    contract_id: 16,
                    amount: 500,
                    interest_amount: 0,
                    paid_amount: 500,
                    due_date: "2026-01-01",
                    status: "paid",
                    __payment_extra: "kept",
                },
            ],
            __extra: "kept",
        },
        invalid: { payments: "not-an-array" },
    },
];

describe.each(schemaCases)("$name schema", ({ schema, valid, invalid }) => {
    it("accepts a valid payload and preserves extra fields", () => {
        const result = schema.safeParse(valid);

        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(result.data).toMatchObject({ __extra: "kept" });
    });

    it("rejects a payload with invalid fields", () => {
        expect(schema.safeParse(invalid).success).toBe(false);
    });
});

describe("users schemas compatibility", () => {
    it("preserves extra fields on nested rows", () => {
        const portfolio = clientsPortfolioResponseSchema.parse({
            clients: [
                {
                    id: 10,
                    full_name: "Milton Perez",
                    email: "milton@example.com",
                    state: "active",
                    contracts: [],
                    __client_extra: "kept",
                },
            ],
        }) as Record<string, unknown>;
        const clients = portfolio.clients as Array<Record<string, unknown>>;
        expect(clients[0]?.__client_extra).toBe("kept");

        const payments = userPaymentsResponseSchema.parse({
            payments: [
                {
                    id: 30,
                    amount: 500,
                    interest_amount: 0,
                    paid_amount: 500,
                    due_date: "2026-01-01",
                    status: "paid",
                    __payment_extra: "kept",
                },
            ],
        }) as { payments: Array<Record<string, unknown>> };
        expect(payments.payments[0]?.__payment_extra).toBe("kept");
    });

    it("accepts the alternate response shapes handled by consumers", () => {
        const completeUser = {
            id: 7,
            full_name: "Ada Lovelace",
            email: "ada@example.com",
            role: "seller",
            status: "active",
        };
        expect(userResponseSchema.safeParse(completeUser).success).toBe(true);
        expect(
            userResponseSchema.safeParse({
                data: completeUser,
                message: "ok",
            }).success
        ).toBe(true);
        expect(
            clientsPortfolioResponseSchema.safeParse({
                data: { clients: [], summary: null, pagination: null },
            }).success
        ).toBe(true);
        expect(
            userPaymentsResponseSchema.safeParse([
                {
                    id: 30,
                    amount: 500,
                    interest_amount: 0,
                    paid_amount: 500,
                    due_date: "2026-01-01",
                    status: "paid",
                },
            ]).success
        ).toBe(true);
    });

    it("rejects empty payloads and missing relied-upon fields", () => {
        for (const { schema, name } of schemaCases) {
            expect(schema.safeParse({}).success, `${name} accepts {}`).toBe(false);
        }

        expect(
            userSchema.safeParse({ id: 7, email: "ada@example.com" }).success
        ).toBe(false);
        expect(
            userSchema.safeParse({
                id: 7,
                full_name: "Ada Lovelace",
                email: "ada@example.com",
                role: "seller",
                status: "active",
            }).success
        ).toBe(true);
        expect(
            userListResponseSchema.safeParse({ pagination: { total: 0 } }).success
        ).toBe(false);
        expect(
            userResponseSchema.safeParse({ full_name: "Ada Lovelace" }).success
        ).toBe(false);
        expect(
            clientsPortfolioResponseSchema.safeParse({
                clients: [
                    { id: 10, contracts: [] },
                ],
            }).success
        ).toBe(false);
        expect(
            clientsPortfolioResponseSchema.safeParse({
                clients: [
                    {
                        id: 10,
                        full_name: "Milton Perez",
                        email: "milton@example.com",
                        state: "active",
                        contracts: [{ id: 16, lot_name: "Lote 011", project_name: "Mar de Plata" }],
                    },
                ],
            }).success
        ).toBe(true);
        expect(
            userPaymentsResponseSchema.safeParse({
                payments: [{ id: 30, status: "paid" }],
            }).success
        ).toBe(false);
    });
});

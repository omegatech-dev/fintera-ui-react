import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/apiClient", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { apiClient } from "../../lib/apiClient";
import {
  bankDeleteResponseSchema,
  bankResponseSchema,
  banksListResponseSchema,
  clearBanksCache,
  financingBanksApi,
  normalizeBank,
  normalizeBankList,
} from "./api";

beforeEach(() => {
  vi.clearAllMocks();
  clearBanksCache();
});

describe("bank normalization", () => {
  it("normalizes the registry fields and drops malformed rows", () => {
    expect(
      normalizeBank({
        id: 2,
        name: " Banco Atlántida ",
        reference_down_payment_percent: "15.5",
        active: true,
      })
    ).toEqual({
      id: 2,
      name: "Banco Atlántida",
      reference_down_payment_percent: 15.5,
      active: true,
    });
    expect(normalizeBank({ id: "nope", name: "Invalid" })).toBeNull();
    expect(normalizeBank({ id: 3, name: "" })).toBeNull();
    expect(normalizeBankList({ banks: [{ id: 1, name: "BAC", active: false }] }))
      .toEqual([
        {
          id: 1,
          name: "BAC",
          reference_down_payment_percent: 0,
          active: false,
        },
      ]);
  });

  it("accepts a legacy reference_percent field", () => {
    expect(
      normalizeBank({ id: 4, name: "Legacy", reference_percent: 12 })
    ).toMatchObject({ reference_down_payment_percent: 12 });
  });
});

describe("financingBanksApi", () => {
  it("lists and caches the admin registry", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      banks: [{ id: 1, name: "BAC", reference_down_payment_percent: 10 }],
    });

    const first = await financingBanksApi.list();
    const second = await financingBanksApi.list();

    expect(first).toEqual(second);
    expect(apiClient.get).toHaveBeenCalledTimes(1);
    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/banks", {
      schema: banksListResponseSchema,
    });
  });

  it("lists the active-only public registry", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ banks: [{ id: 1, name: "BAC" }] });

    await financingBanksApi.listPublic();

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/public/banks", {
      schema: banksListResponseSchema,
    });
  });

  it("creates a bank and clears the cache", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      bank: {
        id: 5,
        name: "Ficohsa",
        reference_down_payment_percent: 10,
        active: true,
      },
    });

    const created = await financingBanksApi.create({
      name: "Ficohsa",
      reference_down_payment_percent: 10,
      active: true,
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/banks",
      expect.objectContaining({ name: "Ficohsa" }),
      expect.objectContaining({
        invalidate: ["/api/v1/banks", "/api/v1/public/banks"],
        schema: bankResponseSchema,
      })
    );
    expect(created).toMatchObject({ id: 5, name: "Ficohsa" });
  });

  it("updates and deactivates a bank", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({
      bank: { id: 5, name: "Ficohsa", active: false },
    });
    vi.mocked(apiClient.delete).mockResolvedValue({ message: "Banco desactivado" });

    await financingBanksApi.update(5, { active: false });
    await financingBanksApi.deactivate(5);

    expect(apiClient.patch).toHaveBeenCalledWith(
      "/api/v1/banks/5",
      { active: false },
      expect.objectContaining({ schema: bankResponseSchema })
    );
    expect(apiClient.delete).toHaveBeenCalledWith(
      "/api/v1/banks/5",
      expect.objectContaining({
        invalidate: ["/api/v1/banks", "/api/v1/public/banks"],
        schema: bankDeleteResponseSchema,
      })
    );
  });
});

describe("bank schemas", () => {
  it("accepts valid list and single-bank payloads and preserves extra fields", () => {
    const list = banksListResponseSchema.safeParse({
      banks: [
        {
          id: 1,
          name: "BAC",
          reference_down_payment_percent: 10,
          active: true,
          created_at: "2026-11-27T10:00:00Z",
          future_field: "keep me",
        },
      ],
      request_id: "req-1",
    });

    expect(list.success).toBe(true);
    if (!list.success || !("banks" in list.data)) return;
    expect(list.data.banks).toEqual([
      expect.objectContaining({ id: 1, future_field: "keep me" }),
    ]);
    expect(list.data.request_id).toBe("req-1");

    const single = bankResponseSchema.safeParse({
      bank: { id: 5, name: "Ficohsa", active: false, extra: "keep me" },
    });
    expect(single.success).toBe(true);
    if (!single.success || !("bank" in single.data)) return;
    expect(single.data.bank).toEqual(
      expect.objectContaining({ extra: "keep me" })
    );
  });

  it("accepts the legacy list wrappers and reference alias", () => {
    expect(
      banksListResponseSchema.safeParse({
        data: [{ id: 2, name: "Legacy", reference_percent: "12.5" }],
      }).success
    ).toBe(true);
    expect(
      banksListResponseSchema.safeParse([
        { id: 3, name: "Plain", active: true },
      ]).success
    ).toBe(true);
  });

  it("rejects invalid bank payloads", () => {
    expect(banksListResponseSchema.safeParse({ items: [] }).success).toBe(false);
    expect(
      banksListResponseSchema.safeParse({ banks: [{ name: "No id" }] }).success
    ).toBe(false);
    expect(
      banksListResponseSchema.safeParse({
        banks: [{ id: 1, name: "BAC", reference_down_payment_percent: {} }],
      }).success
    ).toBe(false);
    expect(
      bankResponseSchema.safeParse({ bank: { id: 5 } }).success
    ).toBe(false);
    expect(bankDeleteResponseSchema.safeParse({}).success).toBe(false);
    expect(
      bankDeleteResponseSchema.safeParse({ message: 42 }).success
    ).toBe(false);
  });

  it("accepts the deactivate message and preserves extra fields", () => {
    const parsed = bankDeleteResponseSchema.safeParse({
      message: "Banco desactivado",
      audit_id: 9,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.message).toBe("Banco desactivado");
    expect(parsed.data.audit_id).toBe(9);
  });
});

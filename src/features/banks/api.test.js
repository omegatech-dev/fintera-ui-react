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
    apiClient.get.mockResolvedValue({
      banks: [{ id: 1, name: "BAC", reference_down_payment_percent: 10 }],
    });

    const first = await financingBanksApi.list();
    const second = await financingBanksApi.list();

    expect(first).toEqual(second);
    expect(apiClient.get).toHaveBeenCalledTimes(1);
    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/banks");
  });

  it("lists the active-only public registry", async () => {
    apiClient.get.mockResolvedValue({ banks: [{ id: 1, name: "BAC" }] });

    await financingBanksApi.listPublic();

    expect(apiClient.get).toHaveBeenCalledWith("/api/v1/public/banks");
  });

  it("creates a bank and clears the cache", async () => {
    apiClient.post.mockResolvedValue({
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
      })
    );
    expect(created).toMatchObject({ id: 5, name: "Ficohsa" });
  });

  it("updates and deactivates a bank", async () => {
    apiClient.patch.mockResolvedValue({
      bank: { id: 5, name: "Ficohsa", active: false },
    });
    apiClient.delete.mockResolvedValue({ message: "Banco desactivado" });

    await financingBanksApi.update(5, { active: false });
    await financingBanksApi.deactivate(5);

    expect(apiClient.patch).toHaveBeenCalledWith(
      "/api/v1/banks/5",
      { active: false },
      expect.anything()
    );
    expect(apiClient.delete).toHaveBeenCalledWith(
      "/api/v1/banks/5",
      expect.objectContaining({
        invalidate: ["/api/v1/banks", "/api/v1/public/banks"],
      })
    );
  });
});

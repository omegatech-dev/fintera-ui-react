import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    financingBanksApi: {
      list: vi.fn(),
      listPublic: vi.fn(),
    },
  };
});

import { financingBanksApi } from "../api";
import { useFinancingBanks } from "./useFinancingBanks";

const BANKS = [
  {
    id: 1,
    name: "BAC Credomatic",
    reference_down_payment_percent: 10,
    active: true,
  },
  {
    id: 2,
    name: "Banco Atlántida",
    reference_down_payment_percent: 15,
    active: true,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useFinancingBanks", () => {
  it("loads the admin registry by default", async () => {
    financingBanksApi.list.mockResolvedValue(BANKS);

    const { result } = renderHook(() => useFinancingBanks());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual(BANKS);
    expect(result.current.isEmpty).toBe(false);
    expect(financingBanksApi.list).toHaveBeenCalledTimes(1);
    expect(financingBanksApi.listPublic).not.toHaveBeenCalled();
  });

  it("uses the public active-only listing when requested", async () => {
    financingBanksApi.listPublic.mockResolvedValue(BANKS);

    const { result } = renderHook(() =>
      useFinancingBanks({ activeOnly: true })
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(financingBanksApi.listPublic).toHaveBeenCalledTimes(1);
    expect(financingBanksApi.list).not.toHaveBeenCalled();
  });

  it("reports an empty registry", async () => {
    financingBanksApi.list.mockResolvedValue([]);

    const { result } = renderHook(() => useFinancingBanks());

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual([]);
    expect(result.current.isEmpty).toBe(true);
  });

  it("keeps the error and retries the request", async () => {
    financingBanksApi.list
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(BANKS);

    const { result } = renderHook(() => useFinancingBanks());

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.banks).toEqual([]);
    expect(result.current.error).toBeInstanceOf(Error);

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual(BANKS);
    expect(financingBanksApi.list).toHaveBeenCalledTimes(2);
  });
});

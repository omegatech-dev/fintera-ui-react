import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { banksListResponseSchema } from "../api";
import { useFinancingBanks } from "./useFinancingBanks";

const apiGetMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/apiClient")>();
  return {
    ...actual,
    apiClient: { ...actual.apiClient, get: apiGetMock },
  };
});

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

const RAW_BANKS = { banks: BANKS };

beforeEach(() => {
  vi.clearAllMocks();
  apiGetMock.mockReset();
});

afterEach(cleanup);

describe("useFinancingBanks", () => {
  it("loads the admin registry by default", async () => {
    apiGetMock.mockResolvedValue(RAW_BANKS);

    const { result } = renderHook(() => useFinancingBanks());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual(BANKS);
    expect(result.current.isEmpty).toBe(false);
    expect(apiGetMock).toHaveBeenCalledTimes(1);
    expect(apiGetMock).toHaveBeenCalledWith(
      "/api/v1/banks",
      expect.objectContaining({ schema: banksListResponseSchema })
    );
    expect(apiGetMock).not.toHaveBeenCalledWith(
      "/api/v1/public/banks",
      expect.anything()
    );
  });

  it("uses the public active-only listing when requested", async () => {
    apiGetMock.mockResolvedValue(RAW_BANKS);

    const { result } = renderHook(() =>
      useFinancingBanks({ activeOnly: true })
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual(BANKS);
    expect(apiGetMock).toHaveBeenCalledTimes(1);
    expect(apiGetMock).toHaveBeenCalledWith(
      "/api/v1/public/banks",
      expect.objectContaining({ schema: banksListResponseSchema })
    );
    expect(apiGetMock).not.toHaveBeenCalledWith(
      "/api/v1/banks",
      expect.anything()
    );
  });

  it("reports an empty registry", async () => {
    apiGetMock.mockResolvedValue({ banks: [] });

    const { result } = renderHook(() => useFinancingBanks());

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual([]);
    expect(result.current.isEmpty).toBe(true);
  });

  it("keeps the error and retries the request", async () => {
    apiGetMock
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(RAW_BANKS);

    const { result } = renderHook(() => useFinancingBanks());

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.banks).toEqual([]);
    expect(result.current.error).toBeInstanceOf(Error);

    await act(async () => {
      result.current.retry();
    });

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.banks).toEqual(BANKS);
    expect(apiGetMock).toHaveBeenCalledTimes(2);
  });
});

import { describe, expect, it, vi } from "vitest";
import {
  authApi,
  authMessageResponseSchema,
  authSessionSchema,
} from "./api";
import { apiClient } from "@/lib/apiClient";

const { postMock } = vi.hoisted(() => ({
  postMock: vi.fn().mockResolvedValue({}),
}));

vi.mock("@/lib/apiClient", () => ({
  apiClient: {
    post: postMock,
  },
}));

describe("authApi.impersonate", () => {
  it("posts to the user impersonate endpoint", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      token: "t",
      user: { id: 7, role: "seller" },
    });

    const result = await authApi.impersonate(7);

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/users/7/impersonate",
      undefined,
      { schema: authSessionSchema }
    );
    expect(result).toEqual({ token: "t", user: { id: 7, role: "seller" } });
  });
});

describe("authApi session calls", () => {
  it("logs in with credentials and validates the session response", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      token: "access",
      refresh_token: "refresh",
      user: { id: 7, role: "seller" },
    });

    await authApi.login({ email: "ana@acme.test", password: "secret" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/auth/login",
      { email: "ana@acme.test", password: "secret" },
      { schema: authSessionSchema }
    );
  });

  it("refreshes with the refresh token and validates the session response", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      token: "access",
      user: { id: 7, role: "seller" },
    });

    await authApi.refresh("refresh");

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/auth/refresh",
      { refresh_token: "refresh" },
      { schema: authSessionSchema }
    );
  });

  it("validates the logout message response", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      message: "Sesión cerrada exitosamente",
    });

    const result = await authApi.logout();

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/auth/logout",
      undefined,
      { schema: authMessageResponseSchema }
    );
    expect(result).toEqual({ message: "Sesión cerrada exitosamente" });
  });
});

describe("auth schemas", () => {
  it("accepts a valid session and preserves extra fields", () => {
    const parsed = authSessionSchema.safeParse({
      token: "access",
      refresh_token: null,
      user: { id: 7, role: "seller", future_field: "keep me" },
      expires_in: 3600,
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.user.future_field).toBe("keep me");
    expect(parsed.data.expires_in).toBe(3600);
  });

  it("accepts a session without a refresh token", () => {
    expect(
      authSessionSchema.safeParse({
        token: "access",
        user: { id: 7, role: "seller" },
      }).success
    ).toBe(true);
  });

  it("rejects invalid session payloads", () => {
    expect(authSessionSchema.safeParse({}).success).toBe(false);
    expect(
      authSessionSchema.safeParse({ token: 123, user: { id: 7 } }).success
    ).toBe(false);
    expect(authSessionSchema.safeParse({ token: "access" }).success).toBe(false);
    expect(
      authSessionSchema.safeParse({ token: "access", user: "nope" }).success
    ).toBe(false);
    expect(
      authSessionSchema.safeParse({
        token: "access",
        user: { id: 7 },
      }).success
    ).toBe(false);
    expect(
      authSessionSchema.safeParse({
        token: "access",
        user: { role: "seller" },
      }).success
    ).toBe(false);
    expect(
      authSessionSchema.safeParse({
        token: "access",
        user: { id: 7, role: 42 },
      }).success
    ).toBe(false);
    expect(
      authSessionSchema.safeParse({
        token: "access",
        user: { id: 7, role: "seller" },
      }).success
    ).toBe(true);
  });

  it("validates the message response and accepts extra fields", () => {
    const parsed = authMessageResponseSchema.safeParse({
      message: "ok",
      trace_id: "trace-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.trace_id).toBe("trace-1");
    expect(authMessageResponseSchema.safeParse({}).success).toBe(false);
    expect(
      authMessageResponseSchema.safeParse({ message: 42 }).success
    ).toBe(false);
  });
});

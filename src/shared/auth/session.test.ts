/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  IMPERSONATION_STORAGE_KEY,
  clearImpersonatorSession,
  clearStoredSession,
  getStoredToken,
  normalizeAccessToken,
  normalizeRefreshToken,
  normalizeStoredUser,
  readImpersonatorSession,
  readStoredSession,
  writeImpersonatorSession,
  writeStoredSession,
} from "./session";

const ADMIN = { id: 99, role: "admin", full_name: "Admin" };
const JWT =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI5OSJ9.c2lnbmF0dXJlLXNpZ25hdHVyZQ";

const seed = ({
  token = "admin-token",
  user = ADMIN,
  refresh = "admin-refresh",
}: { token?: string; user?: unknown; refresh?: string } = {}) => {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("refresh_token", refresh);
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("normalizeAccessToken", () => {
  it("accepts opaque tokens and real JWTs", () => {
    expect(normalizeAccessToken("admin-token")).toBe("admin-token");
    expect(normalizeAccessToken("stored-token")).toBe("stored-token");
    expect(normalizeAccessToken(JWT)).toBe(JWT);
  });

  it("rejects markup, whitespace, objects and empty values", () => {
    expect(normalizeAccessToken("<script>alert(1)</script>")).toBeNull();
    expect(normalizeAccessToken("a b")).toBeNull();
    expect(normalizeAccessToken("line\nbreak")).toBeNull();
    expect(normalizeAccessToken("")).toBeNull();
    expect(normalizeAccessToken("   ")).toBeNull();
    expect(normalizeAccessToken(123)).toBeNull();
    expect(normalizeAccessToken({ token: "x" })).toBeNull();
    expect(normalizeAccessToken(["x"])).toBeNull();
    expect(normalizeAccessToken("x".repeat(8193))).toBeNull();
  });
});

describe("normalizeRefreshToken", () => {
  it("accepts opaque refresh tokens with unusual characters", () => {
    expect(normalizeRefreshToken("admin-refresh")).toBe("admin-refresh");
    expect(normalizeRefreshToken("abc:def_ghi")).toBe("abc:def_ghi");
  });

  it("rejects whitespace and non-strings", () => {
    expect(normalizeRefreshToken("a b")).toBeNull();
    expect(normalizeRefreshToken("")).toBeNull();
    expect(normalizeRefreshToken(null)).toBeNull();
    expect(normalizeRefreshToken({})).toBeNull();
  });
});

describe("normalizeStoredUser", () => {
  it("rejects values that are not plain objects", () => {
    expect(normalizeStoredUser(null)).toBeNull();
    expect(normalizeStoredUser("string")).toBeNull();
    expect(normalizeStoredUser(42)).toBeNull();
    expect(normalizeStoredUser([{ id: 1 }])).toBeNull();
  });

  it("is identity for a valid stored user", () => {
    const normalized = normalizeStoredUser(ADMIN);
    expect(normalized).toEqual(ADMIN);
    expect(JSON.stringify(normalized)).toBe(JSON.stringify(ADMIN));
  });

  it("drops prototype-polluting keys and keeps the rest", () => {
    const payload = JSON.parse(
      '{"id":1,"role":"admin","full_name":"Ana","__proto__":{"polluted":true},"constructor":{"x":1},"prototype":"y"}'
    );
    const normalized = normalizeStoredUser(payload);

    expect(normalized).toEqual({ id: 1, role: "admin", full_name: "Ana" });
    expect((Object.prototype as unknown as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("preserves unknown and nested fields", () => {
    const payload = {
      id: 4,
      ID: 4,
      profile_picture_thumb: "https://cdn.test/a.webp",
      identity: "0801199012345",
      rtn: "08011990123456",
      address: "Tegucigalpa",
      preferences: { theme: "dark" },
      tags: ["a", "b"],
    };

    expect(normalizeStoredUser(payload)).toEqual(payload);
  });

  it("coerces the security-relevant fields", () => {
    expect(normalizeStoredUser({ id: "4", role: "ADMIN" })).toEqual({
      id: 4,
      role: "admin",
    });
    expect(normalizeStoredUser({ id: 4, role: "<script>" })).toEqual({
      id: 4,
      role: "user",
    });
    expect(
      normalizeStoredUser({ id: 4, must_change_password: "false" })
    ).toEqual({ id: 4, must_change_password: false });
    expect(normalizeStoredUser({ id: 4, locale: "constructor" })).toEqual({
      id: 4,
    });
    expect(normalizeStoredUser({ id: 4, locale: "en" })).toEqual({
      id: 4,
      locale: "en",
    });
  });

  it("requires an id or ID", () => {
    expect(normalizeStoredUser({ role: "admin" })).toBeNull();
    expect(normalizeStoredUser({ ID: "9" })).toEqual({ ID: 9 });
  });

  it("strips control characters and caps long strings", () => {
    const normalized = normalizeStoredUser({
      id: 1,
      full_name: `A\u0000na` + "x".repeat(2000),
    });
    expect(normalized?.full_name?.startsWith("Ana")).toBe(true);
    expect(normalized?.full_name?.length).toBe(1024);
  });
});

describe("session persistence", () => {
  it("reads a valid stored session", () => {
    seed();
    expect(readStoredSession()).toEqual({
      token: "admin-token",
      user: ADMIN,
      refreshToken: "admin-refresh",
    });
  });

  it("returns null when a key is missing", () => {
    localStorage.setItem("token", "admin-token");
    expect(readStoredSession()).toBeNull();
  });

  it("returns null for a malformed or hostile session", () => {
    seed({ user: { role: "admin" } });
    expect(readStoredSession()).toBeNull();

    seed();
    localStorage.setItem("user", "{not json");
    expect(readStoredSession()).toBeNull();

    seed({ token: "<script>alert(1)</script>" });
    expect(readStoredSession()).toBeNull();
  });

  it("writes a normalized session", () => {
    expect(
      writeStoredSession({
        token: "seller-token",
        user: { id: 7, role: "SELLER", full_name: " Ana " },
        refreshToken: "seller-refresh",
      })
    ).toBe(true);

    expect(localStorage.getItem("token")).toBe("seller-token");
    expect(JSON.parse(localStorage.getItem("user") ?? "null")).toEqual({
      id: 7,
      role: "seller",
      full_name: "Ana",
    });
    expect(localStorage.getItem("refresh_token")).toBe("seller-refresh");
  });

  it("refuses a partial write when the token or user is invalid", () => {
    expect(
      writeStoredSession({ token: "<bad>", user: ADMIN, refreshToken: "r" })
    ).toBe(false);
    expect(
      writeStoredSession({ token: "good", user: { role: "admin" }, refreshToken: "r" })
    ).toBe(false);
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("clears a stale refresh token when none is provided", () => {
    seed();
    writeStoredSession({
      token: "admin-token",
      user: ADMIN,
      refreshToken: null,
    });
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });

  it("clears the stored session", () => {
    seed();
    clearStoredSession();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });

  it("never returns an unsafe persisted token to the API client", () => {
    localStorage.setItem("token", "<img src=x onerror=alert(1)>");
    expect(getStoredToken()).toBeNull();

    localStorage.setItem("token", "stored-token");
    expect(getStoredToken()).toBe("stored-token");
  });
});

describe("impersonation stash", () => {
  it("round-trips an object through the pinned wire shape", () => {
    expect(
      writeImpersonatorSession({
        token: "admin-token",
        user: ADMIN,
        refreshToken: "admin-refresh",
      })
    ).toBe(true);

    const raw = JSON.parse(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY) ?? "null");
    expect(raw).toEqual({
      token: "admin-token",
      refresh_token: "admin-refresh",
      user: JSON.stringify(ADMIN),
    });

    expect(readImpersonatorSession()).toEqual({
      token: "admin-token",
      user: ADMIN,
      refreshToken: "admin-refresh",
    });
  });

  it("refuses to stash a poisoned session", () => {
    expect(
      writeImpersonatorSession({ token: "<bad>", user: ADMIN, refreshToken: "r" })
    ).toBe(false);
    expect(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY)).toBeNull();
  });

  it("returns null for a poisoned stash", () => {
    sessionStorage.setItem(IMPERSONATION_STORAGE_KEY, JSON.stringify({ token: "<x>" }));
    expect(readImpersonatorSession()).toBeNull();

    sessionStorage.setItem(IMPERSONATION_STORAGE_KEY, "{not json");
    expect(readImpersonatorSession()).toBeNull();
  });

  it("clears the stash", () => {
    writeImpersonatorSession({
      token: "admin-token",
      user: ADMIN,
      refreshToken: "admin-refresh",
    });
    clearImpersonatorSession();
    expect(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY)).toBeNull();
  });
});

/**
 * @vitest-environment jsdom
 */
import { useContext } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthContext, { AuthProvider } from "../AuthContext";

const ADMIN = { id: 99, role: "admin", full_name: "Admin" };
const nowInSeconds = () => Math.floor(Date.now() / 1000);

const base64url = (value) =>
  btoa(JSON.stringify(value))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

// A real, decodable JWT so the production isTokenExpired/jwtDecode path runs.
const tokenExpiringAt = (exp) =>
  `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: "99", exp })}.signature`;

const seedStorage = ({
  token = tokenExpiringAt(nowInSeconds() + 3600),
  user = ADMIN,
  refresh = "admin-refresh",
} = {}) => {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("refresh_token", refresh);
};

const refreshedSession = (body) => ({
  ok: true,
  status: 200,
  headers: { get: () => "application/json" },
  text: async () => JSON.stringify(body),
});

let fetchMock;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

const mountProvider = async () => {
  let current = null;
  const Capture = () => {
    current = useContext(AuthContext);
    return null;
  };
  render(
    <AuthProvider>
      <Capture />
    </AuthProvider>
  );
  await waitFor(() => expect(current?.loading).toBe(false));
  return () => current;
};

describe("AuthContext stored session validation", () => {
  it("hydrates a valid stored session unchanged", async () => {
    seedStorage();
    const auth = await mountProvider();

    expect(auth().user).toEqual(ADMIN);
    expect(auth().token).toBe(localStorage.getItem("token"));
    expect(localStorage.getItem("refresh_token")).toBe("admin-refresh");
  });

  it("discards a stored user without an id", async () => {
    seedStorage({
      user: { role: "admin", full_name: "<img src=x onerror=alert(1)>" },
    });

    const auth = await mountProvider();

    expect(auth().user).toBeNull();
    expect(auth().loading).toBe(false);
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });

  it("discards a hostile stored token", async () => {
    seedStorage({ token: "<script>alert(1)</script>" });
    const auth = await mountProvider();

    expect(auth().user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("does not persist a hostile refresh payload", async () => {
    seedStorage({ token: tokenExpiringAt(nowInSeconds() - 120) });
    fetchMock.mockResolvedValueOnce(
      refreshedSession({ token: "<img src=x onerror=alert(1)>", user: ADMIN })
    );

    const auth = await mountProvider();

    expect(auth().user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("refreshes an expired but well-formed token instead of signing out", async () => {
    seedStorage({ token: tokenExpiringAt(nowInSeconds() - 120) });
    const nextToken = tokenExpiringAt(nowInSeconds() + 7200);
    fetchMock.mockResolvedValueOnce(
      refreshedSession({
        token: nextToken,
        user: ADMIN,
        refresh_token: "admin-refresh-2",
      })
    );

    const auth = await mountProvider();

    expect(auth().user).toEqual(ADMIN);
    expect(localStorage.getItem("token")).toBe(nextToken);
    expect(localStorage.getItem("refresh_token")).toBe("admin-refresh-2");
  });

  it("coerces the security-relevant session fields", async () => {
    seedStorage({ user: { id: "7", role: "ADMIN", must_change_password: "false" } });

    const auth = await mountProvider();

    expect(auth().user).toEqual({
      id: 7,
      role: "admin",
      must_change_password: false,
    });
  });
});

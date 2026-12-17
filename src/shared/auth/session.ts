import { normalizeRole } from "./roles";
import { isSupportedLocale } from "../utils/localeCodes";

/**
 * Session keys are part of the public contract of the app (the customer portal
 * reads them in another app) and the impersonation stash is pinned by tests, so
 * this module never renames them.
 */
const SESSION_KEYS = {
  token: "token",
  user: "user",
  refreshToken: "refresh_token",
};

export const IMPERSONATION_STORAGE_KEY = "impersonator_session";

export interface AuthUser {
  id?: string | number;
  ID?: string | number;
  role?: string;
  email?: string | null;
  full_name?: string | null;
  name?: string | null;
  address?: string | null;
  client_count?: number;
  clients_count?: number;
  confirmed_at?: string | null;
  created_at?: string | null;
  created_by?: string | number | null;
  creator?: string | null;
  creator_id?: string | number | null;
  creator_name?: string | null;
  creator_role?: string | null;
  credit_score?: number | null;
  historical_client?: boolean;
  identity?: string | null;
  is_active?: boolean;
  keyboard?: string | null;
  last_access_at?: string | null;
  last_login_at?: string | null;
  last_seen_at?: string | null;
  last_sign_in_at?: string | null;
  locale?: string | null;
  must_change_password?: boolean;
  note?: string | null;
  phone?: string | null;
  profile_picture?: string | null;
  profile_picture_thumb?: string | null;
  rtn?: string | null;
  score?: number | null;
  status?: string | null;
  type?: string | null;
  clients?: unknown[];
  total_clients?: number;
  [key: string]: unknown;
}

export interface StoredSession {
  token: string;
  user: AuthUser;
  refreshToken: string | null;
}

interface SessionInput {
  token?: unknown;
  user?: unknown;
  refreshToken?: unknown;
}

const TOKEN_MAX = 8192;
const STRING_MAX = 1024;
const USER_JSON_MAX = 32768;
const MAX_DEPTH = 3;
const MAX_ARRAY = 50;

const SAFE_TOKEN = /^[A-Za-z0-9._~+/=-]+$/;
const UNSAFE_WHITESPACE = /\s/;
const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Control characters (C0 + DEL) are never valid in a session value.
 */
const stripControlChars = (value: string): string => {
  let result = "";
  for (const char of value) {
    const code = char.codePointAt(0);
    if (code !== undefined && code > 31 && code !== 127) result += char;
  }
  return result;
};

const storage = (): Storage | null => (typeof window === "undefined" ? null : window.localStorage);
const sessionStorageArea = (): Storage | null =>
  typeof window === "undefined" ? null : window.sessionStorage;

export const normalizeAccessToken = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const token = value.trim();
  if (!token || token.length > TOKEN_MAX) return null;
  return SAFE_TOKEN.test(token) ? token : null;
};

export const normalizeRefreshToken = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const token = value.trim();
  if (!token || token.length > TOKEN_MAX) return null;
  if (UNSAFE_WHITESPACE.test(token) || stripControlChars(token) !== token) {
    return null;
  }
  return token;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const normalizeString = (value: string): string =>
  stripControlChars(value).trim().slice(0, STRING_MAX);

const toStoredBoolean = (value: unknown): boolean => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
  }
  return false;
};

const normalizeValue = (value: unknown, depth: number): unknown => {
  if (typeof value === "string") return normalizeString(value);
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean" || value === null) return value;
  if (depth >= MAX_DEPTH) return undefined;
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY)
      .map((item) => normalizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (BLOCKED_KEYS.has(key)) continue;
      const normalized = normalizeValue(value[key], depth + 1);
      if (normalized !== undefined) result[key] = normalized;
    }
    return result;
  }
  return undefined;
};

const normalizeId = (value: unknown): string | number | undefined => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed.slice(0, STRING_MAX);
};

export const normalizeStoredUser = (value: unknown): AuthUser | null => {
  if (!isPlainObject(value)) return null;

  const user = normalizeValue(value, 0) as Record<string, unknown> | null;
  if (!isPlainObject(user)) return null;

  if (user.role !== undefined) user.role = normalizeRole(user.role);
  if (user.must_change_password !== undefined) {
    user.must_change_password = toStoredBoolean(user.must_change_password);
  }
  if (user.id !== undefined) {
    const id = normalizeId(user.id);
    if (id === undefined) delete user.id;
    else user.id = id;
  }
  if (user.ID !== undefined) {
    const id = normalizeId(user.ID);
    if (id === undefined) delete user.ID;
    else user.ID = id;
  }
  if (user.locale !== undefined && !isSupportedLocale(user.locale)) {
    delete user.locale;
  }

  if (user.id === undefined && user.ID === undefined) return null;

  try {
  return JSON.stringify(user).length > USER_JSON_MAX ? null : (user as AuthUser);
  } catch {
    return null;
  }
};

const parseStoredUser = (raw: string): AuthUser | null => {
  if (typeof raw !== "string" || !raw) return null;
  try {
    return normalizeStoredUser(JSON.parse(raw));
  } catch {
    return null;
  }
};

export const hasStoredSession = () => {
  const area = storage();
  if (!area) return false;
  try {
    return Boolean(
      area.getItem(SESSION_KEYS.token) ||
        area.getItem(SESSION_KEYS.user) ||
        area.getItem(SESSION_KEYS.refreshToken)
    );
  } catch {
    return false;
  }
};

export const readStoredSession = (): StoredSession | null => {
  const area = storage();
  if (!area) return null;

  let rawToken;
  let rawUser;
  let rawRefresh;
  try {
    rawToken = area.getItem(SESSION_KEYS.token);
    rawUser = area.getItem(SESSION_KEYS.user);
    rawRefresh = area.getItem(SESSION_KEYS.refreshToken);
  } catch {
    return null;
  }

  // Mirrors initAuth's "all three keys present, else no session" rule.
  if (!rawToken || !rawUser || !rawRefresh) return null;

  const token = normalizeAccessToken(rawToken);
  const refreshToken = normalizeRefreshToken(rawRefresh);
  const user = parseStoredUser(rawUser);
  if (!token || !refreshToken || !user) return null;

  return { token, user, refreshToken };
};

export const writeStoredSession = ({
  token,
  user,
  refreshToken,
}: SessionInput = {}): boolean => {
  const area = storage();
  const nextToken = normalizeAccessToken(token);
  const nextUser = normalizeStoredUser(user);
  if (!area || !nextToken || !nextUser) return false;

  const nextRefresh = normalizeRefreshToken(refreshToken);
  try {
    area.setItem(SESSION_KEYS.token, nextToken);
    area.setItem(SESSION_KEYS.user, JSON.stringify(nextUser));
    if (nextRefresh) {
      area.setItem(SESSION_KEYS.refreshToken, nextRefresh);
    } else {
      // Never leave a foreign refresh token behind (an expired impersonated
      // access token must not refresh into the admin's session).
      area.removeItem(SESSION_KEYS.refreshToken);
    }
    return true;
  } catch {
    return false;
  }
};

export const clearStoredSession = (): void => {
  const area = storage();
  if (!area) return;
  try {
    area.removeItem(SESSION_KEYS.token);
    area.removeItem(SESSION_KEYS.user);
    area.removeItem(SESSION_KEYS.refreshToken);
  } catch {
    // Storage unavailable: nothing to clear.
  }
};

export const getStoredToken = (): string | null => {
  const area = storage();
  if (!area) return null;
  try {
    return normalizeAccessToken(area.getItem(SESSION_KEYS.token));
  } catch {
    return null;
  }
};

export const writeImpersonatorSession = ({
  token,
  user,
  refreshToken,
}: SessionInput = {}): boolean => {
  const area = sessionStorageArea();
  const nextToken = normalizeAccessToken(token);
  const nextUser = normalizeStoredUser(user);
  if (!area || !nextToken || !nextUser) return false;

  try {
    area.setItem(
      IMPERSONATION_STORAGE_KEY,
      JSON.stringify({
        token: nextToken,
        refresh_token: normalizeRefreshToken(refreshToken),
        user: JSON.stringify(nextUser),
      })
    );
    return true;
  } catch {
    return false;
  }
};

export const readImpersonatorSession = (): StoredSession | null => {
  const area = sessionStorageArea();
  if (!area) return null;

  let raw;
  try {
    raw = area.getItem(IMPERSONATION_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    const token = normalizeAccessToken(parsed?.token);
    const user =
      typeof parsed?.user === "string"
        ? normalizeStoredUser(JSON.parse(parsed.user))
        : normalizeStoredUser(parsed?.user);
    if (!token || !user) return null;
    return {
      token,
      user,
      refreshToken: normalizeRefreshToken(parsed?.refresh_token),
    };
  } catch {
    return null;
  }
};

export const clearImpersonatorSession = (): void => {
  const area = sessionStorageArea();
  if (!area) return;
  try {
    area.removeItem(IMPERSONATION_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
};

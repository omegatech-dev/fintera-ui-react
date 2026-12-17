import { createContext, useState, useEffect, useCallback, useMemo, useRef, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { jwtDecode } from "jwt-decode";
import { authApi } from "../features/auth/api";
import { setAuthToken } from "../lib/apiClient";
import { purgeApiCache } from "../lib/apiCache";
import { clearApiQueryCache } from "../shared/query/sessionCache";
import {
  IMPERSONATION_STORAGE_KEY,
  clearStoredSession,
  hasStoredSession,
  normalizeAccessToken,
  normalizeRefreshToken,
  normalizeStoredUser,
  readImpersonatorSession,
  readStoredSession,
  writeImpersonatorSession,
  writeStoredSession,
  type AuthUser,
  type StoredSession,
} from "../shared/auth/session";

// Stashed admin session while impersonating. sessionStorage (not localStorage)
// so closing the tab discards it: the impersonated login must not resurrect an
// admin session in a later browser run.
export { IMPERSONATION_STORAGE_KEY };

export interface AuthActionResult {
  success: boolean;
  error?: string;
  user?: AuthUser;
  status?: number | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  setUser: Dispatch<SetStateAction<AuthUser | null>>;
  loading: boolean;
  error: string | null;
  impersonating: boolean;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  logout: () => void;
  refresh: () => Promise<boolean>;
  impersonate: (userId: string | number) => Promise<AuthActionResult>;
  stopImpersonating: () => Promise<{ success: boolean }>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: false,
  error: null,
  impersonating: false,
  login: async () => ({ success: false, error: "auth.loginFailed" }),
  logout: () => { },
  refresh: async () => false,
  setUser: () => { },
  impersonate: async () => ({ success: false, error: "users.impersonationFailed" }),
  stopImpersonating: async () => ({ success: false }),
});

const errorStatus = (error: unknown): number | undefined => {
  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }
  return undefined;
};

const errorMessage = (error: unknown): string | undefined =>
  error instanceof Error ? error.message : undefined;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // Hydrate from the stash so a reload mid-impersonation keeps the banner. The
  // stash is validated, so a hand-edited value does not fake an impersonation.
  const [impersonating, setImpersonating] = useState(() =>
    Boolean(readImpersonatorSession())
  );
  // Guards the 401-restore path against re-entrancy (a burst of parallel 401s
  // must restore once) and against restoring again after it already failed.
  const impersonationRestoredRef = useRef(false);
  // The 401 effect is registered before stopImpersonating exists; this ref
  // keeps its handler current without re-subscribing on every identity change.
  const stopImpersonatingRef = useRef<(() => Promise<{ success: boolean }>) | null>(null);

  const isTokenExpired = useCallback((accessToken: string | null | undefined): boolean => {
    if (!accessToken) return true;
    try {
      const { exp } = jwtDecode<{ exp?: number }>(accessToken);
      // Add 30 second buffer before actual expiration
      return exp === undefined || Date.now() >= (exp * 1000) - 30000;
    } catch (error) {
      console.error('Token decode error:', error);
      return true;
    }
  }, []);

  const logout = useCallback(() => {
    clearApiQueryCache();
    void purgeApiCache();
    clearStoredSession();
    // Signing out while impersonating ends both sessions.
    window.sessionStorage.removeItem(IMPERSONATION_STORAGE_KEY);
    setImpersonating(false);
    impersonationRestoredRef.current = false;
    setAuthToken(null);
    setUser(null);
    setToken(null);
    setRefreshToken(null);
    setError(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      if (impersonating) {
        if (impersonationRestoredRef.current) return;
        impersonationRestoredRef.current = true;
        window.dispatchEvent(new CustomEvent('impersonation:auto-restored'));
        void stopImpersonatingRef.current?.();
        return;
      }
      logout();
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [impersonating, logout]);

  const refresh = useCallback(async (storedRefreshToken: string | null | undefined): Promise<boolean> => {
    if (!storedRefreshToken) {
      console.warn('No refresh token available');
      logout();
      return false;
    }

    try {
      const data = await authApi.refresh(storedRefreshToken) as {
        token?: unknown;
        user?: unknown;
        refresh_token?: unknown;
      };

      const nextToken = normalizeAccessToken(data?.token);
      const nextUser = normalizeStoredUser(data?.user);
      if (!nextToken || !nextUser) {
        console.error('Token refresh failed: invalid session payload');
        setError('Token refresh failed');
        logout();
        return false;
      }

      // Keep the current refresh token when the API does not rotate it.
      const nextRefresh =
        normalizeRefreshToken(data.refresh_token) ||
        normalizeRefreshToken(storedRefreshToken);

      if (!writeStoredSession({ token: nextToken, user: nextUser, refreshToken: nextRefresh })) {
        setError('Token refresh failed');
        logout();
        return false;
      }

      setRefreshToken(nextRefresh);
      setAuthToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);
      setError(null);
      return true;
    } catch (err) {
      console.error('Failed to refresh token:', err);
      setError(errorMessage(err) || 'Failed to refresh token');
      logout();
      return false;
    }
  }, [logout]);

  // Load tokens and user from localStorage on mount
  useEffect(() => {
    const initAuth = async () => {
      const stored: StoredSession | null = readStoredSession();

      if (stored) {
        try {
          // Check if token is expired
          if (isTokenExpired(stored.token)) {
            console.log('Token expired, refreshing...');
            const refreshed = await refresh(stored.refreshToken);

            if (!refreshed) {
              // Refresh failed, clear state
              setLoading(false);
              return;
            }
          } else {
            // Token is still valid
            setAuthToken(stored.token);
            setToken(stored.token);
            setUser(stored.user);
            setRefreshToken(stored.refreshToken);
            setError(null);
          }
        } catch (err) {
          console.error('Error initializing auth:', err);
          logout();
        }
      } else if (hasStoredSession()) {
        // Present but unusable: never trust a hand-edited or partial session.
        console.warn('Discarding invalid stored session');
        logout();
      }

      setLoading(false);
    };

    void initAuth();
  }, [isTokenExpired, refresh, logout]);

  // Set up automatic token refresh before expiration
  useEffect(() => {
    if (!token || !refreshToken) return;

    const checkAndRefresh = async () => {
      if (isTokenExpired(token)) {
        console.log('Token expired, auto-refreshing...');
        await refresh(refreshToken);
      }
    };

    // Check every 5 minutes
    const interval = setInterval(checkAndRefresh, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [token, refreshToken, isTokenExpired, refresh]);

  // Sync token with apiClient memory cache
  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const login = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    setLoading(true);
    setError(null);

    try {
      const data = await authApi.login({ email, password }) as {
        token?: unknown;
        user?: unknown;
        refresh_token?: unknown;
      };

      const nextToken = normalizeAccessToken(data?.token);
      const nextUser = normalizeStoredUser(data?.user);

      if (nextToken && nextUser) {
        const nextRefresh = normalizeRefreshToken(data.refresh_token);
        if (!writeStoredSession({ token: nextToken, user: nextUser, refreshToken: nextRefresh })) {
          const errorKey = 'auth.loginFailed';
          setError(errorKey);
          return { success: false, error: errorKey };
        }

            clearApiQueryCache();
        void purgeApiCache();
        setRefreshToken(nextRefresh);
        setAuthToken(nextToken);
        setToken(nextToken);
        setUser(nextUser);
        setError(null);

        return { success: true, user: nextUser };      } else {
        const errorKey = 'auth.loginFailed';
        setError(errorKey);
        return { success: false, error: errorKey };
      }
    } catch (err) {
      console.error('Login error:', err);
      let errorKey = 'auth.networkError';
      const status = errorStatus(err);
      if (status === 401) {
        errorKey = 'auth.invalidCredentials';
      } else if (status === 403) {
        errorKey = 'auth.accountDisabled';
      } else if (status === 429) {
        errorKey = 'auth.tooManyAttempts';
      } else if (status !== undefined && status >= 500) {
        errorKey = 'auth.serverError';
      }
      setError(errorKey);
      return { success: false, error: errorKey };
    } finally {
      setLoading(false);
    }
  }, []);

  const publishSession = useCallback(({
    token: nextToken,
    user: nextUser,
    refreshToken: nextRefresh,
  }: {
    token: unknown;
    user: unknown;
    refreshToken: unknown;
  }): boolean => {
    const token = normalizeAccessToken(nextToken);
    const user = normalizeStoredUser(nextUser);
    if (!token || !user) return false;

    const refresh = normalizeRefreshToken(nextRefresh);
    // writeStoredSession removes the refresh key when there is none, so an
    // expired impersonated access token cannot refresh into the admin session.
    if (!writeStoredSession({ token, user, refreshToken: refresh })) return false;

    setRefreshToken(refresh);
    setAuthToken(token);
    setToken(token);
    setUser(user);
    return true;
  }, []);

  const impersonate = useCallback(async (userId: string | number): Promise<AuthActionResult> => {
    if (!userId) return { success: false, error: 'users.impersonationFailed' };
    try {
      const data = await authApi.impersonate(userId) as {
        token?: unknown;
        user?: unknown;
        refresh_token?: unknown;
      };
      const nextToken = normalizeAccessToken(data?.token);
      const nextUser = normalizeStoredUser(data?.user);
      if (!nextToken || !nextUser) {
        return { success: false, error: 'users.impersonationFailed' };
      }
      // Stash only after the server approved the swap, so a rejected request
      // leaves no partial state. The stash keeps the existing wire shape
      // ({ token, refresh_token, user: <JSON string> }) but holds only
      // validated values.
      const current = readStoredSession();
      if (current) writeImpersonatorSession(current);
      // Every cached read is identity-scoped; drop in-memory reads.
        clearApiQueryCache();
      void purgeApiCache();
      if (!publishSession({ token: nextToken, user: nextUser, refreshToken: data.refresh_token })) {
        window.sessionStorage.removeItem(IMPERSONATION_STORAGE_KEY);
        return { success: false, error: 'users.impersonationFailed' };
      }
      setError(null);
      setImpersonating(true);
      impersonationRestoredRef.current = false;
      return { success: true, user: nextUser };
    } catch (err) {
      console.error('Impersonation error:', err);
      return {
        success: false,
        error: errorMessage(err) || 'users.impersonationFailed',
        status: errorStatus(err) ?? null,
      };
    }
  }, [publishSession]);

  const stopImpersonating = useCallback(async (): Promise<{ success: boolean }> => {
    const adminSession = readImpersonatorSession();
    window.sessionStorage.removeItem(IMPERSONATION_STORAGE_KEY);
    clearApiQueryCache();
    void purgeApiCache();
    setImpersonating(false);
    // impersonationRestoredRef is deliberately NOT reset here: this function
    // is the path the guard protects, and a 401 burst during the restore must
    // not re-enter it. It resets on the next impersonate().

    if (!adminSession) {
      logout();
      return { success: false };
    }

    if (!publishSession(adminSession)) {
      logout();
      return { success: false };
    }

    // The stash may predate the admin token's expiry; refresh before the UI
    // serves requests that would otherwise 401 into a full logout.
    if (isTokenExpired(adminSession.token)) {
      const refreshed = await refresh(adminSession.refreshToken);
      return { success: refreshed };
    }
    return { success: true };
  }, [isTokenExpired, logout, publishSession, refresh]);

  stopImpersonatingRef.current = stopImpersonating;

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    setUser,
    loading,
    error,
    impersonating,
    login,
    logout,
    refresh: () => refresh(refreshToken),
    impersonate,
    stopImpersonating
  }), [user, token, loading, error, impersonating, login, logout, refresh, refreshToken, impersonate, stopImpersonating]);

  return (
    <AuthContext.Provider
      value={value}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;

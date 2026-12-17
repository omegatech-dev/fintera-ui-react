import type { AuthContextValue } from "@/contexts/AuthContext";
import type { User } from "./types";

export function authValue({
  user = null,
  impersonating = false,
  impersonate,
}: {
  user?: User | null;
  impersonating?: boolean;
  impersonate?: AuthContextValue["impersonate"];
} = {}): AuthContextValue {
  return {
    user: user as AuthContextValue["user"],
    token: null,
    setUser: () => {},
    loading: false,
    error: null,
    impersonating,
    login: async () => ({ success: false }),
    logout: () => {},
    refresh: async () => false,
    impersonate: impersonate ?? (async () => ({ success: false })),
    stopImpersonating: async () => ({ success: false }),
  };
}

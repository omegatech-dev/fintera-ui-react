import { useState, useEffect, useMemo, useCallback, useRef, type ReactNode } from "react";
import useSWR from "swr";
import { brandingApi } from "../features/branding/api";
import { brandInitial } from "../features/branding/utils/brandInitial";
import {
  restoreBundledFavicon,
  setMonogramFavicon,
} from "../features/branding/utils/favicon";
import { apiQueryKey } from "@/shared/query/queryKeys";
import BrandingContext, { STORAGE_KEY, DEFAULT_BRANDING, type Branding } from "./branding";

const BRANDING_ENDPOINT = "/api/v1/branding";

const readCachedBranding = (): Branding | null => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.app_name === "string" && parsed.app_name) {
      return { ...DEFAULT_BRANDING, ...parsed } as Branding;
    }
  } catch {
    // Corrupted cache: ignore and use defaults
  }
  return null;
};

const resolveBrandingPayload = (
  payload: unknown,
  current: Branding
): Branding | null => {
  const envelope =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as { branding?: unknown })
      : null;
  const source = envelope?.branding !== undefined ? envelope.branding : payload;
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  const values = source as Record<string, unknown>;
  if (Object.keys(values).length === 0) return null;

  const next = { ...current };
  for (const key of Object.keys(DEFAULT_BRANDING) as (keyof Branding)[]) {
    const value = values[key];
    const normalized =
      value === undefined
        ? current[key]
        : typeof value === "string" || value === null
          ? value
          : undefined;
    if (normalized !== undefined) {
      (next as Record<string, unknown>)[key] = normalized;
    }
  }
  return next;
};

const brandingsEqual = (left: Branding, right: Branding): boolean =>
  (Object.keys(DEFAULT_BRANDING) as (keyof Branding)[]).every(
    (key) => left[key] === right[key]
  );

export const BrandingProvider = ({ children }: { children: ReactNode }) => {
  const [branding, setBranding] = useState(() => readCachedBranding() || DEFAULT_BRANDING);
  const brandingRef = useRef(branding);
  const hasAppliedRemote = useRef(false);
  const {
    data: remoteBranding,
    error: remoteError,
    isLoading,
    mutate,
  } = useSWR(apiQueryKey(BRANDING_ENDPOINT), () => brandingApi.get());
  const loading = isLoading && !remoteError;

  /**
   * Merge a branding payload into state and the local cache.
   *
   * Accepts either `{ branding: {...} }` (the API envelope) or the branding
   * object itself. Admin writes call this with the response of
   * `update`/`uploadLogo`/`deleteLogo`, which is authoritative: it must win
   * over a `GET` that may still be served from the 60 s HTTP cache.
   *
   * Merges over the current values so a partial write (for example a logo
   * upload that only returns `logo_url`) cannot wipe `app_name`, and only
   * known branding keys are accepted, so envelope fields such as `message`
   * never reach the state. `null` values are explicit clears.
   */
  const applyBranding = useCallback((payload: unknown): Branding | null => {
    const next = resolveBrandingPayload(payload, brandingRef.current);
    if (!next) return null;

    brandingRef.current = next;
    setBranding(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or unavailable: branding still works in memory
    }
    // Keep the query cache in sync so a later revalidation cannot resurrect
    // the stale GET that the authoritative write response just replaced.
    void mutate({ branding: next }, { revalidate: false });
    return next;
  }, [mutate]);

  const refresh = useCallback(async () => {
    try {
      const data = await mutate();
      if (!data) return null;
      hasAppliedRemote.current = true;
      return applyBranding(data);
    } catch (error) {
      // Keep cached/default branding; the API being down must never break the UI
      console.warn(
        "Branding unavailable, using defaults:",
        error instanceof Error ? error.message : error
      );
      return null;
    }
  }, [applyBranding, mutate]);

  useEffect(() => {
    if (remoteBranding === undefined || hasAppliedRemote.current) return;
    const candidate = resolveBrandingPayload(remoteBranding, brandingRef.current);
    if (!candidate) return;
    hasAppliedRemote.current = true;
    if (!brandingsEqual(candidate, brandingRef.current)) {
      applyBranding(remoteBranding);
    }
  }, [remoteBranding, applyBranding]);

  // Keep the browser tab title in sync with the configured name
  useEffect(() => {
    document.title = `${branding.app_name} - Dashboard`;
  }, [branding.app_name]);

  // Browser tab favicon: bundled icons by default, a generated monogram when
  // custom branding is active. The configured logo is a horizontal wordmark
  // (4:1) and must never become the favicon — see OpenSpec
  // `fix-branding-logo-refresh`.
  const isCustomBranding =
    Boolean(branding.logo_url || branding.logo_dark_url) ||
    branding.app_name !== DEFAULT_BRANDING.app_name;

  useEffect(() => {
    // The favicon is cosmetic; an unexpected canvas failure must never take
    // the app down, so any error falls back to the bundled icons.
    try {
      if (!isCustomBranding) {
        restoreBundledFavicon();
        return;
      }
      setMonogramFavicon(brandInitial(branding.app_name));
    } catch (error) {
      console.warn(
        "Favicon update failed, keeping bundled icons:",
        error instanceof Error ? error.message : error
      );
      restoreBundledFavicon();
    }
  }, [isCustomBranding, branding.app_name]);

  const value = useMemo(
    () => ({ branding, loading, refresh, applyBranding }),
    [branding, loading, refresh, applyBranding]
  );

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
};

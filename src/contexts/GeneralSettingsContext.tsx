import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import useSWR from "swr";
import { settingsApi } from "../features/settings/api";
import { setFormatSettings } from "../shared/utils/formatSettings";
import { apiQueryKey } from "@/shared/query/queryKeys";
import GeneralSettingsContext, {
  DEFAULT_GENERAL_SETTINGS,
  STORAGE_KEY,
  normalizeGeneralSettings,
} from "./generalSettings";

const SETTINGS_ENDPOINT = "/api/v1/settings";

const readCachedSettings = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeGeneralSettings(JSON.parse(raw));
  } catch {
    return null;
  }
};

const cacheSettings = (settings: ReturnType<typeof normalizeGeneralSettings>) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable; settings still work in memory.
  }
};

const settingsEqual = (
  left: ReturnType<typeof normalizeGeneralSettings>,
  right: ReturnType<typeof normalizeGeneralSettings>
): boolean =>
  (Object.keys(DEFAULT_GENERAL_SETTINGS) as (keyof typeof DEFAULT_GENERAL_SETTINGS)[]).every(
    (key) => left[key] === right[key]
  );

export const GeneralSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState(
    () => readCachedSettings() || DEFAULT_GENERAL_SETTINGS
  );
  const settingsRef = useRef(settings);
  const hasAppliedRemote = useRef(false);
  const {
    data: remoteSettings,
    error: remoteError,
    isLoading,
    mutate,
  } = useSWR(apiQueryKey(SETTINGS_ENDPOINT), () => settingsApi.get());
  const loading = isLoading && !remoteError;

  useEffect(() => {
    settingsRef.current = settings;
    setFormatSettings(settings);
  }, [settings]);

  const applySettings = useCallback((next: ReturnType<typeof normalizeGeneralSettings>) => {
    settingsRef.current = next;
    setSettings(next);
    cacheSettings(next);
    setFormatSettings(next);
    return next;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await mutate();
      if (!data) return null;
      const next = normalizeGeneralSettings(data?.settings || data);
      hasAppliedRemote.current = true;
      return applySettings(next);
    } catch (error) {
      // Keep cached/default settings; settings being unavailable must not break the UI.
      console.warn(
        "General settings unavailable, using defaults:",
        (error instanceof Error ? error.message : error)
      );
      return null;
    }
  }, [applySettings, mutate]);

  useEffect(() => {
    if (remoteSettings === undefined || hasAppliedRemote.current) return;
    const next = normalizeGeneralSettings(remoteSettings?.settings || remoteSettings);
    hasAppliedRemote.current = true;
    if (!settingsEqual(next, settingsRef.current)) applySettings(next);
  }, [applySettings, remoteSettings]);

  const update = useCallback(
    async (partial: Partial<ReturnType<typeof normalizeGeneralSettings>>) => {
      // The API merges provided fields, so only the saved section travels.
      const data = await settingsApi.update(partial);
      const payload = data as { settings?: unknown } | null;
      const serverSettings = payload?.settings || payload || {};
      const next = normalizeGeneralSettings({
        ...settingsRef.current,
        ...partial,
        ...serverSettings,
      });
      void mutate({ settings: next }, { revalidate: false });
      return applySettings(next);
    },
    [applySettings, mutate]
  );

  const value = useMemo(
    () => ({ settings, loading, refresh, update }),
    [settings, loading, refresh, update]
  );

  return (
    <GeneralSettingsContext.Provider value={value}>
      {children}
    </GeneralSettingsContext.Provider>
  );
};

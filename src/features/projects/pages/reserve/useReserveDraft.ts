import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import debounce from "lodash.debounce";

/** Minimal storage surface the draft persistence needs. */
export type DraftStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export const reserveDraftKey = (
  projectId: string | number | null | undefined,
  lotId: string | number | null | undefined
): string | null => {
  if (projectId === null || projectId === undefined || projectId === "") {
    return null;
  }
  if (lotId === null || lotId === undefined || lotId === "") return null;
  return `fintera:reserve-draft:${projectId}:${lotId}`;
};

const resolveStorage = (storage?: DraftStorage | null): DraftStorage | null => {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  return window.localStorage;
};

const readReserveDraft = (
  key: string | null,
  storage?: DraftStorage | null
): Record<string, unknown> | null => {
  const target = resolveStorage(storage);
  if (!key || !target) return null;
  try {
    const raw = target.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const writeReserveDraft = (
  key: string | null,
  draft: unknown,
  storage?: DraftStorage | null
): boolean => {
  const target = resolveStorage(storage);
  if (!key || !target) return false;
  try {
    target.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
};

const removeReserveDraft = (
  key: string | null,
  storage?: DraftStorage | null
): boolean => {
  const target = resolveStorage(storage);
  if (!key || !target) return false;
  try {
    target.removeItem(key);
    return true;
  } catch {
    return false;
  }
};

export const clearReserveDraft = (
  projectId: string | number | null | undefined,
  lotId: string | number | null | undefined,
  storage?: DraftStorage | null
): boolean => removeReserveDraft(reserveDraftKey(projectId, lotId), storage);

export type UseReserveDraftOptions<T> = {
  projectId: string | number | null | undefined;
  lotId: string | number | null | undefined;
  draft: T;
  onRestore?: (draft: Record<string, unknown>) => void;
  clampDraft?: (saved: Record<string, unknown>) => Record<string, unknown>;
  enabled?: boolean;
  debounceMs?: number;
  storage?: DraftStorage | null;
};

export function useReserveDraft<T>({
  projectId,
  lotId,
  draft,
  onRestore,
  clampDraft,
  enabled = true,
  debounceMs = 400,
  storage,
}: UseReserveDraftOptions<T>) {
  const key = reserveDraftKey(projectId, lotId);
  const [restored, setRestored] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const storageRef = useRef<DraftStorage | null>(resolveStorage(storage));
  const onRestoreRef = useRef(onRestore);
  const clampDraftRef = useRef(clampDraft);
  const restoredKeyRef = useRef<string | null>(null);

  useEffect(() => {
    storageRef.current = resolveStorage(storage);
  }, [storage]);

  useEffect(() => {
    onRestoreRef.current = onRestore;
  }, [onRestore]);

  useEffect(() => {
    clampDraftRef.current = clampDraft;
  }, [clampDraft]);

  useEffect(() => {
    if (!key) {
      setRestored(true);
      return;
    }
    if (restoredKeyRef.current === key) return;
    restoredKeyRef.current = key;

    const saved = readReserveDraft(key, storageRef.current);
    if (saved) {
      const next = clampDraftRef.current
        ? clampDraftRef.current(saved)
        : saved;
      onRestoreRef.current?.(next);
    }
    setRestored(true);
  }, [key]);

  const write = useCallback(
    (value: unknown) => {
      const saved = writeReserveDraft(key, value, storageRef.current);
      if (saved) setSavedAt(Date.now());
      return saved;
    },
    [key]
  );

  const debouncedSave = useMemo(
    () => debounce((value: unknown) => write(value), debounceMs),
    [write, debounceMs]
  );

  useEffect(() => () => debouncedSave.cancel(), [debouncedSave]);

  useEffect(() => {
    if (!enabled || !key || !restored) return undefined;
    debouncedSave(draft);
    return () => debouncedSave.cancel();
  }, [draft, enabled, key, restored, debouncedSave]);

  const saveNow = useCallback(() => {
    debouncedSave.cancel();
    return write(draft);
  }, [debouncedSave, draft, write]);

  const clear = useCallback(() => {
    debouncedSave.cancel();
    const cleared = removeReserveDraft(key, storageRef.current);
    setSavedAt(null);
    return cleared;
  }, [debouncedSave, key]);

  return { restored, savedAt, saveNow, clear };
}

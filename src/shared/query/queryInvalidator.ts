import type { ScopedMutator } from "swr";
import { queryKeyMatchesPrefix } from "./queryKeys";

/**
 * Revalidate matching SWR entries while retaining their cached data. Passing
 * only a filter key (no data argument) makes SWR revalidate and keep the
 * previous validated value visible, exposing any refresh error instead of
 * clearing the screen. SWR ignores filters for keys that were never cached and
 * handles unmounted entries without invoking component state, so this is safe
 * after unmount.
 */
export const invalidateSwrPrefixes = (
  mutate: ScopedMutator,
  prefixes: readonly string[]
): void => {
  const uniquePrefixes = [...new Set(prefixes.filter((prefix) => prefix.length > 0))];
  if (uniquePrefixes.length === 0) return;
  void mutate(
    (key) =>
      typeof key === "string" &&
      uniquePrefixes.some((prefix) => queryKeyMatchesPrefix(key, prefix))
  );
};

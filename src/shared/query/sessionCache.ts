import { mutate, unload } from "swr";

const CLEARING_SENTINEL = { clearingQueryCache: true } as const;

/**
 * Drop all in-memory SWR data without revalidating mounted hooks. Used on
 * login/logout/impersonation so one identity cannot render another's reads.
 */
export const clearApiQueryCache = (): void => {
  // Moving through a unique sentinel first makes SWR's mounted-hook snapshot
  // observe a change before the data is set to undefined. Without it, SWR's
  // comparison can ignore the transition from populated data to undefined and
  // leave the last rendered value on screen.
  void mutate(() => true, CLEARING_SENTINEL, { revalidate: false });
  void mutate(() => true, undefined, { revalidate: false });
  // Delete every entry and discard in-flight responses so a late read cannot
  // repopulate the cache after the session changed.
  unload({ revalidate: false });
};

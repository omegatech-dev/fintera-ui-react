export type QueryInvalidator = (prefixes: readonly string[]) => void;

const invalidators = new Set<QueryInvalidator>();

export const registerQueryInvalidator = (
  invalidator: QueryInvalidator
): (() => void) => {
  invalidators.add(invalidator);
  return () => {
    invalidators.delete(invalidator);
  };
};

/**
 * Framework-neutral bridge between the API client and the registered query
 * cache invalidator. Notifications are best-effort: a failing cache layer must
 * never turn a successful write into an error.
 */
export const notifyQueryInvalidation = (prefixes: readonly string[]): void => {
  if (prefixes.length === 0) return;
  for (const invalidator of invalidators) {
    try {
      invalidator(prefixes);
    } catch (error) {
      console.error("Query invalidation failed:", error);
    }
  }
};

export const clearQueryInvalidators = (): void => {
  invalidators.clear();
};

import { useEffect, type ReactNode } from "react";
import { SWRConfig, useSWRConfig } from "swr";
import { querySwrConfig } from "./queryConfig";
import { registerQueryInvalidator } from "./queryInvalidation";
import { invalidateSwrPrefixes } from "./queryInvalidator";

const QueryInvalidationRegistrar = () => {
  const { mutate } = useSWRConfig();
  useEffect(
    () =>
      registerQueryInvalidator((prefixes) => {
        invalidateSwrPrefixes(mutate, prefixes);
      }),
    [mutate]
  );
  return null;
};

export const QueryProvider = ({ children }: { children: ReactNode }) => (
  <SWRConfig value={querySwrConfig}>
    <QueryInvalidationRegistrar />
    {children}
  </SWRConfig>
);

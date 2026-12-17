import { useCallback } from "react";
import useSWR from "swr";
import type { SWRConfiguration, SWRResponse } from "swr";
import type { ZodType, output as ZodOutput } from "zod";
import { apiClient, type ApiError } from "@/lib/apiClient";
import {
  apiQueryKey,
  endpointFromQueryKey,
  type QueryParams,
} from "./queryKeys";

export interface UseApiQueryOptions<T, S extends ZodType = ZodType>
  extends Omit<SWRConfiguration<T, ApiError>, "fetcher"> {
  params?: QueryParams;
  schema: S;
  enabled?: boolean;
}

export function useApiQuery<S extends ZodType>(
  endpoint: string | null | undefined,
  options: UseApiQueryOptions<ZodOutput<S>, S> & { schema: S }
): SWRResponse<ZodOutput<S>, ApiError> {
  const { params, schema, enabled = true, ...swrConfig } = options;
  const key = endpoint && enabled ? apiQueryKey(endpoint, params) : null;

  const fetcher = useCallback(
    async (queryKey: string): Promise<ZodOutput<S>> => {
      const requestedEndpoint = endpointFromQueryKey(queryKey);
      return apiClient.get(requestedEndpoint, { schema });
    },
    [schema]
  );

  return useSWR<ZodOutput<S>, ApiError>(key, fetcher, swrConfig);
}

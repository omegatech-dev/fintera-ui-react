import { trimTrailingSlashes } from "@/shared/utils/text";

const GET_QUERY_KEY_PREFIX = "GET ";

export type QueryParams = Record<string, unknown> | URLSearchParams;

const isBlankParam = (value: unknown): boolean =>
  value === undefined || value === null || value === "";

const splitEndpoint = (endpoint: string): { path: string; query: string } => {
  const hashIndex = endpoint.indexOf("#");
  const withoutHash = hashIndex === -1 ? endpoint : endpoint.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf("?");
  if (queryIndex === -1) {
    return { path: withoutHash, query: "" };
  }
  return {
    path: withoutHash.slice(0, queryIndex),
    query: withoutHash.slice(queryIndex + 1),
  };
};

const appendParams = (search: URLSearchParams, params?: QueryParams): void => {
  if (!params) return;
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      if (!isBlankParam(value)) search.append(key, value);
    });
    return;
  }
  for (const [key, value] of Object.entries(params)) {
    if (isBlankParam(value)) continue;
    search.append(key, String(value));
  }
};

export const normalizeQueryParams = (params?: QueryParams): string => {
  const search = new URLSearchParams();
  appendParams(search, params);
  search.sort();
  return search.toString();
};

/**
 * Build the deterministic SWR key for a GET endpoint. Existing endpoint query
 * parameters and `params` are merged, blanks are dropped, and keys are sorted
 * so equivalent reads share one cache entry.
 */
export const apiQueryKey = (endpoint: string, params?: QueryParams): string => {
  const { path, query } = splitEndpoint(endpoint);
  const search = new URLSearchParams(query);
  appendParams(search, params);
  search.sort();
  const normalized = search.toString();
  return `${GET_QUERY_KEY_PREFIX}${path}${normalized ? `?${normalized}` : ""}`;
};

export const endpointFromQueryKey = (key: string): string => {
  if (!key.startsWith(GET_QUERY_KEY_PREFIX)) {
    throw new Error(`Invalid GET query key: ${key}`);
  }
  return key.slice(GET_QUERY_KEY_PREFIX.length);
};

const normalizePrefix = (prefix: string): string => {
  let normalized = prefix.trim();
  if (normalized.startsWith(GET_QUERY_KEY_PREFIX)) {
    normalized = normalized.slice(GET_QUERY_KEY_PREFIX.length);
  }
  const { path } = splitEndpoint(normalized);
  if (path.length > 1) {
    normalized = trimTrailingSlashes(path);
  } else {
    normalized = path;
  }
  return normalized;
};

/**
 * Match a cached `GET <path>` key against a resource path prefix. The prefix
 * must end at a path boundary, so "/api/v1/projects" matches
 * "GET /api/v1/projects?page=1" and "GET /api/v1/projects/1/lots" but not
 * "GET /api/v1/projects-archive".
 */
export const queryKeyMatchesPrefix = (key: string, prefix: string): boolean => {
  if (!key.startsWith(GET_QUERY_KEY_PREFIX)) return false;
  const normalizedPrefix = normalizePrefix(prefix);
  if (!normalizedPrefix) return false;
  const endpoint = key.slice(GET_QUERY_KEY_PREFIX.length);
  if (normalizedPrefix === "/") {
    return endpoint.startsWith("/");
  }
  if (!endpoint.startsWith(normalizedPrefix)) return false;
  if (endpoint.length === normalizedPrefix.length) return true;
  const next = endpoint[normalizedPrefix.length];
  return next === "/" || next === "?";
};

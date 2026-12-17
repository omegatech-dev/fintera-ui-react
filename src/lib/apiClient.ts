import { API_URL } from "@config";
import type { ZodType, output as ZodOutput } from "zod";
import { purgeApiCache } from "./apiCache";
import {
    INVALID_RESPONSE_CODE,
    reportApiValidation,
    stripQueryString,
    toValidationIssues,
    type ApiValidationIssue,
} from "./apiValidation";
import { getStoredToken } from "@/shared/auth/session";
import { notifyQueryInvalidation } from "@/shared/query/queryInvalidation";

const HEADERS_DEFAULT = {
    "Content-Type": "application/json",
};

const INVALID_RESPONSE_MESSAGE = "Invalid response from the server";

const MALFORMED_JSON_ISSUE: ApiValidationIssue = {
    code: "invalid_json",
    path: [],
    message: "Response body is not valid JSON",
};

let authToken: string | null = null;

export const setAuthToken = (token: string | null): void => {
    authToken = token;
};

/**
 * Rejection value for failed API calls. Extends Error so callers get a stack
 * and standard tooling (Rollbar, `instanceof Error`) while keeping the
 * structured fields the app branches on.
 */
export interface ApiErrorInit {
    message?: string;
    status?: number;
    code?: string | null;
    errors?: unknown;
    issues?: readonly ApiValidationIssue[];
    body?: unknown;
}

export class ApiError extends Error {
    status?: number;
    code: string | null;
    errors?: unknown;
    issues?: readonly ApiValidationIssue[];
    body?: unknown;

    constructor({ message, status, code = null, errors, issues, body }: ApiErrorInit = {}) {
        super(message || "Something went wrong");
        this.name = "ApiError";
        this.status = status;
        this.code = code ?? null;
        this.errors = errors;
        this.issues = issues;
        this.body = body;
    }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

/** Read a string-valued field from an untyped JSON payload. */
const readString = (value: unknown): string | undefined =>
    typeof value === "string" ? value : undefined;

/**
 * First path segments of an endpoint, e.g. "/api/v1/projects/7/lots" ->
 * "/api/v1/projects". Used to invalidate in-memory reads for the mutated
 * resource when no explicit prefixes are given.
 */
export const deriveResourcePrefix = (endpoint: string): string => {
    const path = endpoint.split("?")[0]?.split("#")[0] ?? "";
    const segments = path.split("/").filter(Boolean);
    return `/${segments.slice(0, 3).join("/")}`;
};

/**
 * Generic API client wrapper
 */
export type RequestBody = Record<string, unknown> | FormData | unknown[] | string;

type ApiResponseType = "json" | "blob" | "response" | "none";

export interface RequestOptions extends Omit<RequestInit, "body"> {
    /** Request payload; objects are JSON-encoded unless they are FormData. */
    body?: RequestBody;
    /** Query-string parameters appended to the endpoint. */
    params?: Record<string, unknown>;
    /**
     * Response handling mode. `"response"` returns the raw Response,
     * `"blob"` returns its Blob, and `"none"` discards a successful body
     * without parsing it. Defaults to `"json"`.
     */
    responseType?: ApiResponseType;
    /**
     * Zod schema for successful JSON responses. Optional while feature
     * contracts migrate; once omitted, the parsed body is returned as `T`
     * without runtime validation.
     */
    schema?: ZodType;
    /**
     * Query-cache path prefixes for writes that touch resources other than the
     * endpoint's own.
     */
    invalidate?: string[];
}

type BaseRequestOptions = Omit<RequestOptions, "schema" | "responseType">;
type JsonRequestOptions = BaseRequestOptions & {
    responseType?: "json";
    schema?: undefined;
};
type SchemaRequestOptions<S extends ZodType> = BaseRequestOptions & {
    responseType?: "json";
    schema: S;
};
type RawResponseRequestOptions = BaseRequestOptions & {
    responseType: "response";
    schema?: never;
};
type BlobRequestOptions = BaseRequestOptions & {
    responseType: "blob";
    schema?: never;
};
type NoContentRequestOptions = BaseRequestOptions & {
    responseType: "none";
    schema?: never;
};

interface ParsedBody {
    data: unknown;
    malformedJson: boolean;
}

const parseResponseBody = async (response: Response): Promise<ParsedBody> => {
    try {
        const text = await response.text();
        if (!text) {
            return { data: {}, malformedJson: false };
        }
        try {
            return { data: JSON.parse(text) as unknown, malformedJson: false };
        } catch {
            return { data: {}, malformedJson: true };
        }
    } catch {
        return { data: {}, malformedJson: true };
    }
};

const validationError = (
    response: Response,
    endpoint: string,
    method: string,
    issues: readonly ApiValidationIssue[]
): ApiError => {
    reportApiValidation({
        code: INVALID_RESPONSE_CODE,
        endpoint: stripQueryString(endpoint),
        method,
        status: response.status,
        issues,
    });
    return new ApiError({
        message: INVALID_RESPONSE_MESSAGE,
        status: response.status,
        code: INVALID_RESPONSE_CODE,
        issues,
    });
};

export function request<S extends ZodType>(
    endpoint: string,
    options: SchemaRequestOptions<S>
): Promise<ZodOutput<S>>;
export function request<T = unknown>(
    endpoint: string,
    options?: JsonRequestOptions
): Promise<T>;
export function request<T = Response>(
    endpoint: string,
    options: RawResponseRequestOptions
): Promise<T>;
export function request<T = Blob>(
    endpoint: string,
    options: BlobRequestOptions
): Promise<T>;
export function request<T = void>(
    endpoint: string,
    options: NoContentRequestOptions
): Promise<T>;
export function request<T = unknown>(
    endpoint: string,
    options?: RequestOptions
): Promise<T>;
export async function request(
    endpoint: string,
    options: RequestOptions = {}
): Promise<unknown> {
    const { body, invalidate, params, responseType, schema, ...customConfig } = options;

    let url = endpoint;
    if (params) {
        const query = new URLSearchParams(
            Object.entries(params)
                .filter(
                    ([, value]) => value !== undefined && value !== null && value !== ""
                )
                .map(([key, value]) => [key, String(value)] as [string, string])
        ).toString();
        if (query) {
            url += `${url.includes("?") ? "&" : "?"}${query}`;
        }
    }

    // The AuthContext hydrates the in-memory token in an effect. Requests that
    // fire during the first paint (for example the notifications bell) can run
    // before that effect, so fall back to the persisted token instead of
    // sending an unauthenticated request that returns a spurious 401. The
    // fallback is validated so a poisoned storage value never reaches the
    // Authorization header.
    let token = authToken;
    if (!token) {
        token = getStoredToken();
    }
    const headers: Record<string, string> = { ...HEADERS_DEFAULT };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const method = customConfig.method ?? (body ? "POST" : "GET");
    const config: RequestInit = {
        ...customConfig,
        method,
        headers: {
            ...headers,
            ...(customConfig.headers as Record<string, string> | undefined),
        },
    };

    if (body) {
        if (body instanceof FormData) {
            // Let the browser set the Content-Type header with the boundary
            delete (config.headers as Record<string, string>)["Content-Type"];
            config.body = body;
        } else {
            config.body = JSON.stringify(body);
        }
    }

    let response: Response;
    try {
        response = await fetch(`${API_URL}${url}`, config);
    } catch (error) {
        const name = error instanceof DOMException || error instanceof Error ? error.name : "";
        const message = error instanceof Error ? error.message : "";
        if (name === "AbortError" || message.includes("aborted")) {
            throw error;
        }
        console.error("API Network Error:", error);
        throw new Error("Network error", { cause: error });
    }

    // Handle 401 Unauthorized globally. Only broadcast when the request
    // actually carried a token; an anonymous 401 is not a session expiry.
    if (response.status === 401) {
        if (token) {
            console.warn("Unauthorized access - dispatching auth:unauthorized event");
            window.dispatchEvent(new CustomEvent("auth:unauthorized"));
        }
        return Promise.reject(
            new ApiError({ message: "Unauthorized", status: 401 })
        );
    }

    // A successful write makes cached reads stale. Invalidate matching SWR
    // keys and purge the service worker's NetworkFirst API cache so neither
    // layer can serve pre-mutation data.
    if (response.ok && method !== "GET") {
        void purgeApiCache();
        const prefixes = invalidate ?? [deriveResourcePrefix(url)];
        notifyQueryInvalidation(prefixes);
    }

    if (responseType === "response") {
        // Raw mode: the caller inspects status/headers/body itself (e.g. to
        // distinguish a binary file from a JSON envelope or a 404).
        return response;
    }

    if (response.ok && responseType === "blob") {
        return await response.blob();
    }

    if (response.ok && responseType === "none") {
        // Explicit no-content contract: never parse or validate an absent body.
        return undefined;
    }

    const { data, malformedJson } = await parseResponseBody(response);

    if (response.ok) {
        if (!schema) {
            return data;
        }
        if (malformedJson) {
            throw validationError(response, url, method, [MALFORMED_JSON_ISSUE]);
        }
        const result = schema.safeParse(data);
        if (!result.success) {
            throw validationError(
                response,
                url,
                method,
                toValidationIssues(result.error.issues)
            );
        }
        return result.data;
    } else {
        const record = isRecord(data) ? data : {};
        const error = new ApiError({
            message:
                readString(record["message"]) ??
                readString(record["error"]) ??
                "Something went wrong",
            status: response.status,
            // Machine-readable error code from the API body (e.g. SELLER_INACTIVE),
            // so callers can branch without matching on message text.
            code: readString(record["code"]) ?? null,
            errors: record["errors"],
            // Raw body, so callers can read detail fields (e.g. pricing
            // min/max, missing document kinds) without enumerating them here.
            body: record,
        });
        return Promise.reject(error);
    }
}

function get<S extends ZodType>(
    endpoint: string,
    options: SchemaRequestOptions<S>
): Promise<ZodOutput<S>>;
function get<T = Response>(
    endpoint: string,
    options: RawResponseRequestOptions
): Promise<T>;
function get<T = Blob>(
    endpoint: string,
    options: BlobRequestOptions
): Promise<T>;
function get<T = void>(
    endpoint: string,
    options: NoContentRequestOptions
): Promise<T>;
async function get(
    endpoint: string,
    options: RequestOptions = {}
): Promise<unknown> {
    return request(endpoint, { ...options, method: "GET" });
}

function post<S extends ZodType>(
    endpoint: string,
    body: RequestBody | undefined,
    options: SchemaRequestOptions<S>
): Promise<ZodOutput<S>>;
function post<T = Response>(
    endpoint: string,
    body: RequestBody | undefined,
    options: RawResponseRequestOptions
): Promise<T>;
function post<T = Blob>(
    endpoint: string,
    body: RequestBody | undefined,
    options: BlobRequestOptions
): Promise<T>;
function post<T = void>(
    endpoint: string,
    body: RequestBody | undefined,
    options: NoContentRequestOptions
): Promise<T>;
async function post(
    endpoint: string,
    body?: RequestBody,
    options: RequestOptions = {}
): Promise<unknown> {
    return request(endpoint, { ...options, method: "POST", body });
}

function put<S extends ZodType>(
    endpoint: string,
    body: RequestBody | undefined,
    options: SchemaRequestOptions<S>
): Promise<ZodOutput<S>>;
function put<T = Response>(
    endpoint: string,
    body: RequestBody | undefined,
    options: RawResponseRequestOptions
): Promise<T>;
function put<T = Blob>(
    endpoint: string,
    body: RequestBody | undefined,
    options: BlobRequestOptions
): Promise<T>;
function put<T = void>(
    endpoint: string,
    body: RequestBody | undefined,
    options: NoContentRequestOptions
): Promise<T>;
async function put(
    endpoint: string,
    body?: RequestBody,
    options: RequestOptions = {}
): Promise<unknown> {
    return request(endpoint, { ...options, method: "PUT", body });
}

function patch<S extends ZodType>(
    endpoint: string,
    body: RequestBody | undefined,
    options: SchemaRequestOptions<S>
): Promise<ZodOutput<S>>;
function patch<T = Response>(
    endpoint: string,
    body: RequestBody | undefined,
    options: RawResponseRequestOptions
): Promise<T>;
function patch<T = Blob>(
    endpoint: string,
    body: RequestBody | undefined,
    options: BlobRequestOptions
): Promise<T>;
function patch<T = void>(
    endpoint: string,
    body: RequestBody | undefined,
    options: NoContentRequestOptions
): Promise<T>;
async function patch(
    endpoint: string,
    body?: RequestBody,
    options: RequestOptions = {}
): Promise<unknown> {
    return request(endpoint, { ...options, method: "PATCH", body });
}

function deleteRequest<S extends ZodType>(
    endpoint: string,
    options: SchemaRequestOptions<S>
): Promise<ZodOutput<S>>;
function deleteRequest<T = Response>(
    endpoint: string,
    options: RawResponseRequestOptions
): Promise<T>;
function deleteRequest<T = Blob>(
    endpoint: string,
    options: BlobRequestOptions
): Promise<T>;
function deleteRequest<T = void>(
    endpoint: string,
    options: NoContentRequestOptions
): Promise<T>;
async function deleteRequest(
    endpoint: string,
    options: RequestOptions = {}
): Promise<unknown> {
    return request(endpoint, { ...options, method: "DELETE" });
}

export const apiClient = {
    get,
    post,
    put,
    patch,
    delete: deleteRequest,
};

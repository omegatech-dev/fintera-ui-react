import type { ZodIssue } from "zod";

export const INVALID_RESPONSE_CODE = "INVALID_RESPONSE" as const;

/**
 * Payload-free description of a response-contract failure. Zod issues include
 * the offending `input`, so only the diagnostic fields are kept.
 */
export interface ApiValidationIssue {
    code: string;
    path: (string | number)[];
    message: string;
}

export interface ApiValidationReport {
    code: typeof INVALID_RESPONSE_CODE;
    endpoint: string;
    method: string;
    status: number;
    issues: readonly ApiValidationIssue[];
}

export type ApiValidationReporter = (report: ApiValidationReport) => void;

let reporter: ApiValidationReporter | null = null;

/**
 * Framework-neutral telemetry hook. Callers (for example the Rollbar wiring in
 * `main.tsx`) register a reporter without coupling the API client to a
 * monitoring SDK.
 */
export const setApiValidationReporter = (
    next: ApiValidationReporter | null
): void => {
    reporter = next;
};

export const reportApiValidation = (report: ApiValidationReport): void => {
    if (!reporter) return;
    try {
        reporter(report);
    } catch {
        // Monitoring failures must never mask the validation error.
    }
};

export const toValidationIssues = (
    issues: readonly ZodIssue[]
): ApiValidationIssue[] =>
    issues.map((issue) => ({
        code: issue.code ?? "custom",
        path: issue.path.filter(
            (segment): segment is string | number =>
                typeof segment === "string" || typeof segment === "number"
        ),
        message: issue.message,
    }));

/** Route/telemetry keys should not carry query strings or fragment data. */
export const stripQueryString = (endpoint: string): string =>
    endpoint.split(/[?#]/, 1)[0] ?? endpoint;

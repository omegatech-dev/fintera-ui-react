import type { ZodIssue } from "zod";

export const INVALID_RESPONSE_CODE = "INVALID_RESPONSE" as const;

const MAX_VALIDATION_ISSUES = 20;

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

const toValidationIssue = (issue: ZodIssue): ApiValidationIssue => ({
    code: issue.code ?? "custom",
    path: issue.path.filter(
        (segment): segment is string | number =>
            typeof segment === "string" || typeof segment === "number"
    ),
    message: issue.message,
});

const appendValidationIssues = (
    issues: readonly ZodIssue[],
    collected: ApiValidationIssue[],
    seen: Set<string>
): void => {
    for (const issue of issues) {
        if (collected.length >= MAX_VALIDATION_ISSUES) return;

        if (issue.code === "invalid_union" && issue.errors.length > 0) {
            for (const branch of issue.errors) {
                appendValidationIssues(branch, collected, seen);
                if (collected.length >= MAX_VALIDATION_ISSUES) return;
            }
            continue;
        }

        const mapped = toValidationIssue(issue);
        const key = JSON.stringify([mapped.code, mapped.path, mapped.message]);
        if (seen.has(key)) continue;
        seen.add(key);
        collected.push(mapped);
    }
};

export const toValidationIssues = (
    issues: readonly ZodIssue[]
): ApiValidationIssue[] => {
    const collected: ApiValidationIssue[] = [];
    appendValidationIssues(issues, collected, new Set());
    return collected;
};

/** Route/telemetry keys should not carry query strings or fragment data. */
export const stripQueryString = (endpoint: string): string =>
    endpoint.split(/[?#]/, 1)[0] ?? endpoint;

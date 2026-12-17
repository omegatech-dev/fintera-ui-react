## Why

FinteraUI carries unused code and dependencies, more than 500 untyped source files, and hand-written data-fetching code spread across screens. Untrusted API responses are treated as typed data without runtime checks, while repeated mounts and broad bundles add avoidable network and rendering work.

## What Changes

- Remove files, exports, branches, dependencies, custom CSS, and assets only when code, tests, configuration, and documentation prove they have no consumer. Add a repeatable dead-code check.
- Convert all application code, tests, and tooling configuration to strict TypeScript. Add typechecking to local verification and CI and document the new conventions.
- Require Zod schemas for successful JSON API responses. Invalid responses fail closed as API errors, surface through existing error UI, and are reported without sensitive payload content. Binary and raw responses keep explicit non-JSON paths.
- Replace the custom query cache with SWR for client reads. Define explicit dedupe, revalidation, invalidation, and session-reset behavior; preserve imperative writes, offline fallback, and cache purging after mutations.
- Apply the applicable Vercel React best-practices rules across every feature: remove request waterfalls, reduce initial and route JavaScript, limit unnecessary re-renders and effect synchronization, and improve measured hot paths. No UI redesign is included.
- Extend verification, CI, architecture and developer documentation, and record baseline versus final bundle and deterministic request/render evidence.

## Capabilities

### New Capabilities

- `api-response-contracts`: runtime validation of JSON API responses, failure behavior, error reporting, and explicit handling of non-JSON responses.
- `client-data-freshness`: deduplication, cached reads, revalidation, mutation invalidation, and session-reset behavior for client server state.

### Modified Capabilities

None.

## Impact

- Affects application source, tests, Vite/ESLint/Tailwind configuration, package scripts, lockfile, and CI.
- Adds SWR and Zod as runtime dependencies and TypeScript tooling plus a dead-code analyzer as development dependencies.
- Changes observable behavior only for invalid API data and client-side data freshness; routes, permissions, business rules, and backend contracts are not redesigned.
- Existing OpenSpec changes are not edited or archived. The new client-data behavior supersedes the custom in-memory cache in implemented code.

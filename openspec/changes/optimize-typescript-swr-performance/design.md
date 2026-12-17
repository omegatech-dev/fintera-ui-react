## Context

FinteraUI is a React 19 + Vite 8 single-page PWA. All source and tests are JavaScript/JSX, ESLint does not typecheck, and API data is consumed without runtime validation. A hand-written in-memory query cache already exists and is used by some lists, shared APIs, notifications, and request invalidation. Routes are lazy-loaded and vendor chunks are split, but shared-UI barrel imports and several heavy libraries still affect chunks.

The work is one branch and one PR with three sequential gates. Existing unarchived OpenSpec changes stay untouched. This change supersedes the custom query-cache implementation without editing the older client-data-cache change.

## Goals / Non-Goals

**Goals:**

- Remove only evidence-backed dead code and keep it from returning.
- End with strict TypeScript across application code, tests, and tooling configs.
- Validate every successful JSON API body at runtime and fail closed.
- Replace custom read caching with SWR, including mutation invalidation and session reset.
- Apply applicable Vercel React best-practices rules across every feature with measured results.

**Non-Goals:**

- No UI redesign, route/permission/business-rule changes, backend contract changes, persistent client cache, offline mutation queue, or new state/UI library.
- No speculative refactor of reachable legacy behavior, test-only consumers, or stable public URLs.
- No SSR/Next-only rule work; this app is a client-rendered Vite SPA.

## Decisions

### Ordered phases behind one change

1. Dead-code inventory and removal using a configured analyzer plus reference checks for CSS, assets, and configuration. Deletions that become possible only after typing or SWR adoption happen in those phases.
2. Big-bang conversion to strict TypeScript, including tests, Vite/ESLint/Tailwind configuration, environment modules, and aliases. Compiler and type-aware lint gates are added with it.
3. Zod contracts at the API client boundary, inferred domain types, co-located feature schemas, explicit raw/blob/no-content paths, and fail-closed errors reported through existing monitoring.
4. SWR adoption and removal of the custom query cache, then whole-app performance audit and fixes.

### Typed and validated API boundary

Normal JSON methods on the API client require a schema and parse successful bodies centrally. Error bodies use a lenient error path so an error can never be hidden by success validation. Validation failures become a distinct API error with original status and issues. UI uses existing localized errors; telemetry excludes payload content. Binary, raw-response, and no-content operations use explicit alternatives. Schemas are feature-local and types are inferred from them; no monolithic schema entry point may pull all feature contracts into the initial bundle. Additional fields are tolerated, but missing or wrongly typed used fields fail.

### SWR as the only client-read cache

A small typed query layer wraps SWR over the validated API client. Query keys are normalized from method, endpoint, and deterministic parameters. Mutations remain imperative. A startup registry connects successful write invalidation to SWR's key matcher, and auth/session transitions clear all client reads. The API client stays independent of React and SWR. The service-worker cache and purge remain; SWR has no persistence provider and no offline mutation queue.

Defaults disallow polling and focus-triggered fetches, deduplicate identical concurrent keys, and revalidate after reconnect. Existing per-query lifetimes are translated to explicit settings rather than a global TTL. Background refresh may keep prior data visible where safe. Invalid responses and 4xx errors are not retried; transient network/5xx retries are bounded. `keepPreviousData` is only used where interacting with previous rows is safe. The old cache modules and their tests are removed once their callers migrate.

### Whole-app performance audit

Each feature, shared component, context, and bootstrap area is reviewed against the applicable rule categories: waterfalls, bundle size, client data, re-renders, rendering, JS hot paths, and advanced patterns. The audit records fixed, compliant, and inapplicable findings. Work is evidence-led: route-level bundle reports, request counts, render counts, and existing benchmarks. No blanket memoization or speculative micro-optimizations. Server/Next-only rules are excluded.

## Affected modules

- Source/tests under `src/`, especially API modules, contexts, routes, shared API/UI, and heavy feature views.
- Root Vite, ESLint, Tailwind, environment, and helper script configuration; package scripts and lockfile.
- `src/test/setup.js`, CI workflow, AGENTS instructions, architecture/development/testing documentation, and the user README for stack/script notes.
- New shared API query/invalidation modules, feature schemas/API wrappers, and guard/benchmark tests.

## Risks / Trade-offs

- Strict typing and validation expose existing contract drift. Schemas must describe real backend data; do not weaken production validation to make fixtures pass. Resolve a real contract mismatch before merge.
- Zod and SWR add bytes and validation work. Keep schemas and heavy widgets inside the feature chunks that need them, and compare baseline, post-validation, and final build reports.
- SWR changes freshness and request timing. Every cached read needs an explicit policy and invalidation or session-reset coverage. Old data must not appear across accounts or after writes.
- Deleting reachable compatibility paths or externally addressed public assets is unsafe. Only repository evidence-backed unused items are removed.
- A branch-wide TypeScript change is conflict-prone with other work. Existing OpenSpec changes and unrelated files are left untouched; the branch is not considered complete until strict checks pass with no JS fallback.
- Tests relying on wall-clock timing are not stable acceptance gates. Bundle sizes and deterministic fetch/render counters carry the performance evidence.

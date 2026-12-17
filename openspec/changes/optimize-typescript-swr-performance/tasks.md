## 1. Baseline and guardrails

- [x] 1.1 Install from the lockfile, record the Node version, run the existing verification suite, and save baseline production-build sizes and deterministic performance-test counters under `.baseline/`; verify the baseline report records exit codes and measurements without changing source.
- [x] 1.2 Add a performance measurement script that reports raw and compressed entry, route, and precache sizes from `dist/`; verify it runs against the baseline and final builds.
- [x] 1.3 Update package scripts and CI so verification includes typechecking after the TypeScript phase and dead-code checking after it is stable; verify `npm run verify` runs the intended checks and the workflow invokes them.

## 2. Remove proven dead code

- [x] 2.1 Configure a dead-code analyzer with the real source, route, test, tooling, virtual-module, and CSS entry points; run it and classify every finding as proven dead, used only by tests, dynamic, public/compatibility, or unresolved.
- [x] 2.2 Remove proven-unused dependencies and lockfile references, including unused animation packages only when all reference checks agree; verify no imports or configuration references remain and installation stays consistent.
- [x] 2.3 Remove proven-unused files, exports, branches, scripts, and their imports; verify `npm run verify` passes and no user-facing behavior or meaningful test coverage is lost.
- [x] 2.4 Audit custom CSS and public assets against source, tests, build configuration, manifest, docs, and stable public URLs; remove only provably unused items and verify the production build and representative screens still load assets.
- [x] 2.5 Add a dead-code check script with documented allowlist reasons, then make it a required check once clean; verify it reports zero unexplained findings.

## 3. Strict TypeScript migration

- [x] 3.1 Add TypeScript, TypeScript-aware ESLint support, and Node typings; create strict browser/source and Node/tooling compiler configurations with React JSX, unused checks, unchecked-index protection, and typechecking for tests.
- [x] 3.2 Rename and type all application source and test modules, replacing implicit `any`, untyped component props/hooks/contexts, and unsafe API assumptions with explicit types and inferred domain types; verify no `.js`/`.jsx` application files remain.
- [x] 3.3 Convert Vite, ESLint, Tailwind, environment modules, helper scripts, aliases, and CSS configuration references to TypeScript where supported; verify dev/build/test commands load the TypeScript configs without generated duplicates.
- [x] 3.4 Add typechecking to the verification command and CI, update ESLint rules for TypeScript, and remove obsolete JavaScript ignores; verify strict typecheck and type-aware lint pass with no `allowJs` fallback.
- [x] 3.5 Update agent instructions, architecture/development/testing documentation, and user README notes for the TypeScript toolchain; verify scripts, alias names, and test naming examples agree with the repository.

## 4. Runtime API response contracts

- [x] 4.1 Add Zod and create feature-local schemas with inferred types for shared primitives and every JSON API success shape; verify no monolithic schema entry point introduces unrelated feature schemas into an initial chunk.
- [x] 4.2 Refactor the API client so normal JSON calls require a schema and validate successful bodies centrally, with explicit typed paths for raw response, blob, and no-content results; verify compile-time enforcement and schema unit tests.
- [x] 4.3 Wrap validation failures as a distinct `ApiError` preserving status and issues, report them through existing monitoring without payload secrets, keep error/401 handling first, and surface existing localized error UI; verify tests for invalid payloads, status preservation, 401, reporting, and UI errors.
- [x] 4.4 Cover every JSON endpoint and upload response with schemas, auditing fixtures against real API contracts and handling missing/null/extra fields accurately; verify all API call sites use a schema or an explicit non-JSON path.

## 5. SWR data layer

- [x] 5.1 Add SWR and a typed query/key layer over the schema-validated API client with deterministic keys, explicit per-query freshness/revalidation settings, and no React/SWR dependency inside the API client.
- [x] 5.2 Register successful-write invalidation and session reset with SWR, preserve service-worker purging, and remove the custom query-cache modules and their obsolete tests; verify invalidation, logout/impersonation, and unrelated-resource tests.
- [x] 5.3 Migrate all client read screens and shared read APIs to SWR, parallelizing independent reads and leaving mutations, downloads, reports, and one-off operations imperative; verify no production caller of the removed cache remains.
- [x] 5.4 Define error retry and offline behavior so validation/4xx failures are not retried, transient errors are bounded, cached data survives refresh failures, writes still fail offline, and no cache is persisted; verify all these scenarios and reset SWR in test setup.

## 6. Whole-app React optimization

- [x] 6.1 Complete a rule-by-rule audit of every feature plus shared components, contexts, layout, and bootstrap against the applicable Vercel React best-practices rules, recording fixed/compliant/inapplicable outcomes and excluding server/SSR-only rules.
- [x] 6.2 Remove avoidable waterfalls by batching independent reads, deferring awaits into branches, and preserving only genuinely dependent sequences; verify fetch ordering/count tests.
- [x] 6.3 Reduce bundle work: use direct UI imports and remove unused barrels, dynamically load heavy widgets only when needed, consolidate safe vendor chunks, check Zod/SWR placement, and avoid blanket preloading; verify per-chunk production-size results and lazy-route boundaries.
- [x] 6.4 Fix measured re-render and rendering problems: narrow broad context subscriptions, derive state instead of effect synchronization, use functional updates/lazy state, improve expensive search/filter updates with transitions/deferred values, avoid inline component remounts, and optimize long lists; verify with deterministic render/interaction counters and focused tests.
- [x] 6.5 Fix only measured JavaScript hot paths (lookup maps/sets, hoisted regular expressions, combined passes, idle deferral) and listener work (deduplication/passive listeners); verify behavior tests and before/after counters.
- [x] 6.6 Run the production-build report and existing performance tests, compare baseline, post-validation, and final results, and document unavoidable Zod/SWR cost versus targeted improvements; verify no unexplained route or render regression remains.

## 7. Final verification and handoff

- [x] 7.1 Run OpenSpec validation, dead-code checking, strict typecheck, lint, all tests, and the production build; fix every failure and record exact results.
- [x] 7.2 Smoke-test sign-in, navigation, list/filter data, write invalidation, session changes, validation failure, and offline behavior; validate schemas against representative backend data if an environment is available, otherwise record the exact limitation.
- [x] 7.3 Review the complete diff for scope discipline, update this task list and all required documentation, and write the final summary with commands, bundle/request/render evidence, and remaining limitations.

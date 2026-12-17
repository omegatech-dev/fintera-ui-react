# FinteraUI optimization and React best-practices audit

Date: 2026-12-16. Worktree: `dsh-752d1d06-41ba` (uncommitted optimization
changes on top of `a4c6c35`). Environment: Node `v26.13.1`, npm `11.20.0`.
This report documents the completed optimization program, including the QA
review fixes and the final render-performance pass. The final documentation
pass changed no source, package configuration, or tests.

FinteraUI is a client-rendered React 19 + Vite 8 SPA/PWA, so the audit applies
the Vercel React best-practices rules to the paths that exist here and marks
SSR/Next.js/server-only rules as not applicable.

## Summary

- **Initial JavaScript: 300.83 KiB gzip** in the final build, versus
  **407.54 KiB gzip** in the `perf-lazy-openrouter` baseline
  (**-106.71 KiB, -26.2%**). The bundle/lazy pass reported **299.92 KiB gzip**
  with the same initial-JS method; the final build is 0.91 KiB above that
  figure after the Zod data layer, SWR, QA fixes, and render-performance work.
  **Zod and SWR are included in the final 300.83 KiB**; they are not excluded
  from the measured initial payload.
- **All assets (JS + CSS): 3,187.3 KiB raw / 981.8 KiB gzip / 852.4 KiB
  brotli** across 195 files (3,263,785 B raw, 1,005,331 B gzip, 872,897 B
  brotli). **PWA precache: 3,605.6 KiB raw / 1,213.5 KiB gzip** across 211
  unique files (3,692,110 B raw, 1,242,586 B gzip; Vite logs 215 entries /
  3,604.91 KiB raw). The precache includes lazy chunks, images, fonts, and
  both locale dictionaries.
- **Vercel rules (70):** 4 applied/fixed, 6 applied/fixed (partial), 12
  already compliant in reviewed paths, 17 not applicable to this SPA, and 31
  deferred (30 reviewed as "no change warranted" plus Rollbar deferred
  partially). Every deferred rule was reviewed and carries an explicit reason;
  none was left unexamined. Rollbar remains eager (accepted limitation).
- **Gates:** `npm run verify` passes (typecheck, lint 0 errors / 8 existing
  Fast Refresh warnings, **214 test files / 1,518 tests**, build), `npm run
  deadcode` exits 0, `openspec validate optimize-typescript-swr-performance
  --strict` passes, and the build report runs cleanly.

## 1. Scope and measured results

### Measurement method

`scripts/build-report.ts` reads every `.js` / `.css` asset in `dist/assets`,
reports raw, gzip (level 9), and brotli bytes, and lists which files appear in
`dist/sw.js` precache. The report prints the 25 largest gzip assets and accepts
`--json`.

The **initial JS** figure is the sum of the gzip bytes of the JavaScript
modules that `dist/index.html` loads before any route: the entry `<script
type="module">` plus every `<link rel="modulepreload">`. That is the same
method used for the baseline figure recorded by the
`perf-lazy-openrouter` measurement pass; the pre-change artifact is not kept
in this worktree, so the current number was re-measured from the fresh build
below. Vite's console gzip numbers are not used (they differ from the
report's level-9 measurement).

Commands run:

```bash
npm run build
node scripts/build-report.ts
node scripts/build-report.ts --json
```

### Initial modules from `dist/index.html`

| File in `dist/assets` | Initial role | Raw KiB | Gzip KiB |
| --- | --- | ---: | ---: |
| `vendor-B7z6EGGs.js` | React, React DOM, React Router, Font Awesome, `@rollbar/react` | 521.07 | 158.81 |
| `LocaleContext-C0dbK5EW.js` | Rolldown shared chunk that includes the default Spanish dictionary and its import group | 250.30 | 77.70 |
| `index-5dlxw-Zt.js` | Application entry | 128.39 | 38.21 |
| `rollbar-M5PzOSdD.js` | Rollbar SDK | 84.35 | 25.67 |
| `rolldown-runtime-BLXQ4ufn.js` | Module runtime | 0.76 | 0.44 |
| **Initial JS total** | | **984.87** | **300.83** |
| `index-DNDj-H5J.css` | Initial stylesheet (not counted in initial JS) | 109.34 | 18.85 |
| **Initial JS + CSS** | | **1094.21** | **319.68** |

`charts`, `motion`, `quill`, `driver`, `date-fns`, `dompurify`, `rollbar`, and
`en` are separate chunks. Only `rollbar` is an initial modulepreload; the
others are fetched when a route or feature needs them.

### Whole-build and precache totals

| Metric | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| 195 JS/CSS assets | 3187.3 KiB (3,263,785 B) | 981.8 KiB (1,005,331 B) | 852.4 KiB (872,897 B) |
| Precache: 211 unique files | 3605.6 KiB (3,692,110 B) | 1213.5 KiB (1,242,586 B) | not reported |

Vite PWA logs 215 precache **entries** / 3,604.91 KiB raw; 211 resolve to
unique files under `dist`, which is what `build-report.ts` counts. The
precache includes lazy route chunks and both locales; it is a service-worker
install cost, not initial JavaScript.

### Improvements delivered

- **No upfront `driver.js` or its CSS.** `src/contexts/OnboardingContext.tsx`
  validates tour targets and exits early when fewer than two are present, then
  dynamically imports `driver.js` and `driver.js/dist/driver.css` only when a
  tour actually starts. The built `driver` chunk (11.0 KiB gzip) and
  `driver-*.css` (1.28 KiB gzip) are not in `index.html`.
- **Lazy Quill editor.** `src/shared/editor/RichTextEditor.tsx` (Quill plus its
  CSS) is loaded with `React.lazy` from
  `src/features/settings/components/LegalSettingsForm.tsx`, and
  `MessageEditorImpl.tsx` is lazy from `MessageEditor.tsx`. Quill (56.4 KiB
  gzip) and `quill-*.css` (3.60 KiB gzip) are out of the initial request.
- **Charts and motion no longer initial.** `chart.js` / `react-chartjs-2`
  (60.9 KiB gzip) and `framer-motion` (49.0 KiB gzip) are separate chunks
  consumed by lazy routes/components.
- **Vite/`manualChunks` fix.** `vite.config.ts` uses Rolldown
  `build.rolldownOptions.output.codeSplitting.groups` (`vendor`, `charts`,
  `motion`, `quill`, `date-fns`, `rollbar`, `driver`, `dompurify`) instead of
  the legacy `manualChunks` shim. The shim pulled recursively included
  dependencies (including React) into the charts chunk, which made `chart.js`
  an initial modulepreload.
- **Shared UI barrel removed.** There is no `src/shared/ui/index.ts`, no
  `@/shared/ui` import remains in `src`, and every shared UI consumer imports
  the module directly (for example `@/shared/ui/Button`).
- **On-demand docs and locale data.** `src/features/docs/content/index.ts`
  uses non-eager `import.meta.glob` loaders per locale, so only the requested
  locale's markdown is downloaded and cached. `LocaleContext` keeps Spanish
  (the default) static and loads `en` on demand; the `en` chunk (40.9 KiB
  gzip) is not initial.
- **SWR data layer.** `src/shared/query` provides deterministic GET keys,
  request deduplication, bounded retries, mutation invalidation, and session
  cache clearing (details in section 3).

## 2. Vercel React best-practices audit

Method: read all 70 rule files at
`/Users/sergioperalta/.agents/skills/vercel-react-best-practices/rules/` and
checked `src/`, `vite.config.ts`, `dist/index.html`, and the build report.
`Compliant` means the reviewed paths follow the rule and no change was needed;
it is a targeted audit, not a guarantee for every component. `Deferred` means
the rule is applicable but was not changed in this pass; most carry no measured
bottleneck and are left as opportunities.

### 2.1 Eliminating Waterfalls (`async-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `async-api-routes` | N/A | No API routes or Server Actions; this SPA calls an external API through `apiClient`. |
| `async-cheap-condition-before-await` | Compliant | `OnboardingContext.startTour` filters existing DOM targets and returns before importing `driver.js`; retry and auth guards are synchronous. Spot-checked. |
| `async-defer-await` | Compliant | Lazy routes/components and the locale/docs loaders are awaited only when that route or feature needs them; no eager top-level awaits in reviewed paths. |
| `async-dependencies` | N/A | No `better-all`/partial-dependency chains; grouped reads use `Promise.all` / `Promise.allSettled`. |
| `async-parallel` | Compliant | Independent work is parallelized: driver JS + CSS imports in `OnboardingContext`, `loadProject()` + `mutateInstructions()` in payment instructions, lot + project in the reserve page, and dashboard/project `Promise.allSettled` reads. |
| `async-suspense-boundaries` | N/A | No RSC/SSR streaming; `Suspense` only wraps lazy route/component chunks. |

### 2.2 Bundle Size Optimization (`bundle-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `bundle-barrel-imports` | **Applied/fixed** | `src/shared/ui` barrel deleted; all imports are direct (0 `@/shared/ui` imports in `src`). |
| `bundle-analyzable-paths` | Compliant | Route lazy imports and `localeLoaders` use static string specifiers; docs use literal `import.meta.glob` patterns. |
| `bundle-dynamic-imports` | **Applied/fixed** | All route pages use `React.lazy` in `src/routes.tsx`; Quill editor, `MessageEditorImpl`, `driver.js`, charts, and motion are dynamically loaded. |
| `bundle-conditional` | **Applied/fixed** | `driver.js` + CSS only after a valid tour starts; Quill only with the editor; docs per locale; `en` dictionary only when selected. |
| `bundle-defer-third-party` | Deferred (partial) | Reviewed: Driver, Quill, Chart.js, and motion are deferred, but Rollbar remains statically imported in `src/main.tsx` and its chunk (25.67 KiB gzip) is an initial modulepreload. It is kept eager to capture early errors; lazy init after first paint is accepted as a future candidate if error coverage allows it. |
| `bundle-preload` | Deferred (reviewed) | No hover/focus preloading of lazy route chunks; only Vite's initial modulepreload is used. No measured navigation complaint, so no change was warranted; preloading would add router complexity without evidence. |

### 2.3 Server-Side Performance (`server-*`)

All 10 rules are **N/A**: there is no RSC, SSR, route handler, Server Action,
or server-side data layer in this client-rendered Vite SPA.

| Rule | Status |
| --- | --- |
| `server-after-nonblocking` | N/A |
| `server-auth-actions` | N/A |
| `server-cache-lru` | N/A |
| `server-cache-react` | N/A |
| `server-dedup-props` | N/A |
| `server-hoist-static-io` | N/A |
| `server-no-shared-module-state` | N/A |
| `server-parallel-fetching` | N/A |
| `server-parallel-nested-fetching` | N/A |
| `server-serialization` | N/A |

### 2.4 Client-Side Data Fetching (`client-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `client-swr-dedup` | **Applied/fixed** | `QueryProvider` + SWR in `src/shared/query`: 2 s `dedupingInterval`, deterministic sorted GET keys, and `useApiQuery` in components. `useApiQuery.test.tsx` proves equivalent keys share one request. |
| `client-event-listeners` | **Applied/fixed (partial)** | `Menu` now shares one module-level `matchMedia` listener and snapshot for every mounted menu via `useSyncExternalStore` (`Menu.perf.test.tsx`: 30 menus use 1 `matchMedia` lookup and 1 change listener, removed on unmount). `OnboardingTour` keeps a single `start-onboarding-tour` window listener across route changes (`OnboardingTour.test.tsx`). Remaining listeners (`AuthContext`, popovers, search) are single-instance or cleaned up per component; no further duplication hotspot was measured. |
| `client-passive-event-listeners` | Deferred (reviewed) | The menu scroll-close listener in `src/shared/ui/Menu.tsx` still uses a capture scroll listener without `{ passive: true }`. It is active only while a menu is open, no wheel/touch listeners were found, and no scroll-jank measurement exists; not changed. |
| `client-localstorage-schema` | Deferred (reviewed) | Stored values are validated/normalized on read and guarded on write (`BrandingContext`, `GeneralSettingsContext`, stored session), and the SWR cache is not persisted. Keys are not versioned, but no storage-size or migration issue was measured; versioning was not warranted. |

### 2.5 Re-render Optimization (`rerender-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `rerender-defer-reads` | Deferred (reviewed) | State reads in the reviewed hot paths already happen at the usage point or are passed as props; no measured re-render bottleneck justified moving reads. |
| `rerender-memo` | Compliant | `memo` is used on list/card hot spots such as `PaymentItem`, contract cards, and analytics cards (20+ `memo` usages in `src`). |
| `rerender-memo-with-default-value` | Deferred (reviewed) | Reviewed memoized cards/lists and default parameters: default object/array props found (for example `credits = []`, `sellers = []`) are on non-memoized components, while memoized hot components use primitives such as `isLoading = false`. No change warranted. |
| `rerender-dependencies` | **Applied/fixed (partial)** | The `OnboardingTour` restart listener now mounts once with `[]` dependencies and reads current path/role/start handler through refs instead of re-subscribing on route changes (`OnboardingTour.test.tsx`: one listener across navigation). Other reviewed effects generally depend on primitives; not exhaustively converted. |
| `rerender-derived-state` | **Applied/fixed (partial)** | `Menu` now subscribes to a derived viewport snapshot through a shared `useSyncExternalStore` (`Menu.perf.test.tsx`), replacing per-menu media-query state. Other derived subscriptions were not systematically converted. |
| `rerender-derived-state-no-effect` | **Applied/fixed (partial)** | `NotificationsBell` synchronizes list/assignment data, `GlobalSearch` resets the route query, and `Layout` resets the drawer during render instead of in post-commit effects, so stale state is never committed. Other effect-synchronized state remains as-is. |
| `rerender-functional-setstate` | Compliant | Spot-checked functional `setState(prev => ...)` updates where the previous value matters. |
| `rerender-lazy-state-init` | Compliant | Storage-backed state uses lazy initializers, for example `useState(() => readCachedBranding())` and `useState(() => readCachedSettings())`. |
| `rerender-simple-expression-in-memo` | Deferred (reviewed) | `useMemo` is used for computed collections/objects and formatter configuration; no simple primitive expression wrapped in `useMemo` was identified as worth removing on a hot path. |
| `rerender-split-combined-hooks` | Deferred (reviewed) | No combined hook with independently changing inputs and measured extra work was found; splitting would add API churn without evidence. |
| `rerender-move-effect-to-event` | Deferred (reviewed) | Reviewed effects are subscriptions, timers, or data synchronization, not interaction-derived state that belongs in an event handler. |
| `rerender-transitions` | Deferred (reviewed) | React Router's `v7_startTransition: true` is enabled in `src/Router.tsx`; no measured navigation lag justified converting other updates to `startTransition`. |
| `rerender-use-deferred-value` | Deferred (reviewed) | Search/filter inputs were reviewed; no measured typing lag justified deferring their derived renders. |
| `rerender-use-ref-transient-values` | Deferred (reviewed) | No high-frequency transient value (pointer position, keystroke counter) lives in render state on a reviewed hot path; the refs added for the tour serve handler identity, not transient rendering. |
| `rerender-no-inline-components` | Compliant | No render-time inline component definitions were found in the reviewed modules. |

### 2.6 Rendering Performance (`rendering-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `rendering-activity` | Deferred (reviewed) | React `<Activity>` is not used for show/hide; reviewed views use conditional rendering and no heavy hidden panel cost was measured. Adopting `<Activity>` would change hidden-tree state/effect semantics without evidence. |
| `rendering-animate-svg-wrapper` | Deferred (reviewed) | Motion is lazy-loaded; no animated SVG element on a hot path was identified, so no wrapper refactor was warranted. |
| `rendering-conditional-render` | Deferred (reviewed) | JSX `&&` conditionals remain across the app; no rendered `0`/`NaN` incident is reported and converting them is not justified without a concrete case. |
| `rendering-content-visibility` | Deferred (reviewed) | Long lists (payments, projects, audits) exist, but no paint/scroll measurement shows a bottleneck, and `content-visibility: auto` can affect find-in-page and measured row heights. Not applied without measurement. |
| `rendering-hoist-jsx` | Deferred (reviewed) | Reviewed JSX is mostly small and data-dependent; no static subtree with measured allocation cost was found to hoist. |
| `rendering-hydration-no-flicker` | N/A | No SSR/hydration; pure client render. |
| `rendering-hydration-suppress-warning` | N/A | No SSR/hydration. |
| `rendering-resource-hints` | Deferred (reviewed) | `dist/index.html` relies only on Vite's modulepreload and CSS link; no external critical font/script/preconnect hint was identified as missing, and Rollbar's eager chunk is the accepted limitation tracked under `bundle-defer-third-party`. |
| `rendering-script-defer-async` | Compliant | The built page emits only `<script type="module">` (deferred by default); no render-blocking classic scripts remain. |
| `rendering-svg-precision` | Deferred (reviewed) | No SVGO pass was added and public icons/SVGs were left unchanged; their sizes are not a measured bottleneck and visual changes need dedicated review. |
| `rendering-usetransition-loading` | Deferred (reviewed) | Loading states remain manual (`PageLoader`, `isLoading` flags); no measured interaction jank justified the transition refactor. |

### 2.7 JavaScript Performance (`js-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `js-batch-dom-css` | Deferred (reviewed) | No measured layout-thrashing path was found; imperative editor/tour/dialog code was left unchanged because it depends on browser measurement or third-party APIs. |
| `js-cache-function-results` | **Applied/fixed (partial)** | Formatter construction is cached by locale/options in module-level `Map`s (`formatters.ts`), and `LocaleContext.t` caches dotted key paths and resolved dictionary values (`LocaleContext.perf.test.tsx`: 1,000 repeat calls after the first lookup perform no dictionary walk). `formatters.perf.test.ts` proves `Intl` construction is reused across repeated calls. Other function results were not systematically memoized. |
| `js-cache-property-access` | Deferred (reviewed) | No hot loop with repeated property traversal was measured; caching would reduce readability without evidence. |
| `js-cache-storage` | Compliant | `apiClient` keeps the auth token in a module variable and reads storage only as fallback (`apiClient.perf.test.ts`); contexts hydrate localStorage once into state and then read through SWR. |
| `js-combine-iterations` | Deferred (reviewed) | No measured large-list multi-pass hotspot was found; combining loops was not warranted. |
| `js-early-exit` | Compliant | Guard clauses return before expensive work: tour target check before import, non-retryable errors, anonymous 401, blank parameters dropped, and closed `LoginTermsModal`/`PasswordResetModal` return before building translation/copy arrays (`LoginTermsModal.perf.test.tsx` asserts no translation work while closed). |
| `js-flatmap-filter` | Deferred (reviewed) | No measured allocations in map/filter chains justified rewriting them as `flatMap`; readability was kept. |
| `js-hoist-regexp` | Deferred (reviewed) | No hot-loop RegExp construction was found in reviewed paths; module-level constants already cover frequently used patterns. |
| `js-index-maps` | Deferred (reviewed) | Repeated linear lookups exist in some list helpers, but no measured hotspot justified building index maps. |
| `js-length-check-first` | Deferred (reviewed) | Array-comparison helpers showed no measured cost; no change warranted. |
| `js-min-max-loop` | Deferred (reviewed) | No min/max-over-sort path was measured as a bottleneck; no change warranted. |
| `js-request-idle-callback` | Deferred (reviewed) | No idle scheduling was added: Rollbar initialization remains eager (accepted limitation) and docs/locale loading is already deferred by route/interaction rather than by idle callback. |
| `js-set-map-lookups` | Deferred (reviewed) | `Set`/`Map` are already used where membership matters (Menu listener set, formatter caches, query invalidation prefixes); no systematic conversion was needed for measured lookups. |
| `js-tosorted-immutable` | Deferred (reviewed) | Standard `.sort()` remains, usually on copied arrays; no mutation bug is reported and no conversion was performed. |

### 2.8 Advanced Patterns (`advanced-*`)

| Rule | Status | Evidence / reason |
| --- | --- | --- |
| `advanced-effect-event-deps` | N/A | `useEffectEvent` is not used in the codebase. |
| `advanced-event-handler-refs` | **Applied/fixed (partial)** | `OnboardingTour` stores the latest pathname/role/start handler in refs so its window listener and timers remain stable and do not re-subscribe on route changes (`OnboardingTour.test.tsx`). Other handler-ref opportunities were not systematically converted. |
| `advanced-init-once` | Compliant | Rollbar construction, the validation reporter, and service-worker registration run at module scope in `src/main.tsx`, once per app load. |
| `advanced-use-latest` | N/A | No `useEffectEvent` adoption or `useLatest` helper. |

## 3. Behavior changes

### 3.1 Response validation (fail-closed)

`src/lib/apiClient.ts` now treats an invalid successful response as an error:

- On a 2xx JSON response with a `schema`, malformed JSON or a schema mismatch
  rejects with `ApiError` `code: "INVALID_RESPONSE"`, preserves the HTTP
  `status`, and exposes `issues` entries with `path` / `code` / `message`. The
  validation error deliberately carries no response `body`.
- Telemetry through `src/lib/apiValidation.ts` reports the stripped endpoint
  (query string removed), method, status, code, and issues only — never the
  response payload, request data, or token.
- Non-JSON calls must opt out explicitly with `responseType` `"blob"`,
  `"response"`, or `"none"`; those modes do not take a schema and are not
  parsed/validated. An empty success body with a schema is allowed only when
  the schema accepts `{}`.
- **QA hardening — relied-upon payloads are required.** Feature schemas were
  tightened so an empty object or a payload missing fields the UI relies on
  fails validation instead of rendering blank/partial data. This covers the
  response-level schemas in analytics, commissions, contracts, dashboard,
  payments, projects, seller, and users, with schema tests asserting that
  empty or incomplete payloads are rejected (for example
  `payments/schemas.test.ts`, `seller/schemas.test.ts`,
  `projects/__tests__/schemas.test.ts`). Extra fields remain accepted where
  the schemas use `looseObject`, preserving forward compatibility.
- **Seller raw evidence uses centralized validation.** The one raw-response
  path, `sellerApi.fetchHistoricalEvidence` in `src/features/seller/api.ts`,
  is centralized: it treats 404 as "no evidence", converts non-OK responses to
  errors, and for a JSON response validates `evidence_url` with
  `evidenceUrlResponseSchema`. Malformed JSON or an invalid URL rejects through
  the same payload-free `INVALID_RESPONSE` reporter path (`api.test.ts` covers
  external URL, schema-invalid JSON, malformed JSON, 404, and blob download).
  Binary evidence is read from the raw `Response` and downloads use an
  explicit `responseType: "blob"`.
- Feature call-site scan (non-test `src`, TypeScript AST, not committed): 144
  `apiClient.*` / `request` calls — 127 pass `schema`, 12 pass an explicit
  `responseType`, 5 are internal `request` wrapper calls inside `apiClient.ts`.
  All 139 feature call sites are therefore schema-validated or explicitly
  non-JSON.
- Caveat: `apiClient.get/post/put/patch/delete` require a `schema` or an
  explicit `responseType` at compile time for JSON, but the exported low-level
  `request()` keeps a no-schema JSON overload (`JsonRequestOptions`) for
  internal/test callers, and a validation test covers that legacy fallback.
  Feature code must use `apiClient`; `request()` is the remaining escape
  hatch rather than a second public convention.

`src/lib/apiClient.validation.test.ts` has 16 tests covering schema parsing,
malformed JSON, status preservation, payload-free telemetry, empty bodies,
HTTP errors not being masked, raw/blob/none modes, 401 handling, and a failing
reporter not hiding the validation error.

No live backend schema smoke test or browser E2E run was performed: response
contracts are verified with unit/jsdom tests against repository fixtures and
call-site types, not against a running API.

### 3.2 SWR freshness, invalidation, and sessions

Implemented in `src/shared/query/`:

- **Keys and dedup:** deterministic `GET <path>` keys with merged, sorted,
  blank-free query parameters; `dedupingInterval: 2000`; never persisted to
  `localStorage`/`sessionStorage`.
- **Freshness defaults (`queryConfig.ts`):** `revalidateIfStale: true`,
  `revalidateOnReconnect: true`, `revalidateOnFocus: false`,
  `refreshInterval: 0`, `refreshWhenHidden: false`,
  `refreshWhenOffline: false`, `keepPreviousData: false`, no persistence
  provider.
- **Retries (`queryRetry.ts`):** at most 3 retries, 1 s exponential base,
  8 s cap. Only network failures (including `ApiError` without a status) and
  5xx responses retry. 4xx responses, `INVALID_RESPONSE` validation failures,
  aborted requests, and other final errors are not retried.
- **Write invalidation:** after a successful non-GET request, `apiClient`
  derives the resource prefix from the first three path segments (or uses the
  explicit `invalidate` prefixes), notifies the registered SWR invalidator, and
  purges the service-worker API cache. Invalidation uses a filter-only SWR
  `mutate`, so matching mounted keys revalidate while their previously
  validated data stays visible; if the refresh fails, SWR exposes the error
  and keeps the old data instead of blanking the screen
  (`useApiQuery.test.tsx`). Prefix matching respects path boundaries.
- **Cross-resource invalidation:** writes declare prefixes for other resources
  they affect instead of relying only on the endpoint prefix. Examples:
  payment approvals/receipts invalidate `/api/v1/payments` and
  `/api/v1/contracts`; contract mutations invalidate `/api/v1/projects` and
  `/api/v1/contracts`; contract transaction/payment actions also include
  `/api/v1/payments`; project mutations invalidate `/api/v1/projects` and
  `/api/v1/contracts`; accepting an assignment invalidates
  `/api/v1/assignments` and `/api/v1/notifications`.
- **QA-fixed persistence of stale data after failed refresh:** the earlier
  custom-cache behavior that dropped data on revalidation was removed; cached
  data now survives refresh failures as described above.
- **Session behavior:** `AuthContext` calls `clearApiQueryCache()` on login,
  logout, impersonation, and return to admin, and also purges the service
  worker cache where applicable. The clearer sends a sentinel `mutate`, then
  `undefined`, then `unload({ revalidate: false })`, so closed/hidden views
  drop identity-scoped data and in-flight responses cannot repopulate the cache
  after a session swap. A 401 with a token dispatches `auth:unauthorized`; the
  handler decides what to do.
- **Contexts and the last read screens use SWR.** `BrandingContext` and
  `GeneralSettingsContext` use `useSWR` over the schema-validated branding and
  settings APIs, keep localStorage as a synchronous seed/fallback, and write
  authoritative mutation responses back into the SWR entry with
  `revalidate: false` so a stale GET cannot resurrect old values. The remaining
  read helpers — `usePaymentStats`, `useUserStats`, `useSellerOptions`,
  `useCommissionRules`, `useFinancingBanks`, and `useContractPayments` — use
  `useSWR`/`useApiQuery` with bounded deduping windows and mutation
  invalidation. No production caller of the removed query cache remains.

Focused tests: `queryKeys.test.ts` (13), `queryRetry.test.ts` (9),
`queryInvalidation.test.ts` (5), `useApiQuery.test.tsx` (5, including shared
request for equivalent keys, nested/explicit invalidation, and retained data
after a failed post-write refresh), and
`sessionCache.test.tsx` (2, confirming mounted reads drop to `undefined`, no
revalidation fires on clear, the next mount fetches, and nothing is stored).

### 3.3 Test gate results

| Command | Result |
| --- | --- |
| `npm run build` | Passed; `built in 431ms`; PWA logged 215 precache entries / 3604.91 KiB. |
| `npm run typecheck` | Passed (`tsc -b`). |
| `npm run lint` | Passed: 0 errors, 8 `react-refresh/only-export-components` warnings in existing context/component files. |
| `npm run test:run` | Passed: **214 test files, 1518 tests**. |
| `openspec validate optimize-typescript-swr-performance --strict` | Passed. |
| `npm run deadcode` | Passed (Knip, exit 0). |
| `npm run verify` | Passed (exit 0) as the final aggregate gate (typecheck, lint, test:run, build). |
| `node scripts/build-report.ts` | Passed; numbers in section 1. |

The `verify` script is the aggregate of typecheck, lint, test:run, and build.
The only changes made after the final gates are documentation/OpenSpec files
and the task checklist.

### 3.4 OpenSpec task checklist status (sections 4–7)

- **4.1–4.4 checked.** Schemas are feature-local and inferred; normal
  `apiClient` JSON methods require a schema and parse centrally; validation
  errors are distinct, payload-free `ApiError`s; all 139 feature call sites are
  schema-validated or explicitly non-JSON. The live-backend contract audit was
  not available and is recorded under limitations (unit/jsdom only).
- **5.1–5.4 checked.** SWR query layer, write invalidation and session reset,
  full read-screen migration, and bounded retry/freshness/no-persistence
  behavior are delivered.
- **6.1, 6.2, 6.3, 6.6 checked.** The rule audit, waterfall removal, bundle
  work, and final build report are complete.
- **6.4 checked for the measured rendering/re-render problems.** Render-phase
  state sync (`NotificationsBell`, `GlobalSearch`, `Layout`), stable
  callbacks/listeners, and closed-modal early returns were delivered and
  tested. Re-render/render rules without a measured problem — transitions or
  deferred values for search/filter updates, long-list `content-visibility`,
  and broader context-subscription refactors — were reviewed and remain
  deferred with explicit reasons in section 2, so this does not mean every
  render rule was applied.
- **6.5 checked for the measured JavaScript hot paths and listener work.** `t`
  lookup caching, `Intl` formatter caching, the shared `Menu` media-query
  listener, and the single `OnboardingTour` listener were delivered with
  deterministic counters/tests. Passive scroll listeners, lookup maps/sets,
  hoisted regular expressions, combined passes, and idle deferral were
  reviewed and not changed without a measured need (reasons in section 2).
- **7.1–7.3 checked.** OpenSpec strict validation, dead-code, typecheck, lint,
  all tests, and production build pass. 7.2 is checked with the documented
  limitation: no live backend schema smoke and no browser E2E were available;
  jsdom tests and repository fixtures cover sign-in/navigation, reads,
  invalidation, session changes, validation failure, and offline/retry
  behavior. 7.3's summary is this report.

## 4. Remaining limitations and verification

### Remaining limitations / opportunities

- **Initial payload is still dominated by vendor code:** `vendor` 158.81 KiB
  gzip, `LocaleContext` shared chunk 77.70 KiB, app entry 38.21 KiB, and
  Rollbar 25.67 KiB. Rollbar remains an initial modulepreload and eager SDK
  import (`bundle-defer-third-party` partial), deliberately kept to capture
  early errors.
- **Zod and SWR are part of the final bundle cost.** The final 300.83 KiB
  initial-JS figure already includes the validation schemas/Zod and SWR plus
  the QA and render-performance changes; no Zod/SWR bytes are excluded from the
  reported numbers. The final build is 0.91 KiB above the 299.92 KiB measured
  before that data-layer work.
- **Precache is larger than initial JS:** 211 unique files / 3,605.6 KiB raw /
  1,213.5 KiB gzip (Vite logs 215 entries / 3,604.91 KiB raw). The service
  worker still precaches every lazy chunk, both locales, images, and fonts, so
  a cold PWA install downloads far more than the 300.83 KiB of initial
  JavaScript. Lazy loading improves startup parse/execute cost, not total
  precache bytes.
- **No live backend schema smoke test or browser E2E.** Verification is
  unit/jsdom tests against repository fixtures and call-site type checks only;
  there is no run against a real backend, and no Playwright/Cypress E2E or
  `fetchHistoricalEvidence` browser smoke. Schema hardening is therefore
  validated against recorded shapes, not live production payloads; a backend
  contract change can still surface as an `INVALID_RESPONSE` until a live
  smoke run is available.
- **No measured real-browser metrics:** figures are static gzip/brotli sizes
  and jsdom tests; there is no Lighthouse/WebPageTest/LCP/INP run and no
  automated bundle-size budget in CI.
- **No intent preloading** of lazy route chunks (`bundle-preload` deferred);
  charts/docs/settings chunks are fetched only after navigation or interaction.
- **Imperative operations are intentional and were not replaced:** Quill is
  driven through `forwardRef`/`useImperativeHandle` and direct editor DOM APIs
  (`src/shared/editor/RichTextEditor.tsx`); `driver.js` drives the onboarding
  tour against DOM selectors; Chart.js renders to canvas; `Dialog` and `Menu`
  manage focus/focus traps and focus restoration imperatively; docs build a
  table of contents by querying rendered headings; layout/save bars measure
  DOM bounds; the service worker is registered imperatively. These depend on
  third-party imperative APIs or browser focus/measurement behavior.
- **Deferred React rules:** 31 rules remain deferred (plus partial rollouts
  listed in the tables): examples are no React Compiler pass, no
  `content-visibility` on long lists, no transitions/deferred values, no hover
  preloading, no SVG precision pass, and no idle-callback scheduling. Every
  deferred row in section 2 was re-reviewed and states why no change was made
  (no measured bottleneck or an accepted limitation); none is simply
  unexamined.
- **SWR session clear drops in-memory data.** `clearApiQueryCache()` is
  intentionally destructive: on login, logout, impersonation, and return to
  admin it removes cached and in-flight identity-scoped data rather than
  retaining it across identities. Screens refetch after a session change, and
  the in-memory cache is never persisted.
- **Validation is not absolute for every exported API.** The low-level
  `request()` overload can still be called without a schema; feature
  `apiClient.*` calls require a schema or explicit `responseType`, but the
  escape hatch remains. `apiClient.validation.test.ts` covers the legacy
  fallback.
- **Storage keys are not versioned**; see the caveats above.
- **Service-worker API caching is a separate layer:** a 60 s `NetworkFirst`
  cache for `/api/v1` GETs remains in `vite.config.ts`; SWR invalidation and
  `purgeApiCache()` on writes are what keep the two layers from serving
  pre-mutation data.
- **Server-side rules are not applicable** (no backend in this repository);
  they should be revisited if the API ever moves into this app.

### Verification commands

```bash
# Build and measure the current artifacts
npm run build
node scripts/build-report.ts
node scripts/build-report.ts --json

# Focused behavior tests
npx vitest run src/lib/apiClient.validation.test.ts src/shared/query

# Full gates
npm run typecheck
npm run lint
npm run test:run
npm run deadcode
npm run verify
openspec validate optimize-typescript-swr-performance --strict

# Confirm no shared UI barrel remains
test ! -e src/shared/ui/index.ts
! grep -rEn "from ['\"]@/shared/ui['\"]" src

# Confirm the removed custom query cache has no current references
! grep -rnE "queryCache|useCachedQuery|fetchQuery" src AGENTS.md README.md openspec/specs \
  documentation/architecture documentation/guides documentation/features documentation/design
```

### Documentation changes in this pass

- Added this report and linked it from `documentation/README.md`.
- Updated the shared UI barrel wording in `AGENTS.md`,
  `documentation/architecture/overview.md`,
  `documentation/guides/development.md`, and
  `documentation/design/implementation-map.md`: the barrel is removed and all
  imports are direct.
- Updated the chunking bullet in `documentation/architecture/overview.md` to
  describe the current Rolldown `codeSplitting.groups` configuration.
- Updated this report with the final post-QA/post-render-pass measurements,
  rule statuses, and limitations.
- Fixed the `patch`/`delete` examples in
  `documentation/architecture/api-and-auth.md` to pass a schema (and marked
  the examples as TypeScript); checked the remaining documentation for
  schema-less `apiClient` examples and found none.
- Updated the section 4–7 checkboxes in
  `openspec/changes/optimize-typescript-swr-performance/tasks.md` to match the
  delivered state.

The only remaining `queryCache` / `useCachedQuery` references are historical
design/proposal/task text in the earlier, unarchived OpenSpec changes
`add-client-data-cache` and `add-user-impersonation`; they describe the cache
that this change removed and were left as historical records. No current
documentation, source, spec, or agent instruction references the removed API.

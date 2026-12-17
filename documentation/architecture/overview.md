# Architecture Overview

FinteraUI is a client-rendered React single-page application built with Vite
and strict TypeScript. It talks to the Fintera backend over a JSON API and is
installable as a PWA.

## High-level structure

```
main.tsx
  └─ RollbarProvider / ErrorBoundary (Rollbar)
      └─ BrandingProvider
          └─ AuthProvider
              └─ GeneralSettingsProvider
                  └─ ConfirmProvider
                      └─ App
                          └─ LocaleProvider
                              └─ OnboardingProvider
                                  └─ ToastProvider
                                      └─ ErrorBoundary
                                          └─ Router (React Router 7)
                                              └─ Layout (sidebar, header)
                                                  └─ lazy-loaded feature pages
```

`src/main.tsx` composes the outermost providers and mounts the app;
`src/App.tsx` adds the locale, onboarding, toast, and error-boundary layers.

## Feature modules

Domain code lives in `src/features/<domain>/`:

| Feature | Path | Responsibility |
| --- | --- | --- |
| Analytics | `src/features/analytics` | Revenue, distribution, and seller performance views |
| Audits | `src/features/audits` | Audit timeline and details |
| Auth | `src/features/auth` | Sign in, sign up, and auth API calls |
| Banks | `src/features/banks` | Financing banks list and editing |
| Branding | `src/features/branding` | Brand identity, palette, logos, and theme settings |
| Commissions | `src/features/commissions` | Commission rules, credits, and historical validation |
| Common | `src/features/common` | Shared feature-level pages such as `ForbiddenPage` |
| Contracts | `src/features/contracts` | Contract details, payment schedule, notes, ledger |
| Dashboard | `src/features/dashboard` | Home dashboard and seller view |
| Docs | `src/features/docs` | In-app documentation browser and search |
| Financing | `src/features/financing` | Financing upload and summary timelines |
| Payments | `src/features/payments` | Payment list, filters, and payment actions |
| Projects | `src/features/projects` | Projects, lots, reservations, and lot CRUD |
| Seller | `src/features/seller` | Seller workspace, clients, commissions, historical import |
| Settings | `src/features/settings` | Personal info, security, terms, and admin settings |
| Users | `src/features/users` | User list, create, profile, and client portfolio |

Each feature typically contains:

- `api.ts` — feature-specific calls built on `apiClient`.
- `schemas.ts` — feature-local Zod schemas for API responses.
- `pages/` — route-level components, default-exported for lazy loading.
- `components/` — presentational and feature-local UI.
- `hooks/` — feature-specific hooks.
- `types.ts` / `utils/` — domain types and pure helpers where needed.

## Shared modules

| Path | Responsibility |
| --- | --- |
| `src/shared/ui` | Reusable UI primitives (Button, Input, Dialog, Table, ...); import each module directly (the `index.ts` barrel has been removed) |
| `src/shared/api` | Cross-feature API helpers (notifications, reports) |
| `src/shared/query` | SWR query provider, `useApiQuery`, query keys, invalidation, retry, and session cache |
| `src/shared/auth` | Route guards and role/session helpers |
| `src/shared/layout` | App shell, navigation, and keyboard shortcuts |
| `src/shared/header`, `sidebar` | Header bar, global search, notifications, navigation sidebar |
| `src/shared/forms`, `modals`, `overlays`, `error` | Cross-cutting UI building blocks |
| `src/shared/branding`, `editor`, `export` | Branding, rich-text editing, and export helpers |
| `src/shared/utils` | Formatters, sanitization, and status helpers |
| `src/lib/apiClient.ts` | Typed fetch wrapper used by all HTTP calls |
| `src/lib/apiValidation.ts` | Response-validation error code and payload-free telemetry hook |
| `src/lib/apiCache.ts` | Purges the service-worker API cache after writes |
| `src/contexts` | Auth, Branding, GeneralSettings, Locale, Onboarding, Theme, and Toast providers |
| `src/hooks` | Shared hooks such as `useDebounce` |

## Routing

Routes are declared in `src/routes.tsx` (`appRoutes`) and passed to
`createBrowserRouter` by `src/Router.tsx`. All feature pages are lazy-loaded
with `React.lazy` and wrapped in `Suspense`, with `RouteErrorElement` as the
route error boundary.

Guards (all in `src/shared/auth`):

- `AdminRoute` — requires the `admin` role.
- `AdminOrOwnerRoute` — allows admins, collaborators, and sellers, or a user
  accessing their own `:userId` resource.
- `AdminOrCollaboratorRoute` — allows admins and collaborators.
- `SellerRoute` — allows admins and sellers for the seller workspace.

All guards redirect unauthenticated visitors to `/signin` and force a password
change through `/settings/user/:id/security` when required.

See [API and auth](api-and-auth.md) for details.

## State and data flow

```
QueryProvider (src/shared/query) / QueryInvalidationRegistrar
  └─ useApiQuery (deterministic GET key + Zod schema)
      └─ feature api.ts / feature schemas.ts
          └─ apiClient (src/lib/apiClient.ts)
              └─ fetch(VITE_API_URL + endpoint)
```

- There is no global client-state store. UI state is local to
  pages/components, with cross-cutting state held in React contexts. Server
  reads are cached in memory by SWR through `src/shared/query`.
- Auth state is owned by `AuthContext`; token changes are mirrored into
  `apiClient` with `setAuthToken`.
- A `401` response dispatches `auth:unauthorized` on `window`; `AuthContext`
  listens for it and logs the user out.

## Notifications bell

`src/shared/header/NotificationsBell.tsx` loads notifications from
`GET /api/v1/notifications` in cursor-paged batches of 20. The first response
is the newest page; the "Load more" button requests `cursor=<last loaded ID>`
and appends the result, hiding itself when `has_more` is false. The bell badge
uses the server `unread_count` rather than counting loaded rows, and selecting
"No leídas" refetches with `status=unread` instead of filtering in memory.

## Data fetching and caches

Two cache layers sit above the network:

- In-memory SWR query layer (`src/shared/query`): `QueryProvider` wraps the app
  with `querySwrConfig`, and `useApiQuery` fetches through `apiClient` using a
  Zod schema. Keys are `GET <path>` with merged, sorted, blank-free query
  parameters (`queryKeys.ts`), so equivalent reads share one cache entry.
  `queryInvalidation.ts` and `queryInvalidator.ts` bridge successful writes to
  SWR revalidation; `queryRetry.ts` holds retry policy; `sessionCache.ts`
  drops cached data and in-flight reads. SWR storage is in memory only (no
  persistence provider).

  Defaults (`queryConfig.ts`): no polling (`refreshInterval: 0`), no focus
  refetch (`revalidateOnFocus: false`), reconnect revalidation
  (`revalidateOnReconnect: true`), stale revalidation on mount, 2-second
  deduping, and no `keepPreviousData`. Retries are bounded to 3 attempts with
  exponential backoff (1 s base, 8 s cap) and apply only to network failures
  and 5xx responses; 4xx responses, `INVALID_RESPONSE` validation failures,
  and aborted requests are final.

  A successful non-GET request in `apiClient.ts` invalidates matching cached
  GET keys by resource prefix — the first three path segments by default
  (e.g. `/api/v1/projects`) or the prefixes passed via the mutation
  `invalidate: [...]` option — and drops their cached data while revalidating
  mounted entries. Matching respects path boundaries (`/api/v1/projects`
  matches nested lots and query variants, not `/api/v1/projects-archive`).
  `AuthContext` calls `clearApiQueryCache` on login, logout, impersonation,
  and return to admin so one identity's reads cannot leak into another's
  session.

- Service worker runtime cache (`vite.config.ts`): see "Build and PWA" and
  `documentation/guides/deployment.md`. The same successful write purges it
  (`src/lib/apiCache.ts`).

Zod response validation is enforced by `apiClient`: every JSON response call
must pass a `schema` (feature-local in `src/features/<domain>/schemas.ts`).
A malformed JSON body or schema mismatch rejects with `ApiError` whose `code`
is `INVALID_RESPONSE`; the HTTP `status` is preserved and `issues` exposes
path/code/message diagnostics. The validation reporter registered in
`src/main.tsx` sends endpoint (query string stripped), method, status, code,
and issues to Rollbar without the response payload. Non-JSON calls use an
explicit `responseType` (`"blob"`, `"response"`, or `"none"`) and do not take
a schema.

`src/test/setup.ts` resets the SWR cache and query-invalidator registry before
each test.

## Build and PWA

`vite.config.ts` configures:

- Path aliases: `@` → `src`, `@config` → `config.ts` (mirrored in
  `tsconfig.app.json`; these are the only aliases).
- Explicit Rolldown `codeSplitting.groups` keep React in a single `vendor`
  chunk and isolate charts, motion, Quill, driver.js, date-fns, Rollbar, and
  DOMPurify. This replaces the legacy `manualChunks` shim that pulled React
  into the charts chunk and made chart.js an initial modulepreload.
- `vite-plugin-pwa` with `autoUpdate`, offline precaching (including fonts and
  icons), and a short-lived `NetworkFirst` cache for GET API responses. Binary
  downloads are excluded from runtime caching, and `apiClient` purges the API
  cache after successful writes (see `src/lib/apiCache.ts`).

## TypeScript toolchain

- All application source is `.ts` / `.tsx`; there are no `.js` / `.jsx` source
  files.
- `tsconfig.json` is a solution file referencing `tsconfig.app.json` (strict
  settings, covers `src/` and `config.ts`, including tests) and
  `tsconfig.node.json` (strict settings, covers `vite.config.ts`,
  `eslint.config.ts`, `tailwind.config.ts`, and `scripts/**/*.ts`).
- Project configuration is TypeScript: `vite.config.ts`, `eslint.config.ts`,
  `tailwind.config.ts`, `config.ts`, and `scripts/build-report.ts`.
- ESLint 10 uses a flat TypeScript config (`eslint.config.ts`) with
  `typescript-eslint` type-aware `recommendedTypeChecked` rules; runtime
  `prop-types` is not used and the package is not a dependency.
- `npm run typecheck` runs `tsc -b`; `npm run deadcode` runs Knip
  (`knip.json`); `npm run verify` runs typecheck, lint, tests, and build.
- CI (`.github/workflows/ci.yml`) runs a matrix of five jobs: Typecheck, Lint,
  Dead code, Test, Build.

## Documentation and specs

- This folder: architecture, guides, features, and QA.
- `openspec/specs/`: behavior contracts (source of truth for requirements).

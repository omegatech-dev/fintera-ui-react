# API and Authentication

## API client

All HTTP calls must go through `src/lib/apiClient.ts`. It wraps `fetch` with:

- Base URL from `VITE_API_URL` (`config.ts`).
- `Authorization: Bearer <token>` when a token is available.
- Serialized `params` query-string support (blanks are dropped).
- JSON request handling and Zod-validated JSON responses.
- `FormData` support (the browser sets the multipart boundary; do not set
  `Content-Type` manually).

```ts
import { apiClient } from "@/lib/apiClient";
import {
  deleteResponseSchema,
  drawingMutationResponseSchema,
  projectGetResponseSchema,
} from "@/features/projects/schemas";

const project = await apiClient.get("/api/v1/projects/1", {
  schema: projectGetResponseSchema,
});
await apiClient.post("/api/v1/projects", { project: { name: "New" } }, {
  schema: projectGetResponseSchema,
});
await apiClient.patch("/api/v1/drawings/1", { name: "Updated drawing" }, {
  schema: drawingMutationResponseSchema,
});
await apiClient.delete("/api/v1/drawings/1", {
  schema: deleteResponseSchema,
});
```

### Response schemas and validation

Every `apiClient` JSON response call requires a Zod `schema`;
`apiClient.patch(...)` and `apiClient.delete(...)` are no exception, so pass a
schema or an explicit `responseType` (for example `{ responseType: "none" }`)
to them as well. Schemas live feature-locally in
`src/features/<domain>/schemas.ts` and are passed by the feature `api.ts` that
calls `apiClient`. The resolved value is the parsed, schema-typed data.

Schemas require the fields the UI relies on: an empty object or a payload
missing required data fails validation instead of rendering partial UI.
Fields that are genuinely optional stay optional, and `looseObject` schemas
continue to accept extra server fields.

The exported low-level `request()` helper still keeps a generic no-schema JSON
overload for internal/test callers; feature code must use
`apiClient.get/post/put/patch/delete` rather than `request()`.

- Missing/malformed JSON or a schema mismatch on an otherwise successful
  response rejects with `ApiError`:
  - `code: "INVALID_RESPONSE"`.
  - `status` preserves the HTTP status (for example 200).
  - `issues` lists `{ code, path, message }` diagnostics.
  - `message` is `"Invalid response from the server"`.
- The validation reporter registered in `src/main.tsx` forwards the endpoint
  (query string stripped), method, status, code, and issues to Rollbar. It
  never includes the response payload or request body.
- Non-JSON calls opt out explicitly with `responseType`:
  - `"blob"` returns the response `Blob`.
  - `"response"` returns the raw `Response` for callers that inspect
    status/headers/body themselves.
  - `"none"` discards a successful body without parsing or validation.
  These modes do not accept a `schema`; `"json"` is the default and requires
  one.

### Query parameters

The wrapper serializes the `params` option, dropping blank values:

```ts
const data = await apiClient.get("/api/v1/projects", {
  params: { page: 1, per_page: 20 },
  schema: projectListResponseSchema,
});
```

Existing query strings can also be built with `URLSearchParams` and appended
to the endpoint. See `src/features/projects/api.ts` for examples.

### Response and error shape

- Resolved value is the parsed, schema-validated JSON body (or the explicit
  `Blob`, raw `Response`, or `undefined` for `"none"` modes).
- JSON rejections are `ApiError` instances with `message`, `status`, and
  `code` (a machine-readable API error code when present), plus `errors` and
  `body` when the server provides them. Validation failures add `issues` and
  use `code: "INVALID_RESPONSE"`.
- A `401` response dispatches the `auth:unauthorized` window event and rejects
  with an `ApiError` (`message: "Unauthorized"`, `status: 401`). An anonymous
  401 (no token sent) does not broadcast the event.
- A successful non-GET request triggers query invalidation and purges the
  service-worker API cache (see [Architecture overview](overview.md#data-fetching-and-caches)).

Feature-specific calls belong in `src/features/<domain>/api.ts`. For example,
`src/features/contracts/api.ts` exposes `contractsApi` methods for listing,
approving, rejecting, and canceling contracts, applying payments, and capital
repayment.

### Data fetching and query cache

Feature reads in components use `useApiQuery` from `src/shared/query`:

```ts
const { data, error, isLoading } = useApiQuery("/api/v1/projects", {
  schema: projectListResponseSchema,
  params: { page: 1 },
});
```

- `QueryProvider` is mounted in `src/App.tsx` and applies the shared SWR
  defaults. Each hook call must pass a `schema`; `enabled: false` or a null
  endpoint skips fetching.
- Keys are deterministic `GET <path>` strings with sorted, blank-free query
  parameters (`queryKeys.ts`), so equivalent reads share a cache entry.
- The cache is in memory only. There is no persistence provider, so data is
  never written to `localStorage` or `sessionStorage` by the query layer.
- Defaults: no polling, no focus refetch, reconnect revalidation, stale
  revalidation on mount, 2-second deduping, and no `keepPreviousData`.
- Retries are bounded to 3 attempts with exponential backoff (1 s base, 8 s
  cap) and only cover network failures and 5xx responses. Validation failures
  (`INVALID_RESPONSE`), 4xx responses, and aborted requests are not retried.
- Successful non-GET requests invalidate matching cached GET keys by resource
  prefix — first three path segments by default, or explicit `invalidate`
  prefixes — and revalidate mounted entries.
- `AuthContext` clears the query cache (`clearApiQueryCache`) on login,
  logout, impersonation, and return to admin, dropping data and in-flight
  responses so identities cannot read each other's cached data.
- Tests reset the SWR cache and invalidation registry before each test via
  `src/test/setup.ts`.

## Authentication

`AuthContext` (`src/contexts/AuthContext.tsx`) owns authentication state:

- Stores `token`, `refresh_token`, and `user` in `localStorage`.
- Decodes the JWT and treats tokens as expired 30 seconds before `exp`.
- Exposes `login`, `logout`, `refresh`, and `setUser`.
- Listens for the `auth:unauthorized` event and logs the user out.
- Mirrors the active token into `apiClient` via `setAuthToken`.

The context value is memoized to avoid unnecessary re-renders.

### Session storage validation

All session reads and writes go through `src/shared/auth/session.ts`:

- Tokens are accepted only as non-empty strings from the token character set,
  so markup or whitespace cannot be persisted or forwarded in an
  `Authorization` header.
- The stored `user` must be a plain object. The module drops prototype keys
  (`__proto__`, `constructor`, `prototype`), keeps nested values, caps string
  length and coerces `role` (via `normalizeRole`), `id`/`ID`, `locale` and
  `must_change_password`.
- Data read back on load is validated again. A present-but-invalid session is
  cleared and the user is signed out; a well-formed but expired token still
  goes through the normal refresh path.
- `apiClient` uses `getStoredToken()` for its pre-hydration fallback and omits
  the header when the persisted value is invalid.

Coercing `role` is not an authorization control: a syntactically valid
`role: "admin"` still passes, and the API remains the source of truth.

The impersonation stash (`sessionStorage["impersonator_session"]`) keeps its
`{ token, refresh_token, user }` shape but is validated on write and on
restore.

### Roles

`user.role` is used by the route guards and the shared helpers in
`src/shared/auth/roles.ts` (`isAdmin`, `isCollaborator`, `isAdminLike`,
`isStaff`, `canManageUsers`, `canEditTarget`, `canChangeRoles`,
`canImpersonate`):

| Role | Access |
| --- | --- |
| `admin` | Full access, including admin-only routes, role changes and impersonation |
| `collaborator` | Back office except Auditoría, Analytics, Comisiones and the seller workspace. Can manage users, approve payments/contracts, manage projects/lots, financing, settings/branding. Cannot change roles, impersonate, reset another user's password, or modify administrator/own account status. |
| `seller` | Seller workspace and authenticated owner-scoped pages |
| `user` | Authenticated routes; own profile and financing |

Unknown or missing roles normalize to `user` and never grant back-office access.

### Route guards

| Guard | Behavior |
| --- | --- |
| `AdminRoute` | Requires `token` and `user.role === "admin"`; otherwise renders the forbidden page. Used by `/audits`, `/analytics*`, `/commissions` and `/signup`. |
| `AdminOrCollaboratorRoute` | Requires `token` and `admin` or `collaborator`; otherwise renders the forbidden page. Used by `/users*`, project create/edit/payment instructions/lot create, `/financing/user/:userId` and the `/settings` organisation group. |
| `AdminOrOwnerRoute` | Allows admins, collaborators, sellers, or the user whose `id` matches the `:userId` route param; otherwise renders the forbidden page. Used by `/`, contracts, payments, projects, the guide and `/settings/user/:userId`. |
| `SellerRoute` | Allows admins and sellers only; collaborators and customers get the forbidden page. Used by `/vendedor/*`. |

Every guard redirects unauthenticated users to `/signin` and keeps the
`must_change_password` redirect to the security page. Guards render a loading
state while `AuthContext.loading` is true.

## Environment

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend API base URL |
| `VITE_APP_ENV` | Environment label |
| `VITE_ROLLBAR_ACCESS_TOKEN` | Optional Rollbar token; enables error reporting when set |
| `VITE_ROLLBAR_ENVIRONMENT` | Optional Rollbar environment label; falls back to `VITE_APP_ENV`, then the Vite mode |
| `VITE_APP_VERSION` | Optional version reported to Rollbar |

`.env` is ignored by git. Never print or commit its values.

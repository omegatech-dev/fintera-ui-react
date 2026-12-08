# API and Authentication

## API client

All HTTP calls must go through `src/lib/apiClient.js`. It wraps `fetch` with:

- Base URL from `VITE_API_URL` (`config.js`).
- `Authorization: Bearer <token>` when a token is available.
- JSON request/response handling.
- `FormData` support (the browser sets the multipart boundary; do not set
  `Content-Type` manually).

```js
import { apiClient } from "@/lib/apiClient";

const projects = await apiClient.get("/api/v1/projects");
await apiClient.post("/api/v1/projects", { project: { name: "New" } });
await apiClient.patch("/api/v1/projects/1", { project: { name: "Renamed" } });
await apiClient.delete("/api/v1/projects/1");
```

### Query parameters

The current wrapper does not serialize a `params` option. Build query strings
with `URLSearchParams` and append them to the endpoint:

```js
const params = new URLSearchParams({ page: "1", per_page: "20" });
const data = await apiClient.get(`/api/v1/projects?${params.toString()}`);
```

See `src/features/projects/pages/index.jsx` for an example.

### Response and error shape

- Resolved value is the parsed JSON body (or a `Blob` when
  `responseType: "blob"`).
- Rejected value is an object `{ message, status, errors }`.
- A `401` response dispatches the `auth:unauthorized` window event and rejects
  with `{ message: "Unauthorized", status: 401 }`.

Feature-specific calls belong in `src/features/<domain>/api.js`. For example,
`src/features/contracts/api.js` exposes `contractsApi` methods for listing,
approving, rejecting, and canceling contracts, applying payments, and capital
repayment.

## Authentication

`AuthContext` (`src/contexts/AuthContext.jsx`) owns authentication state:

- Stores `token`, `refresh_token`, and `user` in `localStorage`.
- Decodes the JWT and treats tokens as expired 30 seconds before `exp`.
- Exposes `login`, `logout`, `refresh`, and `setUser`.
- Listens for the `auth:unauthorized` event and logs the user out.
- Mirrors the active token into `apiClient` via `setAuthToken`.

The context value is memoized to avoid unnecessary re-renders.

### Roles

`user.role` is used by the route guards and the shared helpers in
`src/shared/auth/roles.js` (`isAdmin`, `isCollaborator`, `isAdminLike`,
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

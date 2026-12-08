# Design: add-collaborator-role

## Context

See `proposal.md` for motivation and the delta specs for the behavior
contract. Current state that shapes the approach:

- `user.role` is a plain string from the login payload; the route guards are
  `AdminRoute` (strict `admin`), `AdminOrOwnerRoute` (`admin`/`seller` or the
  `:userId` owner) and `SellerRoute` (`admin`/`seller`).
- `src/shared/layout/nav.js` is the single navigation source. `getNavItems`
  selects a role-specific list and then filters by `item.roles`, so a role that
  is not present in an item's `roles` sees nothing. `BottomNav` keeps its own
  admin shortcut list, and `Sidebar` keeps its own role-label map.
- The admin dashboard calls `analyticsApi.getOverview` and the
  `RecentActivity` widget calls `auditsApi.list`; both modules are excluded for
  collaborators.
- Several `normalizeRole` copies (users list, user form, user drawer, docs)
  whitelist only `admin`/`seller`/`user` and silently fall back to `user`.
- The backend contract does not exist yet: the API only knows
  `admin`/`seller`/`user`. The frontend is the first consumer.

## Goals / Non-Goals

**Goals:**

- One authoritative role/capability helper used by guards, navigation, pages
  and action-level checks, so the next role does not require another sweep of
  `role === "admin"` literals.
- A least-privilege collaborator surface: near-admin operations, no audits,
  analytics, commissions, seller workspace, role changes, impersonation or
  administrator mutations.
- The users module gains the collaborator filter, role options and read-only
  administrator targets.

**Non-Goals:**

- A backend-driven permission API. The role remains a single string; the
  backend enforces the matrix server-side.
- Changes to the customer portal or the seller workspace.
- A new state/UI library, TypeScript, or a generic policy engine.

## Decisions

### D1. Role slug and one role helper

Use `collaborator` as the role value, matching the existing English slugs. Add
`src/shared/auth/roles.js` with `ROLES`, `isAdmin`, `isCollaborator`,
`isAdminLike` (admin or collaborator), `isStaff` (admin, collaborator or
seller), and the capability helpers (`canManageUsers`, `canEditTarget`,
`canChangeRoles`, `canImpersonate`). Rationale: the role value and the matrix
appear in routes, navigation, forms, docs and tests; a single module prevents
the whitelist drift already visible in the four `normalizeRole` copies.
Alternative considered: adding `"collaborator"` to every literal in place —
rejected because the excluded-module rules would remain scattered.

### D2. Guards and route table

Add `AdminOrCollaboratorRoute` by copying the `AdminRoute` session and
`must_change_password` behavior and changing only the role admission check.
Keep `AdminRoute` strict for `/audits`, `/analytics` (and its children),
`/commissions` and `/signup`. Extend `AdminOrOwnerRoute` to treat
`collaborator` as a back-office role. Leave `SellerRoute` unchanged.

Routing map:

| Route | Guard |
| --- | --- |
| `/`, `/contracts*`, `/payments`, `/projects*`, `/docs*`, `/settings/user/:userId` | `AdminOrOwnerRoute` |
| `/users*`, `/projects/create`, `/projects/:id/edit`, payment-instructions, `/projects/:id/lots/create`, `/financing/user/:userId`, `/settings*` | `AdminOrCollaboratorRoute` |
| `/audits`, `/analytics*`, `/commissions`, `/signup` | `AdminRoute` |
| `/vendedor/*` | `SellerRoute` |

Rationale: reusing the shared guard keeps the first-login redirect and 403
behavior consistent. Alternative considered: a single capability-aware guard
for every route — more flexible, but a larger change than this feature needs.

### D3. Navigation, shortcuts and role labels

Add `"collaborator"` to the `roles` arrays of every `NAV_ITEMS` entry except
Comisiones, Analytics and Auditoría. Add the same role to the admin
`BottomNav` items and to the `n+p`/`n+u` create shortcuts. Add a collaborator
entry to `Sidebar`'s role-label map and to the header/sidebar locale keys.
Onboarding tours keep their path-driven behavior; because the collaborator
cannot open the excluded routes, the audit/analytics tours never trigger.

### D4. Login destination and dashboard scope

`resolvePostLoginDestination` admits collaborators to the back office. The
dashboard renders the admin dashboard for collaborators but must not call or
render the analytics occupancy chart and the audit-backed recent activity feed.
Gate both widgets on `isAdminLike(user.role) && !isCollaborator(user.role)` or
an explicit `showAnalytics`/`showRecentActivity` flag derived from the role.
Rationale: a 403 from the excluded modules is a valid server response, but the
dashboard must not present a broken widget or a failed request as a product
error.

### D5. Users module rules

- Centralize `normalizeRole` to return `collaborator`; add its chip tone.
- Add the `Colaboradores` filter chip and `counts.collaborator`. The count comes
  from `GET /users/stats`; the fallback fan-out also requests
  `role=collaborator`.
- Create form: a collaborator's `safeRole` resolves to `user`, `seller` or
  `collaborator` only; `admin` is never offered or submitted. Keep the existing
  seller-ownership flow; a collaborator creating a client from the all-clients
  list can choose the owning seller, like an admin.
- Edit form: a collaborator may edit profile fields of a non-administrator, but
  the role is preserved and the selector is read-only. The password section is
  hidden/disabled for a collaborator editing someone else (a password reset
  would bypass the no-impersonation rule).
- Targets: administrators are read-only (no edit/delete/deactivate/restore);
  the collaborator's own row cannot be deleted or deactivated. Direct
  `/users/:id/edit` access to an administrator is denied after the target is
  loaded.
- Impersonation stays behind the existing `canImpersonate` admin predicate.

### D6. Module action checks

Replace `role === "admin"` with `isAdminLike(role)` only where the collaborator
must inherit the admin action: payment approve/reject, contract lifecycle and
notes, project/lot/media/payment-instruction management, financing, settings
and branding, and user actions. Keep strict `isAdmin` in the excluded modules
and in the administrator/self-protection checks. The reserve wizard keeps
treating the collaborator as a back-office user (not a seller), so it uses the
manual seller selection path.

### D7. In-app documentation

`normalizeRole` returns `collaborator`. Add `"collaborator"` to the audience of
the operational articles (overview, navigation, shortcuts, projects, lots,
contracts, payments, customers/credit, users, settings/branding, profile and
security, terms). Keep `commissions-and-payouts`, `reports-and-analytics` and
`audits` administrator-only. `pickMarkdown` already falls back to the base
article body, so no new markdown variants are required; update the overview
content to describe the collaborator role.

### D8. Internationalization

Add `users.collaboratorRole`, `users.collaborator`,
`userFilter.collaborator`, `users.filterCollaborators`, the collaborator
permission rows, the role note, and the sidebar/header role label in both
`en.json` and `es.json`. Keep the existing `adminOnlyRoleNote` behavior but make
its text accurate for the collaborator case.

### D9. Backend contract (coordinated, separate repository)

The frontend assumes: role value `collaborator`; `GET /users` accepts
`role=collaborator`; `GET /users/stats` returns a `collaborator` count;
create/update accept the role subject to the rules; the API returns `403` for
the excluded modules and for forbidden user targets. Until the backend ships,
the UI is defensively coded but collaborator accounts cannot be created or
authenticated.

## Risks / Trade-offs

- [Backend not deployed yet] → ship the API first; the frontend change can land
  behind the role without breaking existing roles. Rollback order: frontend
  first, then backend.
- [Role cached in `localStorage`] → a role change by an admin only takes effect
  after a token refresh or re-login; document this for operations.
- [Security relies on the backend] → the UI hides actions but the API must
  enforce every rule; the backend change is a hard prerequisite, not optional.
- [Administrator read-only drift] → centralize `canEditTarget` and use it in the
  list, drawer, edit page and settings page, plus backend checks.
- [Password-reset loophole] → collaborators cannot reset another user's
  password; otherwise they could sign in as that user despite the
  impersonation restriction.
- [Dashboard 403s] → omit the analytics and audit widgets for collaborators
  instead of relying on `Promise.allSettled` to hide the failure.
- [Role-normalization drift] → the four local `normalizeRole` copies are
  replaced by the shared helper.
- [Stats fallback] → if the API omits the collaborator count, the chip shows a
  missing count instead of a wrong number; the fallback filtered count keeps the
  UI usable.

## Migration Plan

1. Backend: role constant, RBAC groups, user rules, stats/filter, Swagger.
2. Frontend: helpers, guards, navigation, users, module checks, docs, i18n.
3. Verify `npm run verify` on the frontend and `go build ./...` + `go test ./...`
   on the backend.
4. Rollback: revert the frontend change first; the backend role remains
   backward-compatible for the existing three roles. If the backend is reverted,
   existing collaborator accounts become unassignable and must be converted back
   to `seller`/`admin` by an administrator.

## Open Questions

- Whether an existing deployment should seed any collaborator accounts or leave
  creation to an administrator through `/users/create`. This does not change the
  implementation.

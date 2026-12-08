## Why

The back office only has two staff roles today: `admin` (full access) and
`seller` (a focused sales workspace). Operations staff who need to manage users,
approve payments and contracts, maintain projects and financing, and configure
settings must currently be given full admin access, which also exposes the
sensitive audit log, analytics, and commissions modules. A dedicated
`collaborator` role gives them the operational surface they need without those
three modules, and without the destructive or identity-related powers reserved
for administrators.

## What Changes

- Introduce the `collaborator` role (API slug `collaborator`). It is a staff
  role with near-admin operational access but a hard exclusion boundary.
- **Access granted:** dashboard, contracts (including approve/reject/cancel),
  payments (including approve/reject), projects and lots (create/edit/media/
  payment instructions), financing summary/uploads, settings and branding, the
  in-app guide, and user management.
- **Access denied:** Auditoría (`/audits`), Analytics (`/analytics*`) and
  Comisiones (`/commissions`); the seller workspace (`/vendedor/*`) is not part
  of the collaborator surface.
- **User management rules:** a collaborator can see every user (administrators
  included, read-only), create clients, sellers and other collaborators (never
  administrators), edit non-administrator users, and delete/deactivate
  non-administrator users. A collaborator cannot change any user's role, cannot
  impersonate, cannot reset another user's password, and cannot edit, delete,
  deactivate or restore an administrator or themselves.
- **Users list:** add a `Colaboradores` filter chip with its count, and render
  collaborator rows with their own role label and tone.
- **Navigation and login:** the collaborator sees the back-office navigation
  minus the three excluded modules, receives the admin-style keyboard
  shortcuts, and lands in the back office after sign-in.
- **Dashboard:** the collaborator gets the operational dashboard without the
  occupancy chart and the recent-activity feed, because both are backed by the
  excluded analytics and audit modules.
- **User form:** the role selector offers `user`, `seller` and `collaborator`
  to a collaborator (never `admin`); the role field is read-only when editing.
  The role-permission summary gains a collaborator entry that states the
  exclusions.
- **In-app documentation:** collaborator becomes a document audience; articles
  for audit, analytics and commissions stay administrator-only.
- **Backend dependency (BREAKING until deployed):** the API must accept,
  return, filter and enforce `collaborator`. The frontend is built against that
  contract; until the backend ships it, collaborator accounts cannot be created
  or signed in and the UI treats the role defensively.

## Capabilities

### New Capabilities

- `access-control`: the canonical role catalog (`admin`, `collaborator`,
  `seller`, `user`), the capability matrix, module exclusions, route-guard
  behavior, and the user-management constraints shared by navigation, pages and
  action-level UI.

### Modified Capabilities

- `authentication`: role-based route access and post-login destination include
  collaborators; strict admin-only routes remain strict.
- `users`: collaborator user management, administrator read-only rows, role
  immutability, no impersonation, the `Colaboradores` filter and counts, and
  the role-permission summary.
- `navigation-shell`: collaborator navigation items and role-aware shortcuts.
- `user-documentation`: collaborator audience and excluded articles.
- `settings`: settings access for collaborators, with read-only administrator
  profiles.
- `branding`: the settings hub is no longer admin-only; collaborators can
  manage branding.
- `payments`: collaborators are authorized approvers/rejecters.
- `contracts`: collaborators can perform the lifecycle actions.
- `projects`: collaborators can create and edit projects, lots and media.
- `financing`: collaborators can open a user's financing summary and uploads.
- `dashboard`: the collaborator landing view omits analytics- and
  audit-backed widgets.

## Impact

- **Frontend:** `src/shared/auth/` (new guard, role helpers), `src/routes.jsx`,
  `src/shared/layout/nav.js`, `src/shared/layout/BottomNav.jsx`,
  `src/shared/sidebar/Sidebar.jsx`, `src/shared/overlays/OnboardingTour.jsx`,
  `src/features/auth/postLoginDestination.js`, `src/features/dashboard/`,
  `src/features/users/`, `src/features/settings/`, `src/features/payments/`,
  `src/features/contracts/`, `src/features/projects/`,
  `src/features/financing/`, `src/features/docs/`,
  `src/locales/en.json`, `src/locales/es.json`.
- **Backend (separate repository, coordinated contract):** role constant and
  validation, RBAC middleware/group changes, user create/update/stats/filter
  rules, and server-side enforcement of the three excluded modules.
- **Tests:** guard matrix, login destination, users filters and read-only
  administrators, role selector rules, navigation/shortcuts, docs audiences,
  and 403 scenarios for the excluded modules.
- **Docs:** `documentation/architecture/api-and-auth.md` and the in-app guide
  content.

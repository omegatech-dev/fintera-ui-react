# Tasks: add-collaborator-role

## 1. Role core and route guards

- [x] 1.1 Create `src/shared/auth/roles.js` with the four role constants and helpers (`isAdmin`, `isCollaborator`, `isAdminLike`, `isStaff`, `canManageUsers`, `canEditTarget`, `canChangeRoles`, `canImpersonate`); verify with a unit test covering the role matrix.
- [x] 1.2 Add `src/shared/auth/AdminOrCollaboratorRoute.jsx` mirroring `AdminRoute` session/`must_change_password` behavior and admitting `admin` or `collaborator`; verify with guard tests for admin, collaborator, seller, customer and unauthenticated.
- [x] 1.3 Update `src/routes.jsx`: use `AdminOrCollaboratorRoute` for `/users*`, `/projects/create`, `/projects/:id/edit`, payment-instructions, `/projects/:id/lots/create`, `/financing/user/:userId` and `/settings*`; keep `AdminRoute` on `/audits`, `/analytics*`, `/commissions` and `/signup`; verify each route group in `src/shared/auth/guards.test.jsx`.
- [x] 1.4 Extend `src/shared/auth/AdminOrOwnerRoute.jsx` to admit collaborators as back-office staff; verify collaborator access to `/`, `/contracts`, `/payments`, `/projects`, `/docs` and `/settings/user/:userId`.

## 2. Navigation, login and dashboard

- [x] 2.1 Add `"collaborator"` to the allowed `NAV_ITEMS` in `src/shared/layout/nav.js` except Comisiones, Analytics and Auditoría; add `n+p`/`n+u`; verify with `nav` tests for visible items and shortcuts.
- [x] 2.2 Add `"collaborator"` to `src/shared/layout/BottomNav.jsx` admin items; verify the collaborator sees the back-office quick destinations.
- [x] 2.3 Add the collaborator role label to `src/shared/sidebar/Sidebar.jsx` (`ROLE_KEYS`) and the header/sidebar locale keys; verify the workspace chip and footer show `Colaborador` / `Collaborator`.
- [x] 2.4 Admit collaborators to the back office in `src/features/auth/postLoginDestination.js`; verify with `postLoginDestination.test.js` (collaborator internal, customer portal).
- [x] 2.5 Gate the analytics occupancy chart and the audit-backed `RecentActivity` widget out of the collaborator dashboard in `src/features/dashboard/pages/index.jsx`; verify the collaborator dashboard renders the action center without calling `analyticsApi.getOverview` or `auditsApi.list`.
- [x] 2.6 Confirm the onboarding tour mapping for collaborators (home, users, projects, financing) and that excluded tours cannot trigger; verify with the existing onboarding tests.

## 3. Users module

- [x] 3.1 Centralize role normalization and tones (users list, `UserForm`, `RightSidebar`), add the `Colaboradores` chip and the `counts.collaborator` stats/fallback; verify the filter requests `role=collaborator` and the chip count renders (`Users.perf.test.jsx`).
- [x] 3.2 Update `src/features/users/pages/create/index.jsx`: collaborator `safeRole` allows `user|seller|collaborator` (never `admin`); allow the collaborator to pick the owning seller when creating a client; verify with create-page tests.
- [x] 3.3 Update `src/features/users/pages/edit/index.jsx`: preserve the stored role for collaborators (read-only selector), deny editing administrator targets, and hide/disable the password reset for a collaborator editing someone else; verify with edit-page tests.
- [x] 3.4 Update `src/features/users/components/UserForm.jsx`: role options by viewer, collaborator permission matrix and accurate role note; verify with `UserForm` tests for admin and collaborator.
- [x] 3.5 Update `src/features/users/components/RightSidebar.jsx` and `UserDetailsHeader.jsx`: collaborator label/tone, administrator read-only actions, no impersonation for collaborators; verify with drawer tests.
- [x] 3.6 Update `src/features/users/pages/index.jsx` row actions: collaborators can delete/activate/deactivate non-administrator users (never administrators or themselves); keep impersonation and password reset admin-only; verify the action visibility matrix.
- [x] 3.7 Update `src/features/settings/pages/personal-info/index.jsx` and `SettingsSidebar.jsx`: collaborator can open settings, administrator profiles are read-only, and the organisation nav group is visible; verify with settings tests.

## 4. Operational modules

- [x] 4.1 Payments: replace the admin check that gates approve/reject with `isAdminLike` in `src/features/payments/pages/index.jsx`; verify a collaborator sees and runs the actions.
- [x] 4.2 Contracts: use `isAdminLike` for the lifecycle/notes/schedule checks in `src/features/contracts/pages/detail/index.jsx` and related components; verify collaborator actions and seller read-only behavior.
- [x] 4.3 Projects/lots: use `isAdminLike` for create/edit/media/payment-instruction checks in `src/features/projects/` and confirm the reserve wizard treats collaborators as back-office (manual seller selection); verify with project and reserve tests.
- [x] 4.4 Financing: confirm the collaborator reaches the summary/upload routes and the shared user-data API wrappers; verify the route guard test.
- [x] 4.5 Keep the excluded modules strict: `/audits`, `/analytics*` and `/commissions` remain `AdminRoute`, their nav entries stay admin-only, and page-level `isAdmin` checks stay strict; verify the collaborator 403 matrix.

## 5. Documentation, i18n and verification

- [x] 5.1 Update `src/features/docs/hooks/useDocs.js` to recognize `collaborator` and add the collaborator audience in `src/features/docs/data/manifest.js` (keep audit/analytics/commissions articles admin-only); verify with `useDocs.test.js`.
- [x] 5.2 Update the guide overview content (`src/features/docs/content/en|es/getting-started/overview-and-roles.md`, optionally a `.collaborator.md` variant) to describe the role and its exclusions; verify the article renders in both locales.
- [x] 5.3 Add the locale keys in `src/locales/en.json` and `src/locales/es.json` (`users.collaboratorRole`, `users.collaborator`, `userFilter.collaborator`, `users.filterCollaborators`, collaborator permission rows, role note, header/sidebar label); verify key parity.
- [x] 5.4 Update `documentation/architecture/api-and-auth.md` (roles and guards table) and any users feature doc; verify the documented matrix matches the implemented guards.
- [x] 5.5 Run `npm run verify` (lint + test:run + build) and fix any regression.
- [x] 5.6 Validate OpenSpec: `openspec validate add-collaborator-role --strict` and `openspec validate --specs` pass.

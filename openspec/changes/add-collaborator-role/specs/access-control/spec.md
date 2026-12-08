## Purpose

Defines the application's role catalog and the authorization matrix that maps
each role to back-office modules, routes and user-management actions.

## ADDED Requirements

### Requirement: Role catalog

The application SHALL recognize exactly four roles: `admin`, `collaborator`,
`seller` and `user`. The `collaborator` role SHALL be treated as a back-office
staff role alongside `admin` and `seller`, and SHALL never be normalized to the
customer role. Unknown or missing role values SHALL be treated as `user` and
SHALL NOT grant back-office access.

#### Scenario: Collaborator is a staff role

- **WHEN** a signed-in user has role `collaborator`
- **THEN** the app treats them as a back-office user and shows their own role
  label wherever the role is displayed

#### Scenario: Unknown role is not elevated

- **WHEN** a signed-in user has an unrecognized role value
- **THEN** the app treats them as a customer and denies back-office routes

### Requirement: Module access matrix

The application SHALL grant the `collaborator` operational access to the
dashboard, contracts, payments, projects and lots, financing, settings and
branding, the in-app guide, and user management. It SHALL deny the `collaborator`
the Auditoría, Analytics and Comisiones modules and the seller workspace.

#### Scenario: Collaborator uses an allowed module

- **WHEN** a collaborator opens the dashboard, contracts, payments, projects,
  financing, settings, the guide, or users
- **THEN** the module renders

#### Scenario: Collaborator is denied an excluded module

- **WHEN** a collaborator opens `/audits`, `/analytics`, `/analytics/sellers`,
  `/analytics/growth` or `/commissions`
- **THEN** the forbidden page is shown
- **AND** no navigation entry for that module is visible

#### Scenario: Admin keeps full access

- **WHEN** an admin opens any module, including the three excluded ones
- **THEN** the module renders

#### Scenario: Seller workspace is not part of the collaborator surface

- **WHEN** a collaborator opens a `/vendedor/*` route
- **THEN** the forbidden page is shown

### Requirement: Back-office route guards

The application SHALL use a back-office guard that admits `admin` and
`collaborator` for the shared operational routes, keep a strict admin guard for
the excluded modules and signup, and preserve the existing owner-scoped and
seller-specific guards for their current roles. Every guard SHALL preserve the
first-login password-change redirect.

#### Scenario: Shared route admits a collaborator

- **WHEN** a collaborator opens `/users`, `/projects/create`, `/settings` or
  `/financing/user/:userId`
- **THEN** the route renders

#### Scenario: Strict admin route rejects a collaborator

- **WHEN** a collaborator opens `/commissions`, `/audits` or `/analytics`
- **THEN** the strict admin guard renders the forbidden page

#### Scenario: First-login redirect still applies

- **WHEN** a collaborator with `must_change_password` opens any protected page
  other than their security page
- **THEN** the app redirects to their security settings

### Requirement: User-management authority

The application SHALL let a collaborator view every user, create clients,
sellers and collaborators (but never administrators), edit non-administrator
users, and delete or deactivate non-administrator users. A collaborator SHALL
NOT change any user's role, impersonate another user, reset another user's
password, or act on an administrator account or their own account.

#### Scenario: Collaborator creates an allowed role

- **WHEN** a collaborator creates a user choosing `user`, `seller` or
  `collaborator`
- **THEN** the account is created with that role

#### Scenario: Collaborator cannot create an administrator

- **WHEN** a collaborator attempts to create or promote an `admin`
- **THEN** the action is unavailable in the UI and the request is rejected

#### Scenario: Administrator accounts are read-only

- **WHEN** a collaborator views an administrator row, drawer or profile
- **THEN** the profile information is visible
- **AND** edit, delete, deactivate and role controls are unavailable

#### Scenario: Collaborator cannot act on themselves

- **WHEN** a collaborator views their own row
- **THEN** delete and deactivate actions are unavailable

#### Scenario: Role changes stay admin-only

- **WHEN** a collaborator edits a non-administrator user
- **THEN** the role field is read-only and the stored role is preserved

### Requirement: Forbidden feedback

An authenticated user who opens a route their role cannot access SHALL see the
forbidden page rather than a blank screen or a silent redirect to a module they
cannot use. The page SHALL offer a way back to the application.

#### Scenario: Denied route shows 403

- **WHEN** a collaborator opens an excluded module route directly by URL
- **THEN** the forbidden page is shown with a link back to the allowed home

#### Scenario: Unauthenticated visitor is redirected

- **WHEN** a visitor without a session opens a protected back-office route
- **THEN** the app redirects to sign-in instead of showing the forbidden page

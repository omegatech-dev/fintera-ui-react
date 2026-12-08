# Authentication delta spec

## MODIFIED Requirements

### Requirement: Role-based route access

The application SHALL allow strict admin-only routes only for users with role
`admin` (the Auditoría, Analytics and Comisiones modules, and signup), allow
shared back-office routes for users with role `admin` or `collaborator`, and
allow admin-or-owner routes for admins, collaborators, or the user matching
`:userId`. Seller routes SHALL keep admitting admins and sellers and reject
collaborators.

#### Scenario: Non-admin opens an admin route

- **WHEN** a seller, collaborator or customer opens `/analytics`
- **THEN** the app renders the forbidden page

#### Scenario: Collaborator opens a shared back-office route

- **WHEN** a collaborator opens `/projects/create` or `/users`
- **THEN** the route renders

#### Scenario: Owner opens their own settings

- **WHEN** a non-admin user opens `/settings/user/:userId` for their own id
- **THEN** the app renders the settings page

#### Scenario: Collaborator opens another user's settings

- **WHEN** a collaborator opens `/settings/user/:userId` for a non-administrator
- **THEN** the app renders the settings page

#### Scenario: Seller route rejects a collaborator

- **WHEN** a collaborator opens `/vendedor/cobros`
- **THEN** the app renders the forbidden page

### Requirement: Post-login destination is unchanged

The application SHALL keep the existing post-login destination logic: admins,
collaborators and sellers land in the back office, and customers land in the
customer portal.

#### Scenario: Collaborator is sent to the back office

- **WHEN** a collaborator signs in
- **THEN** they land on the back-office home, or on their security settings when
  `must_change_password` is set

#### Scenario: Customer is sent to the portal

- **WHEN** a customer signs in
- **THEN** they are sent to the customer portal, not the admin dashboard

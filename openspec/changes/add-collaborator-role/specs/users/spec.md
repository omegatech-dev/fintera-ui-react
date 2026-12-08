# Users delta spec

## MODIFIED Requirements

### Requirement: User list with search and pagination

The users page SHALL list users with search, filtering, sorting, and pagination.
It SHALL provide role filters for administrators, collaborators, sellers,
clients and historical clients, each with its own count.

#### Scenario: Search users

- **WHEN** the user enters a search term
- **THEN** the list shows matching users for the current page

#### Scenario: Filter by collaborators

- **WHEN** the user selects the Colaboradores filter
- **THEN** the request filters by `role=collaborator`
- **AND** the list shows only collaborator rows

#### Scenario: Filter counts are reported

- **WHEN** the users page loads
- **THEN** the administrators, collaborators, sellers, clients and historical
  filters show their counts
- **AND** the collaborator count comes from the role statistics or a filtered
  count fallback

### Requirement: User management

Admins and collaborators SHALL be able to create and update users, toggle
account status, and resend confirmation emails, subject to the collaborator
boundaries. Collaborators SHALL NOT create administrators, change any user's
role, or act on an administrator or on their own account.

#### Scenario: Toggle user status

- **WHEN** an admin or collaborator toggles a non-administrator user's status
- **THEN** the user's active state changes
- **AND** the list reflects the change

#### Scenario: Collaborator creates a non-administrator

- **WHEN** a collaborator creates a client, seller or collaborator
- **THEN** the account is created with the selected role

#### Scenario: Collaborator cannot create an administrator

- **WHEN** a collaborator attempts to select or submit the administrator role
- **THEN** the option is unavailable and the request is rejected

#### Scenario: Collaborator cannot toggle an administrator

- **WHEN** a collaborator attempts to deactivate or reactivate an administrator
- **THEN** the action is unavailable and the request is rejected

### Requirement: One form for create and edit

The system SHALL provide one user form in two modes: create (placeholders,
temporary password or email invitation) and edit (prefilled, security panel).
Sections: datos personales, acceso y rol, seguridad, notas internas and
notificaciones. The role selector SHALL offer all four roles to an
administrator and only `user`, `seller` and `collaborator` to a collaborator;
it SHALL be read-only when a collaborator edits an existing user.

#### Scenario: Edit is prefilled

- **WHEN** an admin edits a user
- **THEN** personal data, role and status are prefilled

#### Scenario: Create offers an invitation

- **WHEN** an admin creates a user
- **THEN** a temporary password can be generated or an email invitation sent

#### Scenario: Collaborator role options

- **WHEN** a collaborator opens the create-user form
- **THEN** the role selector offers `user`, `seller` and `collaborator`
- **AND** it does not offer `admin`

#### Scenario: Collaborator edits an existing user

- **WHEN** a collaborator opens the edit form for a non-administrator
- **THEN** the role selector is read-only and shows the stored role

### Requirement: Permissions are shown by role

The system SHALL display the role's permission summary on the user form, so the
viewer sees what the role can and cannot do. The collaborator summary SHALL list
user management, payment and contract approvals, project management, and
settings/branding as allowed, and Auditoría, Analytics, Comisiones, role
changes, impersonation and password resets as denied.

#### Scenario: Role permissions are visible

- **WHEN** an admin or collaborator selects a role
- **THEN** the form shows that role's allowed and denied actions

#### Scenario: Collaborator permissions are visible

- **WHEN** an admin or collaborator selects the collaborator role
- **THEN** the form shows the allowed and denied collaborator actions

#### Scenario: Administrator permissions are visible

- **WHEN** an admin selects the administrator role
- **THEN** the form shows the administrator actions, including the modules that
  collaborators cannot access

### Requirement: Deactivation uses a named confirmation

The system SHALL deactivate a user through a confirmation that names the user,
and restrict deletion and deactivation to admins and collaborators, excluding
administrator targets and the acting user.

#### Scenario: Deactivation names the user

- **WHEN** an admin or collaborator deactivates a non-administrator user
- **THEN** a confirmation names the user before it happens

#### Scenario: Administrator target is protected

- **WHEN** a collaborator attempts to deactivate or delete an administrator
- **THEN** the action is unavailable and the request is rejected

## ADDED Requirements

### Requirement: Administrator accounts are read-only to collaborators

A collaborator SHALL be able to see administrator rows and profiles but SHALL
NOT edit, delete, deactivate, restore, change the role of, or reset the password
of an administrator.

#### Scenario: Administrator profile is visible

- **WHEN** a collaborator opens an administrator's drawer or profile
- **THEN** the profile information is shown in read-only mode
- **AND** edit, delete, deactivate and role controls are absent

#### Scenario: Direct edit URL is blocked

- **WHEN** a collaborator opens `/users/:id/edit` for an administrator
- **THEN** the app denies access and offers a way back to the users list

### Requirement: Role changes and impersonation stay admin-only

A collaborator SHALL NOT change any user's role and SHALL NOT impersonate
another user, even when editing a non-administrator account.

#### Scenario: Role field is preserved

- **WHEN** a collaborator submits an edit for a non-administrator
- **THEN** the stored role is sent unchanged and cannot be modified from the UI

#### Scenario: No impersonation action

- **WHEN** a collaborator views a seller row, drawer or detail
- **THEN** no "Log in as" action is shown

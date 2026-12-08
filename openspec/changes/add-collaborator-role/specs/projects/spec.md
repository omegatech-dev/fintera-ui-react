# Projects and Lots delta spec

## MODIFIED Requirements

### Requirement: Admin-only project management

Creating, editing, importing and publishing projects SHALL be available to
admins and collaborators.

#### Scenario: Admin opens create project

- **WHEN** an admin navigates to `/projects/create`
- **THEN** the create-project form is shown

#### Scenario: Collaborator opens create project

- **WHEN** a collaborator navigates to `/projects/create`
- **THEN** the create-project form is shown

#### Scenario: Non-admin opens create project

- **WHEN** a seller or customer navigates to `/projects/create`
- **THEN** the app shows the forbidden page

### Requirement: Lots and reservations

Users with access SHALL be able to view a project's lots, admins and
collaborators SHALL be able to create and edit lots, and authorized users SHALL
be able to create reservations.

#### Scenario: View project lots

- **WHEN** an authenticated user opens `/projects/:id/lots`
- **THEN** the lot list for that project is shown

#### Scenario: Create a lot

- **WHEN** an admin or collaborator opens `/projects/:id/lots/create`
- **THEN** the create-lot form is shown

#### Scenario: Collaborator edits a lot

- **WHEN** a collaborator opens the lot edit page
- **THEN** the lot fields and save action are available

#### Scenario: Collaborator manages media

- **WHEN** a collaborator opens a project or lot media panel
- **THEN** the upload and delete controls are available

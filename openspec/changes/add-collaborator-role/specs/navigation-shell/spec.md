# Navigation Shell delta spec

## MODIFIED Requirements

### Requirement: Role-aware keyboard shortcuts

The shell SHALL expose chord shortcuts resolved from the current role's
navigation and actions. The `g` prefix SHALL navigate and the `n` prefix SHALL
start a create action. Sellers SHALL have `n` then `r` for a new reservation,
`n` then `c` to create a client, and `g` then `g` for the guide. Collaborators
SHALL have `n` then `p` for a new project, `n` then `u` for a new user, and the
navigation chords for their visible items. Collaborator shortcut help SHALL NOT
list Auditoría, Analytics or Comisiones.

#### Scenario: Seller uses a quick action

- **WHEN** a seller presses `n` and then `c`
- **THEN** the historical client form opens

#### Scenario: Shortcut help matches the role

- **WHEN** a seller presses `?`
- **THEN** the dialog lists the seller navigation chords and the seller create actions
- **AND** it does not list admin-only actions

#### Scenario: Collaborator uses a quick action

- **WHEN** a collaborator presses `n` and then `u`
- **THEN** the create-user form opens

#### Scenario: Collaborator shortcut help excludes forbidden modules

- **WHEN** a collaborator presses `?`
- **THEN** the dialog lists the collaborator navigation and create actions
- **AND** it does not list Auditoría, Analytics or Comisiones

## ADDED Requirements

### Requirement: Collaborator navigation

The back-office navigation SHALL show collaborators the dashboard, payments,
contracts, projects, users, the guide and settings, and SHALL NOT show
Auditoría, Analytics or Comisiones. The mobile bottom navigation SHALL show the
same back-office quick destinations it shows admins, plus the menu entry.

#### Scenario: Collaborator opens the sidebar

- **WHEN** a collaborator opens the app
- **THEN** the sidebar shows Inicio, Pagos, Contratos, Proyectos, Usuarios,
  Guía and Ajustes
- **AND** it does not show Auditoría, Analytics or Comisiones

#### Scenario: Collaborator opens the mobile menu

- **WHEN** a collaborator with a narrow viewport opens the bottom navigation
- **THEN** the back-office quick destinations and the menu entry are visible

#### Scenario: Sidebar identifies the role

- **WHEN** a collaborator opens the sidebar
- **THEN** the workspace chip and the user footer identify the role as
  Colaborador

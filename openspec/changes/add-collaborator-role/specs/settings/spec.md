# Settings delta spec

## MODIFIED Requirements

### Requirement: Personal information

The settings page SHALL show and allow updating the selected user's personal
information. Admins and collaborators SHALL be able to open any user's settings;
a collaborator SHALL see an administrator's personal information in read-only
mode.

#### Scenario: Open personal info

- **WHEN** an admin, a collaborator, or the matching user opens
  `/settings/user/:userId`
- **THEN** the personal information form is shown with current values

#### Scenario: Collaborator edits a non-administrator

- **WHEN** a collaborator opens a client's or seller's settings
- **THEN** the profile can be edited

#### Scenario: Administrator settings are read-only to collaborators

- **WHEN** a collaborator opens an administrator's settings
- **THEN** the information is visible without edit, activate or deactivate
  controls

## ADDED Requirements

### Requirement: Collaborator settings access

Collaborators SHALL be able to open the organisation settings area
(`/settings`, `/settings/general`, `/settings/finance`,
`/settings/notifications` and `/settings/branding`) and save its sections. The
settings navigation SHALL show the organisation group to collaborators.

#### Scenario: Collaborator opens organisation settings

- **WHEN** a collaborator opens `/settings` or `/settings/general`
- **THEN** the settings area renders without the forbidden page
- **AND** the organisation navigation group is visible

#### Scenario: Collaborator saves a settings section

- **WHEN** a collaborator edits and saves a valid section
- **THEN** the settings are persisted and the success feedback is shown

#### Scenario: Collaborator permissions on user profiles

- **WHEN** a collaborator views the account actions for an administrator
- **THEN** the activate and deactivate controls are not shown

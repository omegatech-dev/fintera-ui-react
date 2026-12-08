# Branding delta spec

## MODIFIED Requirements

### Requirement: Admin-only settings hub

The application SHALL provide a settings area at `/settings` that admins and
collaborators can open, and SHALL NOT show the Settings entry to sellers or
customers. The hub SHALL contain a General section (`/settings/general`) and a
Brand identity section (`/settings/branding`), and `/settings` SHALL redirect to
General.

#### Scenario: Admin opens Settings

- **WHEN** an admin opens `/settings`
- **THEN** they are redirected to `/settings/general`, and the Settings entry is
  active in both sidebar variants

#### Scenario: Admin opens brand identity

- **WHEN** an admin opens `/settings/branding`
- **THEN** the brand identity form is shown with the current logos

#### Scenario: Collaborator opens Settings

- **WHEN** a collaborator opens `/settings` or `/settings/branding`
- **THEN** the settings area and the brand identity form render
- **AND** the Settings entry is active in both sidebar variants

#### Scenario: Non-admin opens Settings

- **WHEN** a seller or regular user opens `/settings` or `/settings/branding`
- **THEN** they see the forbidden page, and no Settings entry appears in either
  sidebar variant

#### Scenario: Personal settings stay available

- **WHEN** an allowed user opens `/settings/user/:userId`
- **THEN** the per-user personal settings page is shown as before

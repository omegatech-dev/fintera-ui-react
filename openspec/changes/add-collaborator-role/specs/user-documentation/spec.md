# User Documentation delta spec

## MODIFIED Requirements

### Requirement: Staff-only guide access

The application SHALL provide a User Guide at `/docs` that only admins,
collaborators and sellers can open, and SHALL NOT show the Guide entry to
regular users. The Guide entry SHALL appear in both sidebar variants for those
three staff roles.

#### Scenario: Admin opens the guide

- **WHEN** an admin opens `/docs`
- **THEN** the guide is shown with every section and article available

#### Scenario: Seller opens the guide

- **WHEN** a seller opens `/docs`
- **THEN** the guide is shown with only articles tagged for sellers, and the
  sidebar entry is visible

#### Scenario: Collaborator opens the guide

- **WHEN** a collaborator opens `/docs`
- **THEN** the guide is shown with the articles for their operations and the
  sidebar entry is visible

#### Scenario: Regular user is denied

- **WHEN** a regular user opens `/docs`
- **THEN** the forbidden page is shown and no Guide entry appears in either
  sidebar variant

### Requirement: Role-filtered content

The guide SHALL filter articles by the current user's role. Seller-visible
articles SHALL cover viewing projects and lots, creating reservations, adding
clients, viewing contracts and payments, uploading receipts, reports, and
glossary terms. Shared articles MAY provide a seller-specific body; the overview
article SHALL use it so sellers see only their operations.
Admin-only articles SHALL cover approving/rejecting contracts and payments,
managing projects and lots, and settings/branding. The users article SHALL be
visible to admins, collaborators and sellers because all three can view and
create users, and SHALL note the actions each role cannot perform.

Collaborator-visible articles SHALL cover the overview, navigation, shortcuts,
projects, lots, contracts, payments, customers and credit, users, settings and
branding, profile and security, and terms. The Auditoría, Analytics and
Comisiones articles SHALL remain administrator-only.

#### Scenario: Seller cannot see admin-only operations

- **WHEN** a seller browses the guide
- **THEN** articles about approvals, project management, and settings are not
  listed and are not reachable from the guide navigation

#### Scenario: Seller sees a seller-only overview

- **WHEN** a seller opens `/docs/overview-and-roles`
- **THEN** the article lists only the operations available to sellers, such as
  creating reservations, adding clients, sharing the referral link, registering
  collections, and reading commissions
- **AND** it does not show the admin menu

#### Scenario: Admin sees the full guide

- **WHEN** an admin browses the guide
- **THEN** both shared and admin-only articles are listed

#### Scenario: Collaborator cannot see the excluded articles

- **WHEN** a collaborator browses the guide
- **THEN** the Auditoría, Analytics and Comisiones articles are not listed and
  are not reachable from the guide navigation

#### Scenario: Collaborator sees the operational articles

- **WHEN** a collaborator opens `/docs/overview-and-roles`
- **THEN** the article describes the collaborator role and its exclusions
- **AND** the users, projects, payments, contracts, settings and branding
  articles are reachable

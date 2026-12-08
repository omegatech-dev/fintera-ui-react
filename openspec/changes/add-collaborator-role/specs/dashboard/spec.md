# Dashboard delta spec

## MODIFIED Requirements

### Requirement: Authenticated landing view

The application SHALL render a dashboard at `/` for authenticated users.

#### Scenario: Admin lands on the app

- **WHEN** an authenticated admin opens `/`
- **THEN** an action center is shown: overdue amounts, payments to approve,
  contracts to approve, and reservations without a contract
- **AND** each item links to its filtered list

#### Scenario: Collaborator lands on the app

- **WHEN** an authenticated collaborator opens `/`
- **THEN** the operational action center is shown with overdue amounts, payments
  to approve, contracts to approve, and reservations without a contract
- **AND** each item links to its filtered list

#### Scenario: Seller lands on the app

- **WHEN** an authenticated seller opens `/`
- **THEN** the unified "Mi día" home is shown with today's collections
  (including collections awaiting approval), monthly sales, estimated
  commission, active clients, the referral link row and recent reservations

## ADDED Requirements

### Requirement: Collaborator dashboard scope

The collaborator dashboard SHALL NOT request or render the analytics occupancy
chart or the audit-backed recent activity feed, because the collaborator role
has no access to the Analytics and Auditoría modules.

#### Scenario: Excluded widgets are absent

- **WHEN** a collaborator opens `/`
- **THEN** the occupancy chart and the recent activity feed are not rendered
- **AND** the page does not call the analytics overview or the audit log

#### Scenario: Allowed widgets still load

- **WHEN** a collaborator opens `/`
- **THEN** payments, contracts and weekly payment data load normally
- **AND** a failure of an excluded widget unavailable to the role does not break
  the page

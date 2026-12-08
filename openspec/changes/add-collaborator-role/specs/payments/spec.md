# Payments delta spec

## MODIFIED Requirements

### Requirement: Payment approval and rejection

Authorized users SHALL be able to approve or reject a payment and SHALL see the
updated state after the action. The authorized approvers SHALL be administrators
and collaborators. Approval SHALL require a confirmation naming the amount and
client, and rejection SHALL require a reason and SHALL NOT be placed next to
approval.

#### Scenario: Approve a payment

- **WHEN** an authorized user approves a pending payment
- **THEN** a confirmation names the amount and the client
- **AND** after confirming, the payment is marked approved
- **AND** the payment statistics refresh

#### Scenario: Reject a payment

- **WHEN** an authorized user rejects a payment
- **THEN** a reason is required
- **AND** the payment status reflects the rejection

#### Scenario: Collaborator approves a payment

- **WHEN** a collaborator approves or rejects a pending payment
- **THEN** the action is available and the payment state updates

#### Scenario: Apply a pending payment from its review modal

- **WHEN** an admin or collaborator opens a pending or overdue payment for
  review
- **THEN** a warning tag states that applying it will mark the payment as paid
- **AND** an Apply payment action opens the amount confirmation dialog
- **WHEN** the admin or collaborator confirms the amount
- **THEN** the payment is applied and the payment list refreshes

#### Scenario: Seller cannot approve

- **WHEN** a seller views a submitted payment
- **THEN** the approve and reject actions are not available

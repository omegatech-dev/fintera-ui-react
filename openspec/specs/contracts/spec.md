# Contracts

## Purpose

Manage the contract lifecycle for a lot, including reservation, approval,
rejection, cancellation, reopening, and contract details.

## Requirements

### Requirement: Contract list and statistics

The contracts page SHALL display contracts with search, status and date
filters, pagination, and summary counts by status. Counts SHALL reconcile
(total equals the sum of status counts), and the contract number SHALL be the
primary identifier with the lot as context.

#### Scenario: Filter by status

- **WHEN** the user selects a contract status
- **THEN** the list shows only contracts with that status

#### Scenario: Counts reconcile

- **WHEN** the contracts page loads
- **THEN** the total count equals the sum of the status counts

### Requirement: Contract lifecycle actions

Authorized users SHALL be able to approve, reject, cancel, and reopen a
contract, and the interface SHALL reflect the new state after success.

Approve SHALL be a direct, visible primary action in the contract list and in
the contract detail header, not hidden behind an overflow menu that can be
clipped by table scroll containers. Reject, cancel and delete SHALL live in the
actions menu, separated from non-destructive actions.

#### Scenario: Approve a contract from the list

- **WHEN** an authorized user approves a pending contract
- **THEN** the contract status becomes approved
- **AND** the list and statistics refresh
- **AND** the success feedback names the result

#### Scenario: Approve a contract from the detail

- **WHEN** an authorized user opens a pending contract's detail
- **THEN** an Approve primary action is visible in the header
- **AND** the detail reloads the contract after success

#### Scenario: Approval fails

- **WHEN** the approval request fails
- **THEN** the user sees an error message
- **AND** the contract is reloaded so a partially successful approval is shown
  as approved instead of stale pending

#### Scenario: Reject a contract

- **WHEN** an authorized user rejects a contract with a reason
- **THEN** the contract status becomes rejected
- **AND** the reason is stored with the contract

### Requirement: Contract details

The contract details view SHALL be available at a dedicated route and SHALL
present overview, applicant, financial, lot and project, and document
information, plus payment schedule, ledger, and notes tabs.

#### Scenario: Open contract details

- **WHEN** the user opens a contract's route
- **THEN** the detail page renders with its tabs

### Requirement: Ledger separates posted and scheduled entries

The system SHALL show the running balance only for posted ledger entries.
Scheduled installments SHALL display `—` in the balance column and SHALL NOT
change the real balance.

#### Scenario: Scheduled row does not alter balance

- **WHEN** the ledger lists a future installment
- **THEN** its balance column shows `—`

### Requirement: Balance is never negative

The system SHALL show `Saldo` as a positive amount, and label an overpayment as
"Saldo a favor".

#### Scenario: Overpayment is labeled

- **WHEN** payments exceed the contract total
- **THEN** the balance is labeled "Saldo a favor" instead of a negative number

### Requirement: Status copy comes from one map

The system SHALL derive the status banner from a single status map
(approved/active, closed, cancelled), not from multiple literals.

#### Scenario: Approved shows one message

- **WHEN** a contract is approved
- **THEN** the banner says it is approved and active

### Requirement: Reservation is an advance on the down payment

The contract's `down_payment` SHALL be the total down payment, with the
reservation credited against it. Every surface SHALL derive the figures from
`price`, `prima` and `reserva` as:

```
saldo de prima      = prima − reserva
monto financiado    = precio − prima
cuota mensual       = monto financiado / plazo
```

The reservation SHALL NOT reduce the financed amount a second time, and the
payment schedule SHALL show a prima row of `prima − reserva`.

#### Scenario: Manual reservation matches the portal

- **WHEN** a seller creates a reservation with the same price, prima and
  reservation a customer would submit from the portal
- **THEN** the financed amount, the prima balance and the monthly installment in
  FinteraUI equal the figures the portal showed

#### Scenario: Reservation covers the whole prima

- **WHEN** the reservation equals the prima
- **THEN** the prima balance is zero, no prima row is presented as pending and
  the financed amount is `price − prima`

#### Scenario: Bank and cash keep their shape

- **WHEN** the financing type is bank or cash
- **THEN** the prima is not part of the plan and the balance due is shown against
  the maximum payment date as before

### Requirement: Reservation validation mirrors the configured limits

The reservation wizard SHALL validate the reservation as at least
`reservation_min_percent` of the prima and never more than the prima, and SHALL
show the server's rejection codes (`RESERVE_BELOW_MINIMUM_PERCENT`,
`RESERVE_ABOVE_DOWN_PAYMENT`, `DOWN_PAYMENT_BELOW_MINIMUM`,
`DOWN_PAYMENT_ABOVE_MAXIMUM`, `PAYMENT_TERM_OUT_OF_RANGE`) as the same
explanations the form gives before submitting.

#### Scenario: Editing a pending contract stays inside the limits

- **WHEN** an editor lowers a reservation below the configured share of the prima
- **THEN** the update is rejected and the message states the required minimum

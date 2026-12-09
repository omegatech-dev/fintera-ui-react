# Contracts

## MODIFIED Requirements

### Requirement: Contract list and statistics

The contracts page SHALL display contracts with search, status, financing-type,
bank and date filters, pagination, and summary counts by status. Counts SHALL
reconcile (total equals the sum of status counts), and the contract number
SHALL be the primary identifier with the lot as context.

The financing-type filter SHALL offer `direct`, `bank` and `cash` and SHALL be
sent to both the list and the statistics request. The bank filter SHALL only be
available when the financing type is `bank`, SHALL match the stored bank name
partially and case-insensitively, SHALL only narrow the list, and SHALL be
cleared when the financing type changes. Both filters SHALL be mirrored in the
URL like the seller filter.

#### Scenario: Filter by status

- **WHEN** the user selects a contract status
- **THEN** the list shows only contracts with that status

#### Scenario: Filter by financing type

- **WHEN** the user selects `bank` in the financing type filter
- **THEN** the list requests only bank contracts
- **AND** the status counts reflect bank contracts only

#### Scenario: Filter by bank

- **WHEN** the financing type is `bank` and the user types a bank name
- **THEN** the list requests bank contracts whose bank name contains that text
- **AND** the status counts do not change

#### Scenario: Bank filter is bank-only

- **WHEN** the financing type is not `bank`
- **THEN** the bank input is not shown
- **AND** no `bank_name` parameter is sent

#### Scenario: Restore the filters from the URL

- **WHEN** the page opens with `?financing_type=bank&bank_name=atl`
- **THEN** the financing type is `bank` and the bank input shows `atl`
- **AND** the list requests `financing_type=bank&bank_name=atl`

#### Scenario: Counts reconcile

- **WHEN** the contracts page loads
- **THEN** the total count equals the sum of the status counts

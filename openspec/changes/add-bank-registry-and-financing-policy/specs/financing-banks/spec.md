## ADDED Requirements

### Requirement: Financing bank catalog

The settings area SHALL provide a **Financing banks** section visible to
admins. It SHALL list each bank with its name, reference down-payment
percentage and active state, and SHALL allow creating, editing and
activating/deactivating a bank.

#### Scenario: Open the catalog

- **WHEN** an admin opens Settings and selects Financing banks
- **THEN** the bank list shows name, reference percentage and active state

#### Scenario: Create a bank

- **WHEN** an admin submits a unique name and a reference percentage between 0
  and 100
- **THEN** the bank is saved as active and appears in the list

#### Scenario: Invalid bank

- **WHEN** the name is empty or duplicated, or the percentage is outside 0–100
- **THEN** saving is blocked with inline feedback and nothing is stored

#### Scenario: Deactivate a bank

- **WHEN** an admin deactivates a bank
- **THEN** it remains listed with an inactive state and disappears from the
  reservation bank selectors

#### Scenario: Permissions

- **WHEN** a seller or customer opens the app
- **THEN** the Financing banks section is not available

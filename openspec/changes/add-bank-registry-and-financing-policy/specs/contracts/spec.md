## ADDED Requirements

### Requirement: Reservation target seeding

The reservation wizard SHALL initialize the reservation amount at the
configured reservation target, clamped to the wizard's valid range: at least
`reservation_min_percent` of the prima and at most the prima. When the target
falls outside that range, the nearest valid bound SHALL be used. The seller
SHALL still be able to edit the amount inside the range.

#### Scenario: Target fits the range

- **GIVEN** a target of 100,000, a prima of 150,000 and a 50% minimum
- **WHEN** the wizard opens the financing step in any modality
- **THEN** the reservation starts at 100,000

#### Scenario: Target is above the prima

- **GIVEN** a prima of 60,000 and a target of 100,000
- **WHEN** the financing step opens
- **THEN** the reservation starts at 60,000

#### Scenario: Target is below the minimum

- **GIVEN** a prima of 150,000, a 50% minimum and a target of 20,000
- **WHEN** the financing step opens
- **THEN** the reservation starts at 75,000

#### Scenario: Seller adjusts the reservation

- **WHEN** the seller types a value inside `[minimum, prima]`
- **THEN** the value is kept and validation accepts it

### Requirement: Bank selection with a fixed prima

When the seller selects bank financing, the wizard SHALL require choosing an
active bank from the financing bank catalog, SHALL initialize the prima at the
bank's reference percentage, and SHALL present the prima as read-only. Changing
the bank SHALL recompute the prima. The preview SHALL request the API with the
selected bank so the server reports the same fixed prima.

#### Scenario: Select a bank

- **GIVEN** a lot priced at 1,500,000 and a bank with a 10% reference
- **WHEN** the seller selects that bank
- **THEN** the prima shows 150,000 and cannot be edited

#### Scenario: Change the bank

- **WHEN** the seller switches to a bank with a 15% reference
- **THEN** the prima becomes 225,000 and the reservation is re-clamped

#### Scenario: No bank selected

- **WHEN** bank financing is selected without a bank
- **THEN** continuing is blocked with an inline bank-required message

#### Scenario: Inactive bank is not offered

- **WHEN** the catalog contains inactive banks
- **THEN** they do not appear in the selector

### Requirement: Direct financing price disclosure

For direct financing, the wizard SHALL show the lot's cash price and the
financed price including the project markup, and SHALL show a non-blocking
warning when both are equal (for example, a project with a 0% markup). The
summary and the rail SHALL use the financed price returned by the preview. The
prima window and the seeded reservation SHALL be computed from the financed
price, not the list price, so the global prima percentages apply to the amount
the customer actually finances.

#### Scenario: Project with a markup

- **GIVEN** a lot priced at 1,000,000 and a project markup of 10%
- **WHEN** the seller opens the direct financing step
- **THEN** the summary shows a cash price of 1,000,000 and a financed price of
  1,100,000

#### Scenario: Prima follows the financed price

- **GIVEN** a 1,000,000 lot in a 10% markup project and a 20% prima minimum
- **WHEN** the direct step opens
- **THEN** the minimum prima is 220,000 (20% of 1,100,000), not 200,000

#### Scenario: Project without a markup

- **GIVEN** a project with a 0% markup
- **WHEN** the direct financing step opens
- **THEN** a warning states that the direct price equals the cash price

### Requirement: Receipt step requires a bank

The reservation receipt upload SHALL require selecting the originating bank
from the financing bank catalog, with an **Other** option that reveals a
free-text bank name. Submitting the receipt without a bank SHALL be blocked.

#### Scenario: Registry bank

- **WHEN** the seller selects a bank from the catalog and uploads the receipt
- **THEN** the upload sends the bank id

#### Scenario: Other bank

- **WHEN** the seller selects Other and types a bank name
- **THEN** the upload sends the free-text name

#### Scenario: Missing bank

- **WHEN** the seller tries to upload the receipt without a bank
- **THEN** the wizard blocks it with an inline error

### Requirement: Contract bank display and filter

The contract list and detail SHALL show the contract's financing bank and SHALL
allow filtering the list by bank.

#### Scenario: Filter by bank

- **WHEN** the user filters by bank
- **THEN** only contracts of that bank are shown

#### Scenario: Detail shows the bank

- **WHEN** a bank contract is opened
- **THEN** the detail shows the registry bank name

### Requirement: Negotiated price warning

The approve-with-conditions and adjust-conditions dialogs SHALL show a
non-blocking warning when the entered price is at or below the lot's cash price.
The save action SHALL remain available.

#### Scenario: Price equals the cash price

- **WHEN** the admin enters a negotiated price equal to the lot price
- **THEN** a warning names both amounts and saving is still possible

#### Scenario: Price above the cash price

- **WHEN** the negotiated price is above the lot price
- **THEN** no warning is shown

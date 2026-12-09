## ADDED Requirements

### Requirement: Lot cards show the lot address

Lot cards in the project lots list and the project detail "Lots" tab SHALL show
the lot's address when the lot has one, and SHALL omit the address line when it
is empty or missing. The lot detail sheet SHALL also show the address when
present.

#### Scenario: Lot with an address

- **WHEN** a lot has an address and is shown in the lots list, the project
  detail "Lots" tab, or the lot detail sheet
- **THEN** the lot's address is visible in each place

#### Scenario: Lot without an address

- **WHEN** a lot has no address
- **THEN** the address line is not rendered and the rest of the card is
  unchanged

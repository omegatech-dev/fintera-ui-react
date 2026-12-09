## ADDED Requirements

### Requirement: Receipt uploads require the originating bank

The seller collection panel and the payment receipt upload SHALL require the
originating bank, chosen from the financing bank catalog with an **Other**
option for a free-text name. The upload SHALL send the bank id or the free-text
name with the receipt and SHALL block submission when neither is provided.

#### Scenario: Registry bank

- **WHEN** the user selects a catalog bank and confirms the collection
- **THEN** the multipart request includes the bank id with the receipt

#### Scenario: Other bank

- **WHEN** the user selects Other and types a bank name
- **THEN** the request includes the free-text bank name

#### Scenario: Missing bank

- **WHEN** the user tries to upload without a bank
- **THEN** the submit action stays disabled with an inline explanation

### Requirement: Payment shows the receipt bank

The payment detail SHALL show the receipt bank (registry name or free-text
name), and the payment list SHALL allow filtering by bank.

#### Scenario: Detail shows the bank

- **WHEN** a payment with a stored bank is opened
- **THEN** the detail shows the bank

#### Scenario: Filter by bank

- **WHEN** the user filters payments by bank
- **THEN** only payments whose receipt used that bank are listed

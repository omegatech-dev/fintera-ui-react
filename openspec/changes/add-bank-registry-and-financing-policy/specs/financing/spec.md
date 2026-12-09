## ADDED Requirements

### Requirement: Financing upload requires a bank

The financing payment upload page SHALL require the originating bank, chosen
from the financing bank catalog with an **Other** free-text option, and SHALL
send it with the receipt.

#### Scenario: Upload with a bank

- **WHEN** the user selects a bank and uploads the receipt
- **THEN** the request includes the bank reference

#### Scenario: Upload without a bank

- **WHEN** the user tries to upload without selecting a bank
- **THEN** the upload is blocked with an inline error

#### Scenario: Upload succeeds

- **WHEN** the API accepts the upload
- **THEN** the page shows the success feedback and the stored bank

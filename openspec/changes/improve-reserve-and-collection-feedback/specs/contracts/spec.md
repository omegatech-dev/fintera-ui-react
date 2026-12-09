## ADDED Requirements

### Requirement: Reservation submission shows a blocking processing overlay

When a seller submits the reservation wizard, the system SHALL show a blocking,
non-dismissible processing overlay that reflects the current phase: validating
the data, creating the reservation, and, when a receipt is being uploaded,
uploading the receipt. The overlay SHALL lock page scrolling while visible and
SHALL respect the user's reduced-motion preference.

#### Scenario: Creating the reservation

- **WHEN** the seller submits a valid reservation
- **THEN** a blocking overlay shows validation as complete and creation in
  progress
- **AND** the overlay cannot be dismissed while the request is in flight
- **AND** page scrolling is locked until the overlay closes

#### Scenario: Uploading the reservation receipt

- **WHEN** the contract is created and a reservation receipt and payment id are
  available
- **THEN** the overlay shows the receipt upload row as active
- **AND** the receipt row is not shown when no receipt is being uploaded

#### Scenario: Success opens the created contract

- **WHEN** the contract is created successfully and the response includes a
  guid
- **THEN** the overlay briefly shows the success state
- **AND** the app navigates to the created contract detail at
  `/contracts/:guid`
- **WITHOUT** a guid, the app falls back to the project's lot list

#### Scenario: Submission fails

- **WHEN** creating the contract fails
- **THEN** the processing overlay closes
- **AND** the wizard remains visible with its inline error or document-field
  errors

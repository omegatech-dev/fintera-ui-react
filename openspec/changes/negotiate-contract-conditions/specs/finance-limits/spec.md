## MODIFIED Requirements

### Requirement: Configured financing limits

The system SHALL read the financing limits from the deployment-wide settings:
`down_payment_min_percent`, `down_payment_default_percent`,
`down_payment_max_percent`, `reservation_min_percent`, `payment_term_min` and
`payment_term_max`. When the API has not answered or a value is missing, the
system SHALL use the reference defaults 10, 50, 80, 50, 3 and 24 respectively,
and SHALL stay usable. When `down_payment_default_percent` is absent from an
older payload, the system SHALL fall back to 50 and clamp it into the configured
minimum and maximum.

#### Scenario: Defaults apply before the settings arrive

- **WHEN** the reservation wizard opens while the settings request is still
  pending
- **THEN** the prima minimum, default and maximum, the reservation share and the
  term limits come from the reference defaults and the form remains usable

#### Scenario: Configured values apply everywhere

- **WHEN** an admin saves a prima minimum of 15% in the settings
- **THEN** the reservation wizard, the contract conditions adjustment, their
  validation messages and the payment schedule previews all use 15% without a
  new deployment

#### Scenario: Default must sit inside the range

- **WHEN** an admin saves a default prima percentage outside the configured
  minimum and maximum
- **THEN** saving the finance settings is blocked with an inline message

#### Scenario: Missing default falls back safely

- **WHEN** the API returns settings without a default prima percentage
- **THEN** the system uses 50% clamped into the configured range

### Requirement: Prima and term ranges come from settings

The reservation form SHALL open with the prima set to
`down_payment_default_percent` of the lot price (reference 50%, half of the lot
value) and SHALL restrict the prima to
[`down_payment_min_percent`, `down_payment_max_percent`] of the lot price. The
payment term SHALL be restricted to [`payment_term_min`, `payment_term_max`]
months. Inputs SHALL be clamped on blur and validated on submit.

#### Scenario: Wizard opens at the default prima

- **WHEN** the reservation wizard opens for a lot priced 400,000 with the
  reference defaults
- **THEN** the prima field starts at 50% (L 200,000)
- **AND** the summary recomputes from that value

#### Scenario: Prima below the floor is rejected

- **WHEN** a user negotiates a prima below `down_payment_min_percent`
- **THEN** the form and the contract conditions adjustment block the value and
  state the allowed minimum

#### Scenario: Prima outside the range is corrected

- **WHEN** a seller enters a prima above `down_payment_max_percent` of the price
- **THEN** the field clamps to the configured maximum and the summary recomputes

#### Scenario: Term outside the range is rejected

- **WHEN** the payment term is below `payment_term_min` or above
  `payment_term_max`
- **THEN** the form blocks the step and states the allowed range

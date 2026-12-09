## ADDED Requirements

### Requirement: Financing policy fields

The admin Finance settings section SHALL expose **Reservation target amount**
(default 100,000) and **Direct financing markup %** (default 10), with helper
copy explaining that the target only seeds the reservation and that the markup
is the default for new projects. It SHALL validate the target as a positive
amount and the markup inside 0–100, and SHALL save only the fields of the
section.

#### Scenario: Load defaults

- **WHEN** an admin opens Finance settings before any change
- **THEN** the target shows 100,000 and the markup shows 10

#### Scenario: Save the policy

- **WHEN** an admin saves a valid target and markup
- **THEN** the settings persist and a success message confirms the update

#### Scenario: Invalid values

- **WHEN** the target is zero or negative, or the markup is outside 0–100
- **THEN** the section blocks the save with inline feedback and the other
  sections keep their stored values

#### Scenario: Markup does not rewrite history

- **WHEN** an admin changes the markup
- **THEN** the helper states that only projects created afterwards use the new
  value, and existing projects keep their own percentage

### Requirement: Banks catalog entry point

The Finance settings section SHALL link to the Financing banks catalog so an
admin can manage accepted banks from the same place as the financing rules.

#### Scenario: Navigate to banks

- **WHEN** an admin selects the Financing banks link in Finance settings
- **THEN** the bank catalog opens in the settings shell

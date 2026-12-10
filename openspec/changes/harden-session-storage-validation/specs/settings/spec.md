# harden-session-storage-validation Delta Specs

## ADDED Requirements

### Requirement: Stored language preference is validated

The application SHALL honour a persisted locale only when it is an own key of
the supported locale set, never an inherited property such as `constructor`,
and SHALL fall back to the deployment default otherwise. Only a supported code
SHALL be written back to storage.

#### Scenario: Unsupported stored locale is ignored

- **WHEN** the persisted locale is not a supported language code
- **THEN** the app uses the default locale
- **AND** the invalid value is not written back to storage

#### Scenario: Prototype key is rejected

- **WHEN** the persisted locale is a value inherited from `Object.prototype`,
  such as `constructor` or `toString`
- **THEN** the app uses the default locale
- **AND** the value never reaches the dictionary import or `<html lang>`

#### Scenario: Supported stored locale is honoured

- **WHEN** the persisted locale is `en` or `es`
- **THEN** the app starts in that locale

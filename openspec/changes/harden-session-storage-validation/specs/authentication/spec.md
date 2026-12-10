# harden-session-storage-validation Delta Specs

## ADDED Requirements

### Requirement: Persisted session data is validated

The application SHALL validate the stored token, refresh token and user object
before writing them to browser storage and before trusting them after a reload,
rejecting structurally invalid or prototype-polluting values and coercing the
security-relevant fields (`role`, `id`, `locale`, `must_change_password`) to
their canonical types. A well-formed but expired token SHALL follow the
existing refresh path instead of forcing a sign-out.

#### Scenario: Malformed session response is not persisted

- **WHEN** login or token refresh returns a token that is not a safe string, or
  a user payload that is not a plain object
- **THEN** nothing is written to localStorage
- **AND** the user remains unauthenticated

#### Scenario: Poisoned storage is discarded on load

- **WHEN** the app starts and the stored token or user fails validation
- **THEN** the stored session is cleared
- **AND** the user returns to the sign-in flow

#### Scenario: Prototype keys never reach the session state

- **WHEN** the stored user object contains a `__proto__`, `constructor` or
  `prototype` key
- **THEN** that key is dropped while the remaining fields are kept

#### Scenario: Non-boolean password flag is coerced

- **WHEN** the stored user has `must_change_password` set to a non-boolean value
- **THEN** it is coerced to a boolean
- **AND** a truthy string does not by itself trigger the first-login redirect

#### Scenario: The API client never forwards a malformed token

- **WHEN** a request fires before the session has hydrated and the stored token
  is invalid
- **THEN** the request is sent without an `Authorization` header

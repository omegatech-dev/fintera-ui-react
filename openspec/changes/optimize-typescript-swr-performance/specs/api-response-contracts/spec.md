## Purpose

Ensures the application only consumes API data that matches the contract it was built against, while preserving HTTP, authentication, and non-JSON behavior.

## ADDED Requirements

### Requirement: Successful JSON responses match a contract
The application SHALL validate every successful JSON API response against a declared schema before returning the data to feature code. A response that is missing a relied-upon field or has an incompatible field type SHALL fail validation rather than reach the UI as valid data.

#### Scenario: Valid JSON response
- **WHEN** the API returns a successful JSON response that satisfies its declared contract
- **THEN** the parsed, validated data is returned to the caller

#### Scenario: Invalid JSON response
- **WHEN** the API returns a successful JSON response that violates its declared contract
- **THEN** the request fails with a validation error and no unvalidated data is returned

#### Scenario: Additional response fields
- **WHEN** the API adds an additional field that the application does not use
- **THEN** validation continues to succeed and the extra field does not change the declared result shape

### Requirement: Validation failures are reported as request errors
A validation failure SHALL preserve the HTTP response status and SHALL be distinguishable from network and server failures. The user SHALL see the existing localized error experience, not raw schema diagnostics.

#### Scenario: User-visible validation failure
- **WHEN** a screen receives a successful response that fails validation
- **THEN** it enters its existing error state and the request is not treated as successful

#### Scenario: Diagnostics
- **WHEN** a response fails validation
- **THEN** the failure is reported to error monitoring with endpoint and issue information, without logging response payload contents or credentials

### Requirement: HTTP and authentication errors are not masked
Non-successful HTTP responses SHALL continue to use the error response path, with their original status and error details preserved, even when the success schema would reject the error body. A 401 SHALL still produce the existing unauthorized-session signal.

#### Scenario: API error response
- **WHEN** the API returns a non-successful HTTP status
- **THEN** the caller receives the existing API error with the original status, not a success-schema validation error

#### Scenario: Unauthorized response
- **WHEN** an authenticated request receives status 401
- **THEN** the unauthorized-session signal is emitted and the request is rejected

### Requirement: Non-JSON and empty responses use explicit paths
Binary downloads, raw HTTP responses, and successful responses with no JSON body SHALL use explicit non-JSON response modes and SHALL NOT be parsed or validated as JSON success bodies.

#### Scenario: Binary download
- **WHEN** a caller requests a file or binary download
- **THEN** the response is returned through the raw or binary path without JSON schema validation

#### Scenario: No-content success
- **WHEN** an endpoint succeeds with no response body
- **THEN** the caller uses an explicit no-content contract and no JSON parsing failure is raised

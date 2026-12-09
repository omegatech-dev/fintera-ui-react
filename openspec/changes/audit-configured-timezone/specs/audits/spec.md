## ADDED Requirements

### Requirement: Audit timestamps use the configured timezone

The audit timeline SHALL render entry hours, day headers, and day grouping
using the deployment timezone configured in Regional Settings, rather than the
browser's local timezone.

#### Scenario: Hour uses the configured timezone

- **WHEN** the deployment timezone differs from the viewer's browser timezone
  and an audit entry is displayed
- **THEN** its hour is shown in the configured timezone

#### Scenario: Day grouping uses the configured timezone

- **WHEN** an audit entry's timestamp falls on different calendar days in the
  configured timezone and the browser timezone
- **THEN** it is grouped and labeled under the day in the configured timezone

#### Scenario: Invalid timezone falls back safely

- **WHEN** the configured timezone is missing or invalid
- **THEN** audit timestamps fall back to the default deployment timezone
  without breaking the timeline

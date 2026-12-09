## Why

Audit timestamps are rendered in the browser's local timezone, which can differ
from the deployment timezone configured by admins in Regional Settings. When
the two differ, audit hours are misleading and entries can even appear under
the wrong day. The configured timezone is already available to the frontend, so
audit views should honor it like the other shared date formatters do.

## What Changes

- Audit timeline hours use the deployment timezone from the general settings
  instead of the browser's local timezone.
- Audit timeline day grouping and day headers use the same configured timezone,
  so entries near midnight land under the correct day.
- Audit date formatting reads the timezone through the existing format-settings
  singleton; no new settings, API fields, or dependencies are introduced.

## Capabilities

### New Capabilities

<!-- None -->

### Modified Capabilities

- `audits`: the audit timeline must render hours and group entries by day using
  the configured deployment timezone.

## Impact

- `src/features/audits/components/auditDates.js` (and its tests).
- No API, backend, settings, or dependency changes. Other shared formatters
  already use the configured timezone.

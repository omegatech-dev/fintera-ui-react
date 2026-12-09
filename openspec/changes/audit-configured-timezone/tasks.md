## 1. Audit date formatting

- [x] 1.1 In `src/features/audits/components/auditDates.js`, read the configured timezone via `getFormatSettings()` from `@/shared/utils/formatSettings` and add `timeZone` to the `formatAuditTime` options; verify the hour matches the configured zone.
- [x] 1.2 Update `getAuditDateKey` to derive the `YYYY-MM-DD` day key with `Intl.DateTimeFormat("en-CA", { timeZone })`; verify an entry near midnight buckets under the configured-timezone day.
- [x] 1.3 Update `formatAuditDateLabel` to build weekday/day/month labels from `formatToParts` in the configured timezone while keeping the existing English/Spanish wording; verify labels remain localized.

## 2. Tests

- [x] 2.1 Add `src/features/audits/components/auditDates.test.js` covering hour, day key, and day label under `setFormatSettings({ timezone: "UTC" })` and a different configured zone; verify tests pass with `npm run test:run`.
- [x] 2.2 Reset format settings between tests so other suites are unaffected; verify the full test run passes.

## 3. Verification

- [x] 3.1 Run `npm run verify` (lint, tests, build) and confirm it succeeds.
- [x] 3.2 Run `openspec validate audit-configured-timezone --strict` and confirm the change is valid.

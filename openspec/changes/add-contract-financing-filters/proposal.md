## Why

The `/contracts` list can be searched and narrowed by status, dates and seller,
but sales teams cannot work one financing modality at a time. Bank contracts
also need a bank cut: when a bank is handling the credit, the team wants to see
only that bank's contracts. The contract already stores `financing_type` and
`bank_name`, and the API now accepts both as list filters (`financing_type`
also scopes the KPI row).

## What Changes

- Add a **financing type** selector to the contracts filter panel
  (`direct`, `bank`, `cash`) that sends `financing_type` to the list and to the
  statistics request.
- Show a **bank** text input only when the financing type is `bank`; it sends
  `bank_name` to the list as a partial, case-insensitive match and never scopes
  the statistics.
- Mirror both filters in the URL (`?financing_type=bank&bank_name=...`) like the
  existing `seller_id`, and show removable chips.
- Clearing the financing type also clears the bank, and deep links ignore a
  `bank_name` that is not paired with `financing_type=bank`.
- Add English and Spanish labels and page tests for the new filters.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contracts`: the contract list and statistics gain financing-type and
  bank-name filters.

## Impact

- `src/features/contracts/pages/index.jsx`
- `src/features/contracts/pages/index.test.jsx`
- `src/locales/en.json`, `src/locales/es.json`
- Backend counterpart in `FinteraAPI`: `GET /contracts` accepts
  `financing_type` and `bank_name`; `GET /contracts/stats` accepts
  `financing_type` (change `filter-contracts-by-financing`).

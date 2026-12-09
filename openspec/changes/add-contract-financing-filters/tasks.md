## 1. Filters

- [x] 1.1 Add `financingTypeFilter` and `bankName` state initialized from the URL.
- [x] 1.2 Add the financing type select and the bank-only text input to the advanced filter panel.
- [x] 1.3 Send `financing_type` to both the list and the statistics, and `bank_name` to the list only.
- [x] 1.4 Mirror both filters in the URL and add removable chips.
- [x] 1.5 Clear the bank when the financing type leaves `bank`, and ignore an orphan `bank_name` deep link.

## 2. Localization

- [x] 2.1 Add `contracts.filters.*` keys for the new labels in `en.json` and `es.json`.

## 3. Tests

- [x] 3.1 Deep link applies `financing_type` to the list and stats with a removable chip.
- [x] 3.2 The bank input appears only for bank financing and filters by `bank_name`.
- [x] 3.3 Clearing the filters drops them from the request.
- [x] 3.4 A bank name without bank financing is not sent.

## 4. Verification

- [x] 4.1 `npm run verify` (lint + tests + build).

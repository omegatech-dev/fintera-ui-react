## 1. Settings and project markup

- [x] 1.1 Add `reservation_target_amount` and `direct_financing_markup_percent` to `src/contexts/generalSettings.js` (defaults and `NUMBER_FIELDS`); verify `GeneralSettingsContext.test.jsx` covers normalization and fallbacks.
- [x] 1.2 Add both fields plus the banks link to `FinanceSettingsForm.jsx` with validation and partial payload; verify `FinanceSettingsForm.test.jsx` covers defaults, invalid values and the save payload.
- [x] 1.3 Add the Direct financing markup field to project create/edit with a create-time default and 0–100 validation; verify the project form tests.

## 2. Bank catalog

- [x] 2.1 Create `src/features/banks/api.js` and `useFinancingBanks` (list/public list/create/update/deactivate, cache, active-only); verify hook tests with a mocked `apiClient`.
- [x] 2.2 Build the catalog page and create/edit sheet with name, reference percentage, active toggle and inline validation; verify list, create, duplicate and deactivate tests.
- [x] 2.3 Register `/settings/finance/banks` in `src/routes.jsx` under the admin settings shell and add the navigation item; verify `Router.test.jsx` and the nav test.

## 3. Reserve wizard

- [x] 3.1 Add `seedReserveAmount` and use it in the type switch, draft restore and seeding effect; verify `reserveRules.test.js` covers target inside, above and below the range.
- [x] 3.2 Fetch active banks in the reserve page, add `bankId` to the wizard state/draft, and require a bank for bank financing; verify the wizard tests for selection, missing bank and draft restore.
- [x] 3.3 Fix the bank prima at the reference percentage and render it read-only, recomputing on bank change; verify the financing step and rail tests.
- [x] 3.4 Pass `project_id`/`bank_id` to `useFinancingPreview`, display cash versus financed price and warn when equal, mirror the markup/rounding in the local fallback, and compute the direct prima window from the financed price; verify `useFinancingPreview.test.jsx` and the wizard summary tests.
- [x] 3.5 Add the required bank to the wizard receipt step and include it in the reservation receipt request; verify the documents-step test and the upload request payload.

## 4. Receipts

- [x] 4.1 Create the shared `ReceiptBankField` (catalog + Other + validation); verify component tests.
- [x] 4.2 Use it in `RegisterCollectionPanel` and send `bank_id`/`bank_name` with the collection; verify the collection tests and the FormData payload.
- [x] 4.3 Use it in the financing upload page and block uploads without a bank; verify the upload tests.
- [x] 4.4 Audit every remaining receipt upload call site in the app (including early-payment dialogs) and require the bank there too; verify each request payload.

## 5. Contracts and payments

- [x] 5.1 Show the financing bank in the contract list and detail and add the bank filter; verify contract list/detail tests.
- [x] 5.2 Add the non-blocking negotiated-price warning to the approve-with-conditions and adjust-conditions dialogs; verify the dialog tests.
- [x] 5.3 Show the receipt bank in the payment detail and add the bank filter to the payments list; verify the payment tests.

## 6. Verification

- [x] 6.1 Add the new copy to `src/locales/es.json` and `src/locales/en.json` with identical key sets; verify the locale key test (if present) or a manual diff.
- [x] 6.2 Run `npm run verify` (lint + tests + build) and fix regressions.
- [x] 6.3 Update the finance/settings docs under `documentation/` with the new settings, bank catalog, seeding rule and receipt bank; verify links.

## 1. Prerequisites

- [x] 1.1 Sync or archive `align-reservation-and-financing-limits` so `openspec/specs/finance-limits/spec.md` exists, then run `openspec validate --specs` and confirm the new delta applies cleanly
- [x] 1.2 Open the companion FinteraAPI change (defaults migration, `PATCH /contracts/:id/conditions`, audit event) and confirm its proposal is linked; document the endpoint contract in this change
- [x] 1.3 Update the reference defaults in `src/contexts/generalSettings.js` (minimum 10, `down_payment_default_percent` 50, maximum 80) and verify `GeneralSettingsContext.test.jsx` covers the new key and fallbacks

## 2. Prima settings and reservation default

- [x] 2.1 Add the default prima field to `src/features/settings/components/FinanceSettingsForm.jsx` with validation that it sits inside the min/max range, and verify with `FinanceSettingsForm.test.jsx`
- [x] 2.2 Default the reservation wizard prima to `down_payment_default_percent` instead of the minimum (`src/features/projects/pages/reserve/reserveRules.js` and `ReserveWizard.jsx`) and verify with `reserveRules.test.js` / `ReserveWizard.test.jsx`
- [x] 2.3 Confirm the wizard and the adjustment sheet use the configured range in their inline messages by adding a test with a non-reference range

## 3. Conditions adjustment flow

- [x] 3.1 Add `updateContractConditions(guid, { lot_price, down_payment_percent })` to `src/features/contracts/api.js` and verify the request path/body with an API test
- [x] 3.2 Create `src/features/contracts/components/AdjustConditionsSheet.jsx` on the shared `Dialog`/`Field`/`Button` primitives with price, prima percentage, read-only term, and the recalculated plan panel
- [x] 3.3 Implement the plan preview helper (direct: prima, financiado, cuota without interest; bank/cash: prima and pending balance) and verify with unit tests covering rounding and both plan shapes
- [x] 3.4 Wire the entry points (Conditions card pencil and `Ajustar condiciones` menu item), admin-only and limited to approved/signed contracts, and verify hidden entries for cancelled, closed and rejected states
- [x] 3.5 Implement the save flow: validate the range, call the endpoint, show the success toast, reload the contract and schedule, keep the sheet open on error, and surface the payments-in-review rejection message; verify with component tests
- [x] 3.6 Add the ES/EN copy under `contracts.conditions` / `contracts.adjustConditions` (title, hints, plan labels, regeneration and audit warnings, buttons) and confirm no missing key renders raw in both locales

## 4. Contract detail composition

- [x] 4.1 Update the header: keep Approve for pending, remove the Download PDF and Register payment buttons, and order the available menu actions as in `02g`; verify with `src/features/contracts/pages/detail/index.test.jsx`
- [x] 4.2 Remove `registerPayment` and make the overview upcoming payments table read-only with a `Ver cronograma` link; verify no register-payment action is queryable in the detail
- [x] 4.3 Make the ledger tab read-only and keep `Aplicar pago` only on schedule rows; verify with `PaymentSchedulePanel.test.jsx` and the ledger tab tests
- [x] 4.4 Extract the Conditions card with price, financing type, conditional bank, term, reservation, prima amount and percentage, no interest rate, and the edit pencil; verify direct hides the bank and bank shows it
- [x] 4.5 Rebuild the lot card with the financing chip, location without "manzana", six facts and Ver lote / Ver plano actions; verify each action opens the lot or the plan
- [x] 4.6 Add the edit entry to the client card, move Recent history to the rail with a date per event, and remove the duplicated documents section; verify with component tests
- [x] 4.7 Refactor `CreditScoreCard` to the three FICO bands with ticks, knob, legend and unknown state, and verify 515/620/700 and missing-score scenarios

## 5. Verification and documentation

- [x] 5.1 Run `npm run verify` (lint + test:run + build) and fix any regression
- [x] 5.2 Run a manual QA pass on a direct, a bank and a cash contract: adjust conditions on an approved contract, confirm paid rows survive, the audit entry is written and the totals reconcile
- [x] 5.3 Update `documentation/design/implementation-map.md` section 03 with the new flow, the removed register-payment action and the sheet mapping
- [x] 5.4 Fix the `.pen` example: interest-free installment (L 16,666.67), bank/cash variant of `02i`, bank-shaped schedule on the Bancario example and the banner copy that claims the prima was paid

## 6. Panels, ranges and approval review

- [x] 6.1 Render the adjustment sheet and the seller reassignment dialog as right-side panels matching the lot detail panel (header + close, scrollable body, actions at the end)
- [x] 6.2 Edit the prima with a 5,000-step range plus an amount input, the reservation with a 5,000-step range (share of the prima to the prima, stored/default ~100,000) and the term with a one-month range, synced with numeric inputs
- [x] 6.3 Show the paid progress bar and `{percent}% paid · {paid} of {total}` label in the active status banner
- [x] 6.4 Open the conditions review sheet from Approve in the list and the detail, with price/prima/reservation/term, reservation lock when paid and term read-only for bank/cash, submitting the negotiated payload atomically
- [x] 6.5 Cover the panels, ranges, defaults, reservation lock, approval payload and progress bar with tests; run `npm run verify`

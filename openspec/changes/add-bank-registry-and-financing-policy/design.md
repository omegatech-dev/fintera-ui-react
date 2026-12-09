## Context

See `proposal.md` for motivation. Relevant current code:

- Settings defaults and number normalization live in `src/contexts/generalSettings.js`; the admin form is `src/features/settings/components/FinanceSettingsForm.jsx` and its route is a child of the admin settings shell in `src/routes.jsx`.
- The reserve wizard is `src/features/projects/pages/reserve/ReserveWizard.jsx`, with `reserveRules.js` for validation and `useFinancingPreview.js` calling `GET /api/v1/public/financing/preview`.
- Receipt uploads happen in `RegisterCollectionPanel.jsx`, `src/features/financing/pages/upload/index.jsx` and the wizard's `ReserveStepDocuments.jsx`; all use `paymentsApi.uploadReceipt` or the public receipt endpoint with `FormData`.
- The contract condition dialogs live under `src/features/contracts/pages|components`.
- FinteraWeb already has the same wizard seeded from `limits`, so the seeding helper should have the same semantics in both repositories.

## Goals / Non-Goals

**Goals:**

- One shared bank selector/behavior across the wizard, collection panel, upload page and payment filters.
- Keep working when the API has not shipped yet: the new settings fall back to defaults and the bank selector hides itself when the registry is empty.
- Keep the API preview as the pricing authority while the local fallback mirrors the markup and rounding.

**Non-Goals:**

- Changing the project payment accounts ("cuentas bancarias del proyecto"); the new catalog is only for financing banks.
- Editing a contract's bank from the contract detail (only the creation and update flows already exposed).
- Recomputing existing contracts when the markup changes.

## Decisions

### Settings

- Add `reservation_target_amount` (100000) and `direct_financing_markup_percent` (10) to `DEFAULT_GENERAL_SETTINGS` and `NUMBER_FIELDS`; `FinanceSettingsForm` adds two fields with the section's validation and partial payload.
- The markup field is labeled as the default for new projects; the target field is labeled as the reservation seed.

### Bank catalog

- New `src/features/banks/` with `api.js` (`list`, `create`, `update`, `deactivate`, `listPublic`), `pages/FinancingBanks.jsx`, `components/BankSheet.jsx`, and a `useFinancingBanks` hook with a small cache and an `activeOnly` mode.
- Route `/settings/finance/banks` under the `AdminSettings` shell and a nav item under Organization; the Finance page links to it.
- Reuse the existing sheet/table/form primitives from `src/shared/ui`; no new UI library.

### Reserve wizard

- Add a `seedReserveAmount(prima, minPercent, target)` helper in `reserveRules.js` returning the clamped target, and use it wherever the wizard currently seeds the minimum (type switch, draft restore, initial effect).
- Fetch active banks once in the reserve page and pass them down; add `bankId` to the wizard state and draft. For bank financing: require a selection, set `downPayment = price * bank.reference_percent / 100` and render the prima field read-only; recompute on bank change.
- Pass `projectId` and `bankId` to `useFinancingPreview`. The preview now accepts the list price; show `summary.list_price` and `summary.price`, and warn when equal. The local fallback applies the project markup (passed as a prop) and the same 1,000/100 rounding.
- Receipt step: add the bank selector (active banks + Other) and include `bank_id` or `bank_name` in the multipart request; block submit without a bank.

### Receipts and contracts

- A shared `ReceiptBankField` component (selector + Other text input + validation) used by `RegisterCollectionPanel`, the financing upload page and the wizard, so the rule and copy are identical.
- `RegisterCollectionPanel` and the financing upload page send the selected bank with `paymentsApi.uploadReceipt`; the API rejects a missing bank, but the UI also blocks before submitting.
- Contract list/detail read `bank_id`/`bank_name` from the response; the filter sends the new bank filter. The condition dialogs compare the entered price with the lot's list price and show a non-blocking warning.
- Payments list/detail show the bank and add the filter parameter.

### i18n and failure modes

- All new copy goes to `src/locales/es.json` and `en.json`; the bank name is user data and is not translated.
- If the banks request fails, the wizard shows a retry in the bank section and blocks bank financing (a bank is required); other modalities keep working.
- If the deployment has no active banks, direct and cash remain available and bank financing explains that no banks are configured.

## Risks / Trade-offs

- **Bank selector unavailable while the API is older** → the fetch error is contained to the bank section; direct/cash flows still work.
- **Double rounding between preview and local fallback** → both use the documented rule; tests pin the 73,300/73,700 example.
- **Draft compatibility** → the draft gains `bankId`; old drafts restore with no bank and the bank section asks for one instead of submitting.
- **Admin edits a project markup while a reservation is in progress** → the wizard keeps the markup it loaded when the page opened; only the server creation amount is authoritative.

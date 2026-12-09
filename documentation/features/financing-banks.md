# Financing banks, reservation target and direct markup

The deployment owns a small financing policy that the reservation wizard and
every receipt upload apply consistently.

## Settings

`/settings/finance` exposes two policy fields in addition to the existing
ranges:

| Setting | Default | Behavior |
| --- | --- | --- |
| `reservation_target_amount` | 100000 | Seeds the reservation input; sellers can still move inside the allowed range. It is not a validation rule. |
| `direct_financing_markup_percent` | 10 | Default snapshotted by new projects and applied to direct contracts. Existing projects keep their own value (0 for projects created before the change). |

`GET /api/v1/settings` returns both keys. `GeneralSettingsProvider` normalizes
them with the rest of the settings and falls back to the defaults when an older
API omits them.

## Financing bank catalog

`/settings/finance/banks` is an admin-only catalog under the settings shell,
linked from Finance settings and the Settings navigation. It lists every bank
with its name, reference down-payment percentage and active state, and supports
creating, editing and activating/deactivating a bank.

- The API endpoints are `GET/POST /api/v1/banks` and `PATCH/DELETE
  /api/v1/banks/:id`; the public active-only listing is `GET
  /api/v1/public/banks`.
- Deactivating keeps the bank stored and listed with `active: false`, but hides
  it from the reservation and receipt selectors.
- Names are unique (case-insensitive) and the reference percentage must be
  between 0 and 100.
- `src/features/banks/api.js` owns the requests and short-lived cache;
  `useFinancingBanks({ activeOnly })` is the shared hook.
- If the request fails, the catalog shows a retry. Direct and cash reservations
  keep working.

## Reservation wizard

- **Seeding** — `seedReserveAmount(prima, minPercent, target)` clamps the
  configured target to `[reservation_min_percent of the prima, prima]` and
  falls back to the minimum when the target is unusable. The type switch, the
  draft restore and the initial effect use it.
- **Direct price** — `applyDirectMarkup(listPrice, markup)` adds the project
  markup and rounds to the nearest 1,000. The direct prima window and the
  seeded reservation are computed from this financed price, not from the list
  price. Example: a 1,000,000 lot with a 10% markup and a 20% minimum starts
  the prima at 220,000.
- **Installments** — direct installments are rounded to the nearest 100 and the
  last installment absorbs the remainder. The local fallback mirrors the API
  preview so the wizard never shows a different plan while the request is
  pending.
- **Cash versus financed price** — direct financing shows both prices and a
  non-blocking warning when they are equal (for example, a 0% project markup).
- **Bank financing** — the seller must choose an active catalog bank. The prima
  is fixed at `price × reference_down_payment_percent / 100`, rendered
  read-only and recomputed when the bank changes. The reservation is
  re-clamped. The preview receives `project_id` and `bank_id`, and the contract
  creation sends `contract[bank_id]`. If no active banks exist, bank financing
  explains the problem and stays blocked while direct and cash remain
  available.
- **Draft** — the wizard draft stores `bankId`, `receiptBankId` and
  `receiptBankName`. An old draft restores without a bank and asks for one
  before submitting.

## Receipt bank

Every receipt upload requires the originating bank, either a catalog
`bank_id` or a free-text `bank_name` for **Other**. A registry bank and a
free-text name are mutually exclusive because the API rejects both.

The shared `src/shared/forms/ReceiptBankField.jsx` implements the selector and
`src/shared/forms/receiptBank.js` owns the resolution/validation helpers. It is
used by:

- the reservation wizard documents step (required when a reservation receipt is
  attached);
- the seller collection panel (`RegisterCollectionPanel`, used by the seller
  workspace and home dashboard);
- the financing receipt upload page;
- the customer payment timeline upload dialog;
- the admin payment approval modal when a new receipt is attached.

Uploads without a bank are blocked in the UI and would be rejected by the API
with `RECEIPT_BANK_REQUIRED`.

## Contracts and payments

- Contract list and detail show `bank_name`; the list filters by `bank_name`
  (partial, case-insensitive) through the existing financing filters endpoint.
- Payment detail shows the receipt `bank_name`; the payment list filters by
  `bank_id`.

## Tests

- `src/features/banks/` — API, hook, page and sheet.
- `src/shared/forms/ReceiptBankField.test.jsx`.
- `src/features/projects/pages/reserve/reserveRules.test.js`,
  `reserveMath.test.js`, `ReserveWizard.test.jsx`, `index.test.jsx`.
- `src/features/seller/pages/index.test.jsx`,
  `src/features/dashboard/pages/SellerDashboard.test.jsx`.
- `src/features/financing/pages/upload/index.test.jsx`,
  `src/features/financing/components/TimelinePaymentCard.test.jsx`.
- `src/features/payments/components/PaymentItem.test.jsx`,
  `src/features/payments/pages/index.test.jsx`.
- `src/features/contracts/pages/index.test.jsx`,
  `src/features/contracts/pages/detail/index.test.jsx`.

Run `npm run verify` after changes.

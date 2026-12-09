## Why

The reservation wizard currently submits silently: the seller sees only the
button spinner while the contract is created and the optional receipt is
uploaded, and success always returns to the lot list instead of the contract
that was just created. In the seller collections queue, the "En revisión"
indicator depends on an in-memory set of uploaded payment ids. When the list
reloads, the API advances `next_payment` to the following installment, so the
row loses the indicator and the receipt appears not to have been registered.

## What Changes

- Show a blocking, phase-based processing overlay while a reservation is
  submitted: validating, creating the contract, and optionally uploading the
  reservation receipt. The overlay cannot be dismissed, locks page scroll, and
  respects reduced-motion preferences.
- On success, briefly show a success state and navigate to the created
  contract detail (`/contracts/:guid`), falling back to the lot list when the
  API does not return a guid.
- On failure, close the overlay and keep the wizard with its existing inline
  errors and document-field errors.
- Consume `payments_in_review` from the contract list as the durable source of
  the seller "En revisión" chip, so it survives reloads and the advancement of
  `next_payment`.
- Keep the next installment collectible after an upload; only show "Comprobante
  enviado" when the next payment itself already has a receipt or is submitted.
- Update the reservation and collections documentation and translations.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contracts`: reservation submission shows a blocking phase-based processing
  overlay, success opens the created contract detail, and errors close the
  overlay while keeping the wizard.
- `collections`: the contract list exposes `payments_in_review`, and the seller
  workspace shows a durable "En revisión" indicator after `next_payment`
  advances.

## Impact

- `src/features/projects/pages/reserve/index.jsx`,
  `ReserveProcessingOverlay.jsx`, and their tests
- `src/index.css` (processing animations)
- `src/features/seller/pages/index.jsx` and its tests
- `src/locales/en.json` and `src/locales/es.json`
- `documentation/features/seller-collections.md`
- User docs under `src/features/docs/content/{en,es}` for reservations,
  collections, and receipts
- Depends on the parallel FinteraAPI change that exposes `payments_in_review`
  on each contract from `GET /api/v1/contracts`; no other API change is needed.

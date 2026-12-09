## Why

Admins need one place to manage the accepted financing banks and the pricing rules, and sellers must apply those rules consistently: seed the reservation near a target amount, force the selected bank's prima, show the direct-financing markup, and require the originating bank on every receipt. Today the wizard uses a global prima window, has no bank catalog, and receipts record no bank.

## What Changes

- Finance settings gain **Reservation target amount** (default 100,000) and **Direct financing markup %** (default 10, deployment-level default for new projects).
- New **Financing banks** admin catalog under Settings with create/edit/deactivate, name and reference down-payment percentage. Only active banks appear in reservation flows.
- Project create/edit gains a **Direct financing markup %** field snapshotted from the deployment setting on creation; existing projects keep 0.
- Reservation wizard:
  - Seeds the reservation with the target amount clamped to `[minimum reserve, prima]`.
  - Bank financing requires selecting an active registry bank; the prima becomes fixed at the bank's percentage and read-only, and the preview reports the fixed prima.
  - Direct financing shows cash versus financed price and warns when they are equal.
  - The receipt step requires the originating bank from the registry or a free-text "Other".
- Seller collection panel and financing upload page require the originating bank on receipt uploads.
- Contracts show and filter the financing bank; negotiating a price at or below the lot's cash price shows a non-blocking warning.
- Payments show the receipt bank and support filtering by it.

## Capabilities

### New Capabilities
- `financing-banks`: admin catalog of accepted financing banks with reference down-payment percentages and activation.

### Modified Capabilities
- `settings`: finance settings for the reservation target and direct markup, plus the banks catalog entry point.
- `projects`: project create/edit direct-financing markup.
- `contracts`: reservation seeding, bank selection with fixed prima, direct price disclosure and warnings, receipt bank, contract bank display/filter.
- `payments`: receipt bank requirement and visibility.
- `financing`: financing upload requires the receipt bank.

## Impact

- `src/contexts/generalSettings.js` and `src/features/settings/components/FinanceSettingsForm.jsx`.
- New `src/features/banks/` (or settings sub-feature) with api, pages, components; routes in `src/Router.jsx`; navigation entry in the settings shell.
- `src/features/projects/pages/reserve/*` (wizard, financing step, documents step, math/rules), `src/features/projects/pages/create|edit`.
- `src/features/seller/components/RegisterCollectionPanel.jsx`, `src/features/financing/pages/upload/index.jsx`.
- `src/features/contracts/pages/*` (list/detail, condition dialogs), `src/features/payments/pages/*`.
- `src/locales/en.json` and `src/locales/es.json`.
- Depends on the FinteraAPI change of the same name for settings, `/api/v1/banks`, `/api/v1/public/banks`, `bank_id` and the pricing engine.

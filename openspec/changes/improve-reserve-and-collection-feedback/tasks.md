## 1. Reservation processing overlay

- [x] 1.1 Add `src/features/projects/pages/reserve/ReserveProcessingOverlay.jsx` with portal rendering, `role="dialog"`, `aria-modal`, scroll lock, phase checklist, progress bar, success check, and a conditional receipt row
- [x] 1.2 Add the `lot-scan`, `progress-sweep`, `ring-spin-slow`, `halo-ring`, and `check-draw` keyframes and utilities to `src/index.css`, and extend the reduced-motion rule
- [x] 1.3 Wire `submitPhase` (`creating`, `receipt`, `done`), the `SUCCESS_FLASH_MS` timer, `/contracts/:guid` navigation with lot-list fallback, and overlay close on error in `src/features/projects/pages/reserve/index.jsx`
- [x] 1.4 Add the `reservations.sellerWizard.processing` keys to `src/locales/en.json` and `src/locales/es.json`
- [x] 1.5 Add `ReserveProcessingOverlay.test.jsx` and extend `src/features/projects/pages/reserve/index.test.jsx` for pending phases, success navigation, fallback, and error close

## 2. Durable in-review indicator

- [x] 2.1 Use `row.payments_in_review > 0` for the "En revisión" chip in `src/features/seller/pages/index.jsx`, rendering the contract status chip plus the secondary chip on desktop and mobile
- [x] 2.2 Keep `Cobrar` available for the next installment and restrict "Comprobante enviado" to a next payment with `has_receipt` or `submitted` status, keeping the optimistic Set only as a fallback
- [x] 2.3 Update `src/features/seller/pages/index.test.jsx` to simulate `next_payment` advancing with `payments_in_review = 1`, assert the chip and collect action survive, and cover the chip clearing on a later refresh

## 3. Documentation

- [x] 3.1 Update `documentation/features/seller-collections.md` with the `payments_in_review` data source and durable indicator behavior
- [x] 3.2 Update `src/features/docs/content/{en,es}/seller-workspace/seller-collections.md` and `src/features/docs/content/{en,es}/payments/receipts.md`
- [x] 3.3 Update `src/features/docs/content/{en,es}/contracts/reservations-and-holds.md` for the processing popup and contract-detail destination

## 4. Verification

- [x] 4.1 Run `npm run lint` and fix reported issues
- [x] 4.2 Run `npm run test:run` and fix failing tests
- [x] 4.3 Run `npm run build` and confirm the production bundle builds
- [x] 4.4 Run `openspec validate improve-reserve-and-collection-feedback --strict`

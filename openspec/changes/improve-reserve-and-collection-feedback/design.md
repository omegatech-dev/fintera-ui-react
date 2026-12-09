## Context

The reservation page (`src/features/projects/pages/reserve/index.jsx`) builds a
multipart contract request, saves the draft cleanly, and optionally uploads the
reservation receipt through `paymentsApi.uploadReceipt`. Today the only feedback
is `formSubmitting` on the wizard and the navigation always goes to
`/projects/:id/lots`.

The seller collections page (`src/features/seller/pages/index.jsx`) reads
`next_payment` from `GET /api/v1/contracts`. The API excludes payments that
already have a receipt from `next_payment`, so after an upload and a reload the
queue advances. The in-memory `submitted` Set keyed by payment id cannot match
the new payment, which made the "En revisión" chip disappear.

## Goals / Non-Goals

**Goals:**

- Give the seller a clear, non-dismissible progress view for reservation
  submission, including the receipt upload when it happens.
- Land on the created contract detail after success.
- Make the in-review indicator durable and independent of which installment is
  currently shown as `next_payment`.
- Keep the next installment collectible while a previous receipt is in review.

**Non-Goals:**

- Changing the reservation API or its contract/receipt payload shape.
- Changing how admins approve or reject payments.
- Adding polling or real-time updates to the collections queue.
- Redesigning the reservation wizard steps or the collections table.

## Decisions

### Portal overlay with explicit phases

Add `ReserveProcessingOverlay` under the reserve page. It renders through
`createPortal` on `document.body`, declares `role="dialog"` and
`aria-modal="true"`, and accepts `phase: null | "creating" | "receipt" | "done"`
plus `hasReceiptStep`. The page owns the phase so the overlay only reflects real
request boundaries:

- `creating` before `projectsApi.createContract`.
- `receipt` before `paymentsApi.uploadReceipt`, only when a receipt and a
  `reservation_payment.id` exist.
- `done` after the contract (and optional receipt attempt) finishes.

The receipt checklist row is rendered only when `hasReceiptStep` is true, which
keeps the copy honest when the seller did not attach a receipt or the API did
not expose a payment id.

Alternative: derive the phase entirely inside the overlay from a `submitting`
boolean. Rejected because the overlay could not distinguish "creating" from
"uploading the receipt" or hide the receipt row accurately.

### Success flash then navigate

After success, set `done`, keep it visible for `SUCCESS_FLASH_MS` (600 ms), then
navigate to `/contracts/${created.guid}`. When no guid is present, fall back to
`/projects/${id}/lots`. The timer is stored in a ref and cleared on unmount so a
late navigation cannot fire after the page is gone.

On any thrown error, set the phase to `null` immediately and return to the
existing error handling, preserving the inline banner and
`documentErrors` field mapping.

### Durable in-review indicator

Use `row.payments_in_review > 0` for the secondary "En revisión" chip in both
the desktop table and the mobile card. Keep the `submitted` Set only as an
optimistic fallback between a successful upload and the silent reload finishing.

The action column checks the next payment itself: `has_receipt`, a `submitted`
status, or the optimistic Set. If none apply, "Cobrar" stays available for the
new `next_payment`.

### Animations in the existing motion layer

Add `lot-scan`, `progress-sweep`, `ring-spin-slow`, `halo-ring`, and
`check-draw` keyframes to `src/index.css` with the matching utilities. The
existing global `prefers-reduced-motion` rule is extended to disable these
animations and keep the success check visible.

## Risks / Trade-offs

- [The backend field is not deployed yet] → `payments_in_review` defaults to 0,
  so the chip is absent until the API change ships; the optimistic Set still
  covers the immediate upload.
- [Success timing hides the confirmation too quickly] → 600 ms matches the
  existing perception of a flash; the navigation target is the primary feedback.
- [Overlay animation cost on low-end phones] → Animations are transform/opacity
  only and are disabled by the global reduced-motion rule.
- [Double submission while the success flash is visible] → The overlay is modal
  and blocks pointer input until navigation.

## Migration Plan

- Deploy the FinteraAPI change that adds `payments_in_review` with the UI change.
  The UI treats a missing field as zero, so the order is not blocking.
- No stored data or routing contract changes other than the success destination.
  Rollback is a revert of this change.

## Open Questions

None.

## Why

Lot cards in the project lots list and the project detail "Lots" tab never show
the lot's address, even though the lot create/edit forms capture `address` and
the authenticated lot endpoints already return it (`LotResponse.address`). The
lot detail sheet also omits it. Users therefore cannot tell lots apart by
location when names, dimensions, and prices look similar.

## What Changes

- The lot card in the project lots list shows the lot address when present; the
  line is hidden when the lot has no address.
- The inline lot cards on the project detail "Lots" tab show the address with
  the same rule.
- The lot detail sheet shows the address when present.
- No API change: `GET /api/v1/projects/:project_id/lots` already returns
  `address`.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `projects`: lot cards and the lot detail sheet now surface the lot address.

## Impact

- `src/features/projects/components/lots/LotCard.jsx`
- `src/features/projects/components/lots/LotDetailsModal.jsx`
- `src/features/projects/pages/detail/index.jsx`
- Tests: `LotCard.test.jsx`, `LotDetailsModal.test.jsx`

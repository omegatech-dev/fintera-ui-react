## Context

`GET /api/v1/projects/:project_id/lots` returns `address` in every lot row
(`LotResponse.address`), and the lot create/edit forms persist it. The address
was simply never rendered by `LotCard` or `LotDetailsModal`, so the data was
present in the client state but invisible.

## Goals / Non-Goals

**Goals:**

- Show the lot address on the lots list card, the project detail "Lots" tab
  cards, and the lot detail sheet.
- Hide the address line entirely when the lot has no address, keeping existing
  card layouts compact.

**Non-Goals:**

- No backend change (the authenticated payload already includes `address`).
- No project-level address changes.

## Decisions

- Render the address as a single truncated line next to the existing metadata,
  so long addresses do not break the card grid.
- Derive `address = lot.address?.trim()` and render conditionally; no "No
  address" placeholder is shown.
- Keep the same rule in all three surfaces for consistency.

## Risks / Trade-offs

- [Empty address lines could take vertical space] → avoided by hiding the line
  when the trimmed value is empty.

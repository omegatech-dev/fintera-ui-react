## Context

See `proposal.md` — Why. Audit dates are formatted in
`src/features/audits/components/auditDates.js`, which parses API timestamps
(adding a `Z` when they carry no offset) and then:

- buckets entries per calendar day for the timeline,
- renders day headers, and
- renders the hour of each entry.

All three currently rely on `date-fns` `format()` or
`Date#toLocaleTimeString()` without a `timeZone`, so they use the browser's
local timezone. The deployment timezone from Regional Settings is already
exposed reactively through the module-level singleton in
`src/shared/utils/formatSettings.js` (`getFormatSettings().timezone`), which
`src/shared/utils/formatters.js` already uses for `formatDate` /
`formatDateTime`.

## Goals / Non-Goals

**Goals:**

- Render hours, day headers, and day grouping in the configured timezone.
- Reuse the existing format-settings singleton; no new settings plumbing.
- Keep English/Spanish labels and the current `a.m.`/`p.m.` normalization.

**Non-Goals:**

- Changing settings storage, the API, or other formatters.
- Introducing `date-fns-tz` or any new dependency.
- Changing how audit timestamps are parsed or ordered.

## Decisions

### Use `Intl.DateTimeFormat` with `timeZone` instead of `date-fns-tz`

`Intl.DateTimeFormat` supports an IANA `timeZone` natively and works in jsdom
via Node's ICU. Using it avoids a new dependency for three small formatters.
Alternative considered: add `date-fns-tz` — rejected because the existing
shared formatters already use `Intl` and the repo has no `date-fns-tz`.

### Day key via `en-CA` formatting

Calendar day keys are derived with `Intl.DateTimeFormat("en-CA", { timeZone,
year, month, day })`, which yields `YYYY-MM-DD` and is stable and sortable.
Alternative: build the key manually from `formatToParts` — not needed, because
`en-CA` already produces ISO-like dates.

### Day labels from `formatToParts`, then `date-fns` for wording

For headers, extract weekday/day/month parts in the configured timezone, then
build a `Date` from those civil components and run the existing `date-fns`
pattern/locale (`EEEE, d 'de' MMMM` / `EEEE, MMMM d`). This preserves the
current wording while honoring the timezone. The synthesized date is only used
as a carrier for calendar labels, so its local timezone does not matter.

### Read timezone on each call

`getFormatSettings()` is called inside each formatter rather than cached at
module load, so changes to Regional Settings are reflected without a reload.

## Risks / Trade-offs

- **Localized day labels depend on `Date` construction with civil components**
  → Build the carrier with `new Date(year, month - 1, day)` and only read
  weekday/month names for that same civil date; document the intent.
- **jsdom/ICU support for arbitrary IANA zones in tests** → Test with `UTC` and
  a zone offset such as `America/Tegucigalpa` (same as production default),
  which Node's full-ICU build supports.
- **Invalid timezone in stored settings** → Already normalized by
  `setFormatSettings` (`safeTimezone`), so formatters receive a valid zone; the
  fallback scenario is covered by that normalization plus defensive defaults
  for absent settings.

## Context

The contracts list already deep links a seller filter through the URL
(`?seller_id=`), with a chip to clear it. The financing type and bank filters
reuse that pattern so links are shareable and the client portfolio can deep
link into a modality.

## Decisions

- **Financing type is a select, not chips.** Status already owns the chip row;
  adding a second chip group would crowd it. The selector lives in the advanced
  filter panel next to the seller and dates.
- **Bank is a free-text input.** Contracts store `bank_name` as free text (no
  bank catalog), so the filter sends a partial name and the API matches it with
  `ILIKE`.
- **Bank only for `bank` financing.** The input is hidden for other types and
  the value is cleared when the type changes, because a bank name is meaningless
  for direct or cash contracts. A `bank_name` in a deep link without
  `financing_type=bank` is ignored.
- **Statistics follow the financing type, not the bank.** The KPI row reflects
  `financing_type`; `bank_name` only narrows the table, per product decision.

## Risks

- The bank text input is debounced like the search box, so the request fires
  shortly after the last keystroke.
- If the backend is older than the filters change it ignores the parameters; the
  UI degrades to unfiltered results rather than failing.

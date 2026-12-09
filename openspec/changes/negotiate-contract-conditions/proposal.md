## Why

Direct financing requires a down payment ("prima") of half the lot price, but real
negotiations move that number: the admin agrees to a different price or a
different prima with the client. Today the prima is only a deployment-wide
percentage range applied when the reservation is created, so an approved
reservation can no longer be corrected without cancelling and recreating the
contract, and the contract detail still offers a contract-wide "Registrar pago"
that bypasses the per-installment schedule.

The redesign adds a negotiated-conditions flow (`02i - Ajustar condiciones del
contrato`) reachable from the contract detail (`02b - Contrato detalle`), which
recalculates the plan against the agreed price and prima and rewrites only the
unpaid installments, leaving paid rows untouched and the change audited.

## What Changes

- **Negotiable conditions (02i)**: admins can adjust a contract's lot price and
  prima percentage after approval. The sheet previews the recalculated plan and
  warns that pending installments are regenerated from the first unpaid due
  date; paid rows (reservation and paid installments) never change, and the
  adjustment is written to the audit trail.
- **Prima policy**: direct financing defaults to **50%** of the lot price and is
  negotiable per contract down to a configurable **10%** floor (maximum stays
  80%). The reservation wizard opens at the default percentage instead of the
  minimum. New settings key `down_payment_default_percent` (50). **BREAKING** for
  the reference defaults of `align-reservation-and-financing-limits` (20/80).
- **Payment application lives in the schedule**: the contract-wide "Registrar
  pago" action is removed. Payments are applied per scheduled installment from
  the Cronograma tab; Próximos pagos and Libro mayor become read-only.
- **Contract actions**: the header keeps **Aprobar** as a visible primary action
  for pending contracts and stops showing loose Descargar PDF/Registrar pago
  buttons; the overflow menu owns Ajustar condiciones, Descargar PDF, reminder,
  reopen and cancel (with consequence copy).
- **Overview composition**: Condiciones shows the lot price and prima with an
  edit pencil, hides the bank when financing is direct, and drops the interest
  rate. The lot card gains a Financiado chip, a location without "manzana", six
  facts and Ver lote / Ver plano. The client card gains an edit pencil. The
  credit score becomes a three-band FICO range bar (≤579 red, 580–669 amber,
  670+ green) with ticks, knob and Malo/Regular/Bueno legend. Recent history
  moves to the rail with a date per event, and the duplicated documents section
  is removed.
- **Consistent example**: contract totals, prima, reservation and installments
  follow the canonical interest-free rule (`cuota = (precio − prima) / plazo`).

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `finance-limits`: prima defaults change to 50% with a 10% floor and an 80%
  ceiling; the wizard default uses the new default percentage; the negotiated
  contract prima is validated against the same range.
- `contracts`: new negotiated-conditions flow (adjust price and prima, preview,
  regenerate unpaid installments, audit); header/menu actions and removal of the
  contract-wide register payment; read-only upcoming payments and ledger;
  overview composition and credit-score band display.

## Impact

- `src/features/contracts/pages/detail/index.jsx`,
  `src/features/contracts/components/AdjustConditionsSheet.jsx` (new),
  `src/features/contracts/components/CreditScoreCard.jsx`,
  `src/features/contracts/components/AssignmentCard.jsx`,
  `src/features/contracts/components/PaymentSchedulePanel.jsx`,
  `src/features/contracts/api.js`,
  `src/contexts/generalSettings.js`,
  `src/features/settings/components/FinanceSettingsForm.jsx`,
  `src/features/projects/pages/reserve/*`,
  `src/locales/es.json` and `src/locales/en.json`, tests.
- **FinteraAPI** (companion change
  `FinteraAPI/openspec/changes/negotiate-contract-conditions`): settings
  default/floor migration and an endpoint to update a contract's price and prima,
  regenerate unpaid schedule rows and emit the audit entry.
  `align-reservation-and-financing-limits` must be synced/archived first so
  `finance-limits` exists in main specs.
- Design follow-ups in `documentation/design/fintera-redesign.pen`: correct the
  example installment to `L 16,666.67` (interest-free), add a bank/cash variant
  of `02i` and a bank-shaped schedule for the Bancario example, and fix the
  banner copy that claims the prima was paid when only the reservation was
  received. Update `documentation/design/implementation-map.md` section 03.

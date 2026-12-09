## MODIFIED Requirements

### Requirement: Contract lifecycle actions

Authorized users SHALL be able to approve, reject, cancel, and reopen a
contract, and the interface SHALL reflect the new state after success.

Approve SHALL be a visible primary action in the contract list and in the
contract detail header while the contract can be approved, not hidden behind an
overflow menu that can be clipped by table scroll containers. Selecting Approve
SHALL open the conditions review sheet with the negotiated values instead of
approving immediately; confirming inside the sheet approves the contract. The
contract detail header SHALL offer only the Approve action (when pending) and the
overflow menu; it SHALL NOT show standalone Download PDF or Register payment
buttons.
Reject, cancel and delete SHALL live in the actions menu, separated from
non-destructive actions. The menu SHALL also own Adjust conditions, Download
PDF, reminder, reject and cancel, with consequence copy on destructive items.

#### Scenario: Approve a contract from the list

- **WHEN** an authorized user selects Approve on a pending contract
- **THEN** the conditions review sheet opens with the contract's current values
- **WHEN** the user confirms with valid values
- **THEN** the contract status becomes approved
- **AND** the list and statistics refresh
- **AND** the success feedback names the result

#### Scenario: Approve a contract from the detail

- **WHEN** an authorized user opens a pending contract's detail
- **THEN** an Approve primary action is visible in the header
- **WHEN** the user selects it
- **THEN** the same conditions review sheet opens
- **AND** the detail reloads the contract after a successful approval

#### Scenario: Approval fails

- **WHEN** the approval request fails
- **THEN** the user sees an error message
- **AND** the contract is reloaded so a partially successful approval is shown
  as approved instead of stale pending

#### Scenario: Reject a contract

- **WHEN** an authorized user rejects a contract with a reason
- **THEN** the contract status becomes rejected
- **AND** the reason is stored with the contract

#### Scenario: Header keeps only the menu on an approved contract

- **WHEN** an authorized user opens an approved contract's detail
- **THEN** the header shows no standalone Download PDF or Register payment button
- **AND** the overflow menu offers Adjust conditions, Download PDF, reminder and
  cancel

#### Scenario: No contract-wide payment action

- **WHEN** an authorized user opens a contract that is not cancelled or closed
- **THEN** the contract detail offers no action that registers a payment for the
  whole contract

## ADDED Requirements

### Requirement: Negotiable contract conditions

Admins SHALL be able to adjust a contract's lot price and prima percentage after
approval, from the edit pencil on the Conditions card and from the actions menu.
The adjustment sheet SHALL apply to approved and signed (active) contracts and
SHALL be unavailable for cancelled, closed, and rejected contracts. Pending
reservations keep using the existing contract edit flow.

The sheet SHALL edit the lot price (positive amount), the prima by amount: a
range control that moves in steps of 5,000 in the deployment currency plus a
numeric amount input, with the percentage derived from the amount, the
reservation with a 5,000-step range and numeric input, and the payment term with
a one-month range and numeric input. The prima SHALL stay within the configured
prima range (`down_payment_min_percent` to `down_payment_max_percent`, reference
10–80), the reservation between `reservation_min_percent` of the prima and the
prima, and the term inside `payment_term_min`/`payment_term_max`. The term SHALL
be read-only for bank and cash financing. The reservation SHALL be read-only when
its payment is paid or awaiting review, and its range SHALL default to the
stored value or, when missing or out of range, to approximately 100,000 in the
deployment currency. The sheet SHALL preview the recalculated
plan before saving, using the financing type:

- Direct financing: prima amount, amount to finance (`precio − prima`) and the
  monthly installment `(precio − prima) / plazo`, with no interest.
- Bank or cash financing: prima amount and the pending balance payment.

The sheet SHALL warn that saving regenerates the pending installments from the
first unpaid due date, that paid rows (reservation and paid installments) do not
change, and that the adjustment is recorded in the audit trail.

Saving SHALL validate the inputs, update the contract price, prima, reservation
and term, regenerate the unpaid schedule rows with the new plan, preserve every
paid row, recompute the balance, write one audit entry with the actor and the
previous and new values (price, prima, reservation and term), reload the
contract and confirm the result. The regenerated installments SHALL amortize the
remaining financed amount (`financed − paid installments`) over the remaining
term (`term − paid installments`), and an unpaid reservation row SHALL follow the
new amount. A save with no changed values SHALL not write an audit entry. A failed
save SHALL show an error, leave the sheet open and apply no partial change.
Cancelling SHALL discard the edit.

#### Scenario: Open the adjustment sheet from the Conditions card

- **WHEN** an admin selects the edit pencil on the Conditions card of an
  approved contract
- **THEN** the adjustment sheet opens with the current lot price and prima
  percentage
- **AND** a warning states that approved reservations can be adjusted and the
  payment plan is regenerated

#### Scenario: Open the adjustment sheet from the actions menu

- **WHEN** an admin chooses Adjust conditions in the contract actions menu
- **THEN** the same adjustment sheet opens

#### Scenario: Preview the recalculated plan

- **WHEN** the admin changes the lot price or the prima percentage
- **THEN** the sheet recomputes the prima amount, the amount to finance and the
  monthly installment without saving

#### Scenario: Save regenerates only unpaid installments

- **WHEN** the admin saves a valid adjustment
- **THEN** the unpaid installments are regenerated from the first unpaid due date
- **AND** they amortize the remaining financed amount over the remaining term
- **AND** the paid reservation and paid installments keep their amounts
- **AND** the balance reflects the new plan

#### Scenario: Term and reservation ranges

- **WHEN** the admin edits the term or the reservation
- **THEN** the term moves in one-month steps inside the configured range
- **AND** the reservation moves in 5,000 steps between its share of the prima and
  the prima
- **AND** the reservation starts at the stored value, or near 100,000 when it is
  missing or outside the current range

#### Scenario: Reservation already paid cannot change

- **WHEN** the reservation payment is paid or awaiting review
- **THEN** the reservation range and input are read-only
- **AND** saving keeps the stored reservation

#### Scenario: No changes means no audit

- **WHEN** the admin saves without changing any value
- **THEN** no schedule regeneration and no audit entry are produced

#### Scenario: Adjustment is audited

- **WHEN** an adjustment is saved
- **THEN** one audit entry records the actor, the contract, and the previous and
  new price and prima
- **AND** the success feedback states that the plan was recalculated

#### Scenario: Prima outside the configured range is rejected

- **WHEN** the admin enters a prima percentage below the configured minimum or
  above the configured maximum
- **THEN** saving is blocked with an inline message naming the allowed range

#### Scenario: Adjustment fails

- **WHEN** the API rejects the adjustment
- **THEN** the sheet stays open with an error message
- **AND** the contract keeps its previous price, prima and schedule

#### Scenario: Adjustment is unavailable when it cannot apply

- **WHEN** the contract is cancelled or closed
- **THEN** the Conditions edit pencil and the Adjust conditions menu item are not
  offered

#### Scenario: Bank contract previews its own plan shape

- **WHEN** the admin adjusts a bank-financed contract
- **THEN** the preview shows the prima amount and the pending balance payment
- **AND** it does not show a monthly installment series

### Requirement: Read-only contract payment surfaces

The contract detail SHALL present upcoming payments and the ledger as read-only
surfaces. Payments SHALL be applied per scheduled installment from the
Cronograma tab; the schedule row action SHALL be the only place in the contract
detail that registers a payment.

#### Scenario: Upcoming payments have no actions

- **WHEN** the user views the Upcoming payments table in the overview
- **THEN** no row offers an action to register or apply a payment
- **AND** the table links to the full schedule

#### Scenario: Ledger has no actions

- **WHEN** the user views the ledger tab
- **THEN** posted and scheduled rows are read-only
- **AND** no action changes the balance from that tab

#### Scenario: Payment is applied from the schedule

- **WHEN** an admin applies a payment for a scheduled installment
- **THEN** the action is available on that installment row in the Cronograma tab

### Requirement: Contract overview composition

The contract detail overview SHALL be composed of:

- A Conditions card showing the lot price and the prima amount with its
  percentage, with an edit entry for admins, and financing type, bank, term and
  reservation. The bank SHALL be shown only when financing is not direct. The
  interest rate SHALL NOT be shown.
- A lot card with a financing status chip, the lot and project, the location
  without a "manzana", six facts (area, dimensions, lot price, price per square
  meter, holder, contract) and Ver lote / Ver plano actions.
- A client card with an edit entry that opens the client's edit surface.
- A credit score card as described by the credit score requirement.
- Recent history in the side rail, with the date on every event.
- No duplicated documents section; documents live only in their tab.

#### Scenario: Bank row is conditional

- **WHEN** a contract uses direct financing
- **THEN** the Conditions card does not show a bank row
- **WHEN** the contract uses bank financing
- **THEN** the Conditions card shows the bank name

#### Scenario: Interest rate is not shown

- **WHEN** the user views the contract detail and the adjustment sheet
- **THEN** no interest rate is displayed

#### Scenario: Lot card actions

- **WHEN** the user selects Ver lote or Ver plano on the lot card
- **THEN** the lot details or the plan open from the card

#### Scenario: Client card edits the client

- **WHEN** an admin selects the edit pencil on the client card
- **THEN** the client's edit surface opens

#### Scenario: History shows event dates

- **WHEN** the user reads Recent history in the rail
- **THEN** every event shows its date

#### Scenario: Documents are not duplicated

- **WHEN** the user views the overview
- **THEN** documents are not listed there
- **AND** they remain available in the Documents tab

### Requirement: Credit score range display

The credit score card SHALL show the FICO 300–850 range as a bar split into
three bands: red at or below 579, amber from 580 to 669, and green at 670 and
above, with ticks at 300, 580, 670 and 850, a knob at the score position, and the
legend Malo / Regular / Bueno. The score and its descriptor SHALL use the tone of
its band; a score below 580 SHALL read "Necesita mejorar". Scores SHALL be
clamped to the 300–850 range, and a contract without a score SHALL show an
unknown state instead of a score.

#### Scenario: Low score renders in red

- **WHEN** the contract's score is 515
- **THEN** the card shows 515 with "Necesita mejorar" in red
- **AND** the knob sits at the 515 position of the bar

#### Scenario: Mid score renders in amber

- **WHEN** the contract's score is 620
- **THEN** the card shows the score and "Regular" in amber

#### Scenario: High score renders in green

- **WHEN** the contract's score is 700
- **THEN** the card shows the score and "Bueno" in green

#### Scenario: Missing score shows unknown

- **WHEN** the contract has no credit score
- **THEN** the card states that the score is unknown
- **AND** it does not render a score or a knob

### Requirement: Approval review with negotiable conditions

Selecting Approve on a contract that can be approved SHALL open a right-side
review sheet before the approval is committed. The sheet SHALL allow editing the
lot price, the prima (range in 5,000 steps plus a numeric amount), the reservation
and, for direct financing, the payment term, and SHALL preview the plan that will
be generated. The reservation SHALL be read-only when its payment is already paid
or awaiting review. The term SHALL be read-only for bank and cash financing.

Confirming SHALL apply the values and approve the contract in one operation, so
the generated schedule uses the reviewed conditions. Errors SHALL keep the sheet
open with an inline message and SHALL NOT approve the contract.

#### Scenario: Opening the review from the list

- **WHEN** an admin selects Approve on a pending contract in the list
- **THEN** the review sheet opens with the current price, prima, reservation and
  term
- **AND** the contract is not approved until the sheet is confirmed

#### Scenario: Opening the review from the detail

- **WHEN** an admin selects Approve in the contract detail header
- **THEN** the same review sheet opens
- **AND** it edits the same fields

#### Scenario: Approving with negotiated values

- **WHEN** the admin changes the price, prima, reservation or term and confirms
- **THEN** the contract is approved with those values
- **AND** the generated schedule reflects them
- **AND** the list or detail refreshes with the approved contract
- **AND** the approval audit entry names the negotiated price, prima, reservation
  and term

#### Scenario: Reservation already paid

- **WHEN** the reservation payment is paid or awaiting review
- **THEN** the reservation field is read-only and states why
- **AND** confirmation does not change the reservation

#### Scenario: Invalid negotiated values

- **WHEN** the prima is outside the configured window, the reservation is outside
  its share of the prima, or the term is outside its range
- **THEN** confirmation is blocked with an inline message
- **AND** the contract stays pending

#### Scenario: Bank or cash financing

- **WHEN** the contract is bank or cash financed
- **THEN** the term is read-only
- **AND** the plan preview shows the prima and balance payment shape

### Requirement: Contract detail side panels

The adjustment sheet and the seller reassignment dialog SHALL open as right-side
panels matching the lot detail panel: full height, a header with the title and a
close control, a scrollable body and the actions at the end of the content.

#### Scenario: Adjustment opens on the right

- **WHEN** an admin opens Adjust conditions
- **THEN** the sheet slides in from the right with a close control and the actions
  at the bottom of its content

#### Scenario: Reassignment opens on the right

- **WHEN** an admin opens Reassign seller
- **THEN** the dialog renders as a right-side panel with the same header pattern

### Requirement: Paid progress in the active banner

For approved and signed contracts the overview status banner SHALL show a
progress bar with the paid share of the contract total and the label
`{percent}% paid · {paid} of {total}`. Other statuses SHALL not show the bar.

#### Scenario: Active contract shows progress

- **WHEN** the contract is approved or signed
- **THEN** the banner shows a bar filled to the paid percentage
- **AND** the label states the percentage and the paid and total amounts

#### Scenario: Inactive contract hides progress

- **WHEN** the contract is pending, rejected, cancelled or closed
- **THEN** the banner does not render the paid progress bar

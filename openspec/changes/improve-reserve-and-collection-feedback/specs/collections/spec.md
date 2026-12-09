## ADDED Requirements

### Requirement: Durable in-review receipt indicator

The contract list payload SHALL expose `payments_in_review`, the number of
payments with status `submitted` and a receipt awaiting admin approval. The
seller workspace SHALL show a secondary "En revisión" chip on a contract while
`payments_in_review > 0`, in both the desktop table and the mobile card.

#### Scenario: Queue advances after an upload

- **WHEN** a seller uploads a receipt and the list reloads with
  `payments_in_review = 1` while `next_payment` advances to the next installment
- **THEN** the contract still shows the "En revisión" chip
- **AND** the next installment remains collectible

#### Scenario: Indicator survives reloads

- **WHEN** the seller reopens or refreshes the collections queue while a receipt
  is still pending approval
- **THEN** the "En revisión" chip remains on the contract

#### Scenario: Pending receipt is resolved

- **WHEN** a later refresh returns `payments_in_review = 0`
- **THEN** the "En revisión" chip is no longer shown for that contract

#### Scenario: Next payment already has a receipt

- **WHEN** the next payment itself has a receipt or is submitted
- **THEN** the row shows "Comprobante enviado" instead of the collect action

interface FinancingContract {
  currency?: string | null;
  lot?: {
    name?: string | null;
    project?: { name?: string | null } | null;
  } | null;
}

export interface FinancingPayment {
  id: string | number;
  amount?: string | number | null;
  interest_amount?: string | number | null;
  paid_amount?: string | number | null;
  due_date: string;
  status?: string | null;
  description?: string | null;
  project_name?: string | null;
  lot_name?: string | null;
  is_overpayment?: boolean | null;
  contract?: FinancingContract | null;
  rejection_reason?: string | null;
  rejection_reason_notes?: string | null;
  rejection_note?: string | null;
  reason?: string | null;
}

export interface FinancingSummary {
  balance?: string | number | null;
  currency?: string | null;
}

export interface PaymentsPayload {
  payments?: FinancingPayment[];
}

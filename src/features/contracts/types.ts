/**
 * Domain shapes for contract API payloads. The backend returns loose JSON, so
 * every field is optional/nullable where callers must guard, and record-shaped
 * bags allow the extra keys the pages pass through to child components.
 */

import type { TranslationParams } from "@/contexts/LocaleContext";

/** Numeric-ish value accepted by the money/number helpers. */
export type NumericInput = string | number | null | undefined;

export interface PaymentScheduleRow {
  id?: number | string;
  payment_id?: number | string;
  number?: number;
  installment_number?: number;
  step?: number;
  index?: number;
  type?: string;
  payment_type?: string;
  description?: string | null;
  concept?: string | null;
  due_date?: string | null;
  payment_date?: string | null;
  paid_at?: string | null;
  approved_at?: string | null;
  value?: number | string | null;
  payment_amount?: number | string | null;
  amount?: number | string | null;
  total_amount?: number | string | null;
  principal_amount?: number | string | null;
  interest_amount?: number | string | null;
  moratory_interest?: number | string | null;
  late_fee?: number | string | null;
  paid_amount?: number | string | null;
  balance?: number | string | null;
  remaining_amount?: number | string | null;
  status?: string | null;
  has_receipt?: boolean;
  receipt_url?: string | null;
  is_pdf?: boolean;
  authorization_number?: string | null;
  payer_account_name?: string | null;
  applied_at?: string | null;
  days_late?: number;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface LedgerEntry {
  id?: number | string;
  entry_type?: string;
  entry_date?: string | null;
  date?: string | null;
  amount?: number | string | null;
  description?: string | null;
  reference?: string | null;
  running_balance?: number;
  created_at?: string | null;
  [key: string]: unknown;
}

interface ContractDocument {
  id?: number | string;
  name?: string;
  title?: string;
  document_name?: string;
  document_type?: string;
  file_name?: string;
  url?: string | null;
  download_url?: string | null;
  preview_url?: string | null;
  content_url?: string | null;
  mime_type?: string | null;
  size?: number | null;
  uploaded_at?: string | null;
  created_at?: string | null;
  read_only?: boolean;
  kind?: string;
  status?: string;
  [key: string]: unknown;
}

export interface IdentityFile {
  id?: number | string;
  original_filename?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  preview_url?: string | null;
  download_url?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export type IdentityDocumentKind = "dni" | "rtn";

interface IdentitySlot {
  kind?: IdentityDocumentKind | string | null;
  source?: string | null;
  read_only?: boolean;
  document?: IdentityFile | null;
  [key: string]: unknown;
}

interface IdentityLegacyEntry {
  kind?: string | null;
  source?: string | null;
  read_only?: boolean;
  document?: IdentityFile | null;
  [key: string]: unknown;
}

export interface IdentityDocumentsListing {
  user_id?: number | string;
  slots?: IdentitySlot[];
  legacy?: IdentityLegacyEntry[];
  [key: string]: unknown;
}

export interface ContractAssignment {
  id?: number | string;
  user_id?: number | string;
  name?: string | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  seller_name?: string | null;
  assigned_at?: string | null;
  created_at?: string | null;
  active?: boolean;
  [key: string]: unknown;
}

interface ContractClient {
  id?: number | string;
  user_id?: number | string;
  name?: string | null;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  dni?: string | null;
  rtn?: string | null;
  identification?: string | null;
  [key: string]: unknown;
}

interface ContractLot {
  id?: number | string;
  lot_id?: number | string;
  code?: string | number | null;
  name?: string | null;
  status?: string | null;
  price?: number | string | null;
  area?: number | string | null;
  block?: string | null;
  project_id?: number | string;
  [key: string]: unknown;
}

export interface Contract {
  id?: number | string;
  guid?: string | null;
  project_id?: number | string;
  lot_id?: number | string;
  user_id?: number | string;
  client_user_id?: number | string;
  applicant_user_id?: number | string;
  status?: string | null;
  state?: string | null;
  financing_type?: string | null;
  bank_id?: number | string | null;
  bank_name?: string | null;
  bank?: string | { id?: number | string; name?: string | null; [key: string]: unknown } | null;
  amount?: number | string | null;
  total_amount?: number | string | null;
  lot_price?: number | string | null;
  negotiated_price?: number | string | null;
  price?: number | string | null;
  reserve_amount?: number | string | null;
  down_payment?: number | string | null;
  prima_percentage?: number | string | null;
  payment_term?: number | string | null;
  term?: number | string | null;
  interest_rate?: number | string | null;
  balance?: number | string | null;
  total_paid?: number | string | null;
  note?: string | null;
  notes?: string | null;
  rejection_reason?: string | null;
  special_conditions?: string | null;
  max_payment_date?: string | null;
  applicant_name?: string | null;
  applicant_identity?: string | null;
  applicant_phone?: string | null;
  applicant_email?: string | null;
  applicant_credit_score?: number | string | null;
  lot_name?: string | null;
  lot_status?: string | null;
  lot_area?: number | string | null;
  lot_width?: number | string | null;
  lot_length?: number | string | null;
  lot_measurement_unit?: string | null;
  lot_address?: string | null;
  project_name?: string | null;
  seller_name?: string | null;
  assignments?: ContractAssignment[] | null;
  next_payment?: PaymentScheduleRow | null;
  next_payment_amount?: number | string | null;
  next_payment_date?: string | null;
  next_due_date?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  approved_at?: string | null;
  client?: ContractClient | null;
  customer?: ContractClient | null;
  applicant?: ContractClient | null;
  lot?: ContractLot | null;
  project?: { id?: number | string; name?: string | null; code?: string | null; [key: string]: unknown } | null;
  seller?: ContractAssignment | string | null;
  payment_schedule?: PaymentScheduleRow[] | null;
  ledger_entries?: LedgerEntry[] | null;
  documents?: ContractDocument[] | null;
  identity_documents?: IdentitySlot[] | null;
  credit_score?: number | string | null;
  risk_level?: string | null;
  [key: string]: unknown;
}

/** Rejection payload surfaced by `apiClient` (`ApiError`) and fetch failures. */
export interface ApiFailure {
  message?: string;
  status?: number;
  code?: string | number | null;
  errors?: unknown;
  body?: unknown;
}

export type LocalizedText = (key: string, params?: TranslationParams) => string;

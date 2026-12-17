import type { CommissionsReportResponse } from "@/features/commissions/types";
import type { ReactNode } from "react";
import type { AuthUser } from "@/shared/auth/session";
import type { Contract, PaymentScheduleRow } from "@/features/contracts/types";
import { TABS } from "../config";

export type SellerTab = (typeof TABS)[number]["value"];

/** Report payload returned by `commissionsApi.list` (re-exported alias). */
export type CommissionsReportData = CommissionsReportResponse;

/** Table row shape accepted by the shared Table; every domain row extends it. */
interface WorkspaceRow {
  [key: string]: unknown;
}

/** Row of `GET /api/v1/contracts`, also accepted for KPI score sources. */
export type ScoreSource = SellerContractRow | CommissionEntryRow | AuthUser;

/** Row of `GET /api/v1/contracts` as consumed by the seller workspace. */
export interface SellerContractRow extends WorkspaceRow {
  id?: string | number;
  guid?: string;
  status?: string | null;
  amount?: number | string | null;
  balance?: number | string | null;
  created_at?: string | null;
  applicant_user_id?: string | number | null;
  applicant_name?: string | null;
  applicant_phone?: string | null;
  applicant_identity?: string | null;
  project_name?: string | null;
  lot_name?: string | null;
  payments_in_review?: number | string | null;
  next_payment?: PaymentScheduleRow | null;
  next_payment_id?: string | number | null;
  next_payment_amount?: number | string | null;
  next_payment_date?: string | null;
  next_payment_type?: string | null;
  next_payment_label?: string | null;
}

/** Normalized client row built in the clients tab (`clients` memo). */
export interface ClientAggRow extends WorkspaceRow {
  key: string;
  name: string;
  phone: string;
  identity: string;
  contracts: number;
  active: number;
  pending: boolean;
  amount: number;
  last: string | null;
  nextPayment: string | null;
  hasHistorical: boolean;
  isHistorical?: boolean;
  historicalSaleId?: string | number | null;
  validationStatus?: string;
  saleYear?: number | null;
  project?: string | null;
  lot?: string | null;
}

/** Row of `GET /api/v1/historical_sales`. */
export interface HistoricalSaleRow extends WorkspaceRow {
  id?: string | number;
  guid?: string | number;
  full_name?: string | null;
  client_name?: string | null;
  client_user_id?: string | number | null;
  phone?: string | null;
  identity?: string | null;
  sale_price?: number | string | null;
  sale_date?: string | null;
  created_at?: string | null;
  project_name?: string | null;
  lot_label?: string | null;
  validation_status?: string | null;
}

/** Row of the commissions report after the local remapping in this page. */
export interface CommissionEntryRow extends WorkspaceRow {
  id?: string | number;
  amount?: number | string | null;
  applied_amount?: number | string | null;
  remaining_amount?: number | string | null;
  source?: string | null;
  applications_total?: number;
  applications?: unknown[] | null;
  seller?: string | null;
  contract_id?: string | number | null;
  contract_guid?: string | null;
  status?: string | null;
  created_at?: string | null;
  settled_at?: string | null;
  commission?: number | string | null;
  paid?: number | string | null;
  pending?: number | string | null;
  date?: string | null;
  origin?: string | null;
  commission_paid_at?: string | null;
  client_name?: string | null;
  project?: string | null;
  lot?: string | null;
  is_historical?: boolean;
  historical_sale_id?: string | number | null;
}

/** Totals block returned by the commissions report endpoint. */
export interface CommissionTotals {
  commission?: number | string;
  amount?: number | string;
  paid?: number | string;
  pending?: number | string;
  paid_count?: number | string;
  average_rate?: number | string;
  net_pending?: number | string;
}

/** Pagination block returned by the commissions report endpoint. */
export interface CommissionPagination {
  page?: number;
  per_page?: number;
  total?: number;
  total_pages?: number;
  period_total?: number;
}

/** Payload of a raw commission entry before normalization. */
export interface RawCommission {
  id?: string | number;
  contract_id?: string | number | null;
  contract_guid?: string | null;
  historical_sale_id?: string | number | null;
  amount?: number | string | null;
  applied_amount?: number | string | null;
  remaining_amount?: number | string | null;
  source?: string | null;
  origin?: string | null;
  applications?: unknown[] | null;
  applications_total?: number;
  seller?: string | null;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  paid_at?: string | null;
  settled_at?: string | null;
  commission?: number | string | null;
  commission_rate?: number | string | null;
  commission_source?: string | null;
  project_name?: string | null;
  lot_name?: string | null;
  client_name?: string | null;
  [key: string]: unknown;
}

/** Shape of the object passed to `RegisterCollectionPanel` as `target`. */
export interface CollectTarget {
  contract: Contract | Record<string, unknown>;
  row: SellerContractRow;
  payment: PaymentScheduleRow | Record<string, unknown> | null;
}

/** Form payload emitted by `RegisterCollectionPanel.onSubmit`. */
export interface CollectionSubmitPayload {
  receipt: File;
  amount: number;
  method?: string;
  paymentDate?: string;
  reference?: string;
  receiptBankId?: string;
  receiptBankName?: string;
  note?: string;
}

/** One rendered KPI card. */
export interface KpiItem {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  tone?: "default" | "danger" | "warning" | "info" | "success";
}

/** Entry descriptor for the shared `Menu`. */
export interface MenuAction {
  label: string;
  onSelect: () => void;
  tone?: "danger";
}

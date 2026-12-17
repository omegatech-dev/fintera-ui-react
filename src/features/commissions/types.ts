import type { TranslationParams } from "@/contexts/LocaleContext";
import type { z } from "zod";
import type {
  commissionRowSchema,
  commissionSellerSummarySchema,
  commissionTotalsSchema,
  commissionsReportSchema,
  paginationSchema,
  payoutPreviewSchema,
  payoutResultSchema,
} from "./schemas";

export type Translator = (key: string, params?: TranslationParams) => string;

export interface CreditApplication extends Record<string, unknown> {
  id?: string | number | null;
  credit_id?: string | number | null;
  amount?: number | string | null;
  applied_contract_id?: string | number | null;
  applied_contract_guid?: string | null;
  contract_id?: string | number | null;
  contract_guid?: string | null;
}

export interface CreditLike {
  id?: string | number | null;
  credit_id?: string | number | null;
  credit?: { id?: string | number | null } | null;
  amount?: number | string | null;
  credit_amount?: number | string | null;
  commission_amount?: number | string | null;
  commission?: number | string | null;
  applied_amount?: number | string | null;
  remaining_amount?: number | string | null;
  seller?: string | { full_name?: string | null; name?: string | null } | null;
  seller_name?: string | null;
  user?: { full_name?: string | null } | null;
  contract_id?: string | number | null;
  contract?: {
    id?: string | number | null;
    contract_id?: string | number | null;
    guid?: string | null;
  } | null;
  contract_guid?: string | null;
  applications?: CreditApplication[];
  applications_total?: number | string | null;
  status?: string | null;
  state?: string | null;
  source?: string | null;
  created_at?: string | number | null;
  date?: string | number | null;
  settled_at?: string | number | null;
  [key: string]: unknown;
}

export interface CommissionCredit extends Record<string, unknown> {
  id?: string | number | null;
  amount: number;
  applied_amount: number;
  remaining_amount: number;
  source?: string | null;
  applications_total: number;
  applications: CreditApplication[];
  seller?: string;
  contract_id?: string | number | null;
  contract_guid?: string | null;
  status: string;
  created_at?: string | number | null;
  settled_at?: string | number | null;
}

export interface CreditsSource {
  credits?: unknown;
  commission_credits?: unknown;
  seller_commission_credits?: unknown;
}

export type CreditsPagination = z.infer<typeof paginationSchema>;
export type CommissionPagination = z.infer<typeof paginationSchema>;
export type CommissionTotals = z.infer<typeof commissionTotalsSchema>;
export type CommissionSellerSummary = z.infer<typeof commissionSellerSummarySchema>;
export type CommissionRow = z.infer<typeof commissionRowSchema>;

export type PayoutPreview = z.infer<typeof payoutPreviewSchema>;
export type PayoutResult = z.infer<typeof payoutResultSchema>;

export type CommissionsReportResponse = z.infer<typeof commissionsReportSchema>;

export interface HistoricalSaleRow extends Record<string, unknown> {
  id: string | number;
  full_name?: string | null;
  client_name?: string | null;
  creator_name?: string | null;
  client_identity?: string | null;
  sale_date?: string | null;
  sale_price?: number | string | null;
  rate?: number | string | null;
  commission_amount?: number | string | null;
  evidence_file?: string | null;
  validation_status?: string | null;
  seller_id?: string | number | null;
}

export interface HistoricalSalesResponse {
  historical_sales?: HistoricalSaleRow[];
  pagination?: Partial<CommissionPagination>;
  [key: string]: unknown;
}

export interface CommissionRules {
  defaultRate: string;
  paymentRule: string;
  acceptanceWindow: string;
  unassignedRate: string;
}

export interface CommissionException {
  id: string | number | null;
  sellerId: string | number | null;
  sellerName: string;
  rate: number;
}

export interface SellerOption {
  sellerId: string | number | null;
  sellerName: string;
}

export interface SellerRow {
  key: string;
  sellerId: string | number | null;
  sellerName: string;
  exceptionId: string | number | null;
  rate: string;
}

export interface ExceptionChangeRow {
  sellerId?: string | number | null;
  exceptionId?: string | number | null;
  rate?: string | number;
}

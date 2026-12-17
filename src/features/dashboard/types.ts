import type { TranslationParams } from "@/contexts/LocaleContext";
import type { z } from "zod";
import type { sellerStatsSchema } from "./schemas";

export type Translator = (key: string, params?: TranslationParams) => string;

type DashboardPaymentStatus = "today" | "overdue" | "in_review";

export interface DashboardPayment {
  id?: string | number | null;
  amount?: number | string | null;
  interest_amount?: number | string | null;
  status?: string;
  due_date?: string;
  has_receipt?: boolean;
  payment_type?: string;
  description?: string;
  label?: string;
  type?: string | null;
  due_time?: string | null;
  time?: string | null;
  [key: string]: unknown;
}

export interface ContractRow {
  id?: string | number | null;
  guid?: string | null;
  project_id?: string | number | null;
  project_guid?: string | null;
  project_name?: string | null;
  project?: { id?: string | number | null; guid?: string | null; name?: string | null } | null;
  lot_name?: string | null;
  lot_label?: string | null;
  lot?: { name?: string | null; project?: { guid?: string | null } | null } | null;
  applicant_name?: string | null;
  client_name?: string | null;
  applicant_phone?: string | null;
  client_phone?: string | null;
  phone?: string | null;
  applicant_user_id?: string | number | null;
  applicant_identity?: string | null;
  applicant_user?: { full_name?: string | null; name?: string | null } | null;
  created_at?: string | number | Date | null;
  balance?: number | string | null;
  installments_count?: number | string | null;
  total_installments?: number | string | null;
  payment_schedule?: unknown[];
  next_payment?: DashboardPayment | null;
  next_payment_id?: string | number | null;
  next_payment_amount?: number | string | null;
  next_payment_date?: string | null;
  next_payment_type?: string | null;
  next_payment_label?: string | null;
  [key: string]: unknown;
}

export interface DayRow {
  key: string | number;
  paymentId: string | number | null;
  contractGuid: string | number | null;
  clientName: string;
  phone: string;
  projectName: string;
  lotName: string;
  projectId: string | number | null;
  projectGuid: string | null;
  payment: DashboardPayment;
  contract: ContractRow;
  installmentLabel: string;
  baseAmount: number;
  amount: number;
  lateFee: number;
  dueDate: string | null;
  dueTime: string | null;
  status: DashboardPaymentStatus;
  overdueDays: number;
}

export type SellerStats = z.infer<typeof sellerStatsSchema>;

export interface CommissionSummary {
  pending: number;
  paid: number;
  month: number;
  accumulated: number | null;
  pendingCount: number | null;
  progress: number;
}

export interface ReminderRowInput {
  payment?: DashboardPayment | null;
  status?: string | null;
  installmentLabel?: string | null;
  lotName?: string | null;
  projectName?: string | null;
  amount?: number | string | null;
  lateFee?: number | string | null;
  dueDate?: string | null;
  clientName?: string | null;
  phone?: string | null;
  projectId?: string | number | null;
  projectGuid?: string | null;
}

export interface AuditActivity {
  id?: string | number;
  action?: string;
  details?: string;
  entity_type?: string;
  created_at?: string | number;
  user_full_name?: string;
  user_name?: string;
  user_email?: string;
  user_id?: string | number;
  user?: {
    id?: string | number;
    full_name?: string;
    name?: string;
    email?: string;
  } | null;
  [key: string]: unknown;
}

export interface ReferralRecord {
  seller_name?: string;
  [key: string]: unknown;
}

export type ReservationRow = Record<string, unknown> & {
  origin?: string;
};

export interface DashboardUser {
  full_name?: string | null;
  email?: string | null;
  role?: string | null;
}

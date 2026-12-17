import type { TranslationParams } from "@/contexts/LocaleContext";
import type { MouseEvent } from "react";
import type { z } from "zod";
import type {
  moraAgingSchema,
  moraTopClientsSchema,
  paymentListResponseSchema,
  paymentMutationResponseSchema,
  paymentSchema,
  paymentStatsBlockSchema,
  paymentStatsSchema,
} from "./schemas";

export type Translator = (key: string, params?: TranslationParams) => string;

export type PaymentId = string | number;

export interface PaymentBank {
  id: string | number;
  name: string;
}

export type Payment = z.infer<typeof paymentSchema>;

export type PaymentListParams = {
  search_term?: string;
  status?: string;
  overdue_bucket?: string;
  start_date?: string;
  end_date?: string;
  bank_id?: string;
  page?: number;
  per_page?: number;
  sort?: string;
  [key: string]: string | number | boolean | undefined;
};

export type PaymentListResponse = z.infer<typeof paymentListResponseSchema>;
export type PaymentMutationResponse = z.infer<typeof paymentMutationResponseSchema>;
export type PaymentStats = z.infer<typeof paymentStatsSchema>;
export type PaymentStatsBlock = z.infer<typeof paymentStatsBlockSchema>;
export type MoraAging = z.infer<typeof moraAgingSchema>;
export type MoraTopClients = z.infer<typeof moraTopClientsSchema>;

export type PaymentLike = Partial<Payment>;

export type PaymentCardClickHandler = (event: MouseEvent<HTMLDivElement>) => void;

export type PaymentUpload = File | null;

export interface BankSelection {
  bankId?: string;
  bankName?: string;
}

export interface ApprovalResult {
  type: "success" | "error";
  message: string;
}

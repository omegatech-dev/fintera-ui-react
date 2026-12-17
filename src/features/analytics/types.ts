import type { TranslationParams } from "@/contexts/LocaleContext";
import type { z } from "zod";
import type {
  MoraAging as PaymentsMoraAging,
  MoraTopClients as PaymentsMoraTopClients,
  PaymentStatsBlock as PaymentsPaymentStatsBlock,
  PaymentStats as PaymentsStatsResponse,
} from "../payments/types";
import type {
  analyticsOverviewSchema,
  distributionProjectSchema,
  distributionSchema,
  incomeMixSchema,
  performanceRowSchema,
  revenueTrendPointSchema,
  sellerPerformanceRowSchema,
} from "./schemas";

export type Translator = (key: string, params?: TranslationParams) => string;

export type CurrencyFormatter = (
  value: number | string | null | undefined
) => string;

export interface AnalyticsQueryParams {
  project_id?: string | number;
  start_date?: string;
  end_date?: string;
  year?: number | string;
  [key: string]: string | number | boolean | undefined;
}

export type RevenueTrendPoint = z.infer<typeof revenueTrendPointSchema>;
export type IncomeMix = z.infer<typeof incomeMixSchema>;
export type AnalyticsOverview = z.infer<typeof analyticsOverviewSchema>;
export type PerformanceRow = z.infer<typeof performanceRowSchema>;
export type DistributionProject = z.infer<typeof distributionProjectSchema>;
export type Distribution = z.infer<typeof distributionSchema>;
export type SellerPerformanceRow = z.infer<typeof sellerPerformanceRowSchema>;

export type MoraAging = PaymentsMoraAging;
export type MoraTopClients = PaymentsMoraTopClients;
export type PaymentStatsBlock = PaymentsPaymentStatsBlock;
export type PaymentsStats = PaymentsStatsResponse;

export interface StatItem {
  label: string;
  value: string | number;
  change?: string | null;
  compareLabel?: string;
  caption?: string | null;
}

export interface MonthOption {
  value: string;
  label: string;
}

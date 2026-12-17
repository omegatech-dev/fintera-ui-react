import { useEffect, useRef, useState } from "react";
import { financingPreviewAPI } from "../../api";

const FINANCING_PREVIEW_DEBOUNCE_MS = 350;

// Pricing codes the preview endpoint answers with 400 when the inputs violate
// the finance policy. They are surfaced as field errors in the wizard.
export const PRICING_ERROR_CODES = [
  "DOWN_PAYMENT_BELOW_MINIMUM",
  "RESERVE_BELOW_MINIMUM_PERCENT",
  "RESERVE_ABOVE_DOWN_PAYMENT",
  "DOWN_PAYMENT_ABOVE_MAXIMUM",
  "PAYMENT_TERM_OUT_OF_RANGE",
];

/**
 * Debounced GET /api/v1/public/financing/preview for the reservation wizard.
 *
 * - Every input change cancels the pending request (AbortController) and a
 *   monotonic request id guards against out-of-order responses.
 * - While pending, after a failure, or when the endpoint is unavailable the
 *   hook reports `preview: null` so consumers fall back to the local plan.
 * - `error` is only set for known pricing codes; transport/500 failures are
 *   silent on purpose (the local plan already covers them).
 */
export type FinancingPreviewInput = {
  price: string | number;
  reserve: string | number;
  downPayment: string | number;
  paymentTerm: string | number;
  financingType: string;
  maxPaymentDate?: string | null;
  projectId?: string | number | null;
  bankId?: string | number | null;
  enabled?: boolean;
  debounceMs?: number;
};

type FinancingPreviewError = Error & { code?: string };

export type FinancingPreviewResult = {
  preview: Record<string, unknown> | null;
  error: FinancingPreviewError | null;
  loading: boolean;
};

type PreviewParams = {
  price: string | number;
  reserve: string | number;
  down_payment: string | number;
  payment_term: string | number;
  financing_type: string;
  project_id?: string | number;
  bank_id?: string | number;
  max_payment_date?: string;
};

export function useFinancingPreview({
  price,
  reserve,
  downPayment,
  paymentTerm,
  financingType,
  maxPaymentDate,
  projectId,
  bankId,
  enabled = false,
  debounceMs = FINANCING_PREVIEW_DEBOUNCE_MS,
}: FinancingPreviewInput): FinancingPreviewResult {
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<FinancingPreviewError | null>(null);
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!enabled) {
      setPreview(null);
      setError(null);
      setLoading(false);
      return undefined;
    }

    setPreview(null);
    setError(null);
    setLoading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params: PreviewParams = {
        price,
        reserve,
        down_payment: downPayment,
        payment_term: paymentTerm,
        financing_type: financingType,
      };
      // `price` is the list price; the API applies the project markup when it
      // receives the project id and the bank's fixed prima when it receives
      // the bank id.
      if (projectId !== undefined && projectId !== null && projectId !== "") {
        params.project_id = projectId;
      }
      if (bankId !== undefined && bankId !== null && bankId !== "") {
        params.bank_id = bankId;
      }
      // Only cash collects a payment date inside the wizard; the bank sets
      // its own later, so its preview never carries one.
      if (maxPaymentDate) params.max_payment_date = maxPaymentDate;
      financingPreviewAPI
        .preview(params, { signal: controller.signal })
        .then((data) => {
          if (requestIdRef.current !== requestId) return;
          setPreview(
            data && typeof data === "object" ? (data as Record<string, unknown>) : null
          );
          setError(null);
          setLoading(false);
        })
        .catch((requestError: FinancingPreviewError) => {
          if (requestIdRef.current !== requestId) return;
          if (requestError?.name === "AbortError") return;
          setPreview(null);
          setError(
            PRICING_ERROR_CODES.includes(String(requestError?.code))
              ? requestError
              : null
          );
          setLoading(false);
        });
    }, debounceMs);

    return () => {
      // Invalidate this request so a late resolve (e.g. after unmount) is
      // ignored even when no new effect run replaces the id.
      requestIdRef.current += 1;
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    enabled,
    price,
    reserve,
    downPayment,
    paymentTerm,
    financingType,
    maxPaymentDate,
    projectId,
    bankId,
    debounceMs,
  ]);

  return { preview, error, loading };
}

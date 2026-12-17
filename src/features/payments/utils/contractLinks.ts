import type { PaymentLike } from "../types";

const CONTRACT_TAB = "cronograma";

export function paymentContractGuid(payment: PaymentLike | null | undefined): string {
  return payment?.contract?.guid || payment?.contract_guid || "";
}

export function contractDetailPath(guid: string): string {
  return `/contracts/${guid}`;
}

export function contractSchedulePath(guid: string): string {
  return `/contracts/${guid}?tab=${CONTRACT_TAB}`;
}

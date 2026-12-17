import type {
  CommissionCredit,
  CreditApplication,
  CreditLike,
  CreditsSource,
} from "../types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const firstDefined = <T,>(
  ...values: Array<T | null | undefined | "">
): T | undefined =>
  values.find(
    (value): value is T =>
      value !== undefined && value !== null && value !== ""
  );

const amountOf = (credit: CreditLike): number =>
  Number(
    firstDefined(
      credit?.amount,
      credit?.credit_amount,
      credit?.commission_amount,
      credit?.commission,
      0
    )
  );

const sellerOf = (credit: CreditLike | null | undefined): string | undefined => {
  const seller = credit?.seller;
  const sellerName =
    typeof seller === "string"
      ? seller
      : seller
        ? seller.full_name ?? seller.name ?? undefined
        : undefined;
  return firstDefined(
    sellerName,
    credit?.seller_name,
    credit?.user?.full_name
  );
};

const contractOf = (credit: CreditLike): string | number | undefined =>
  firstDefined(
    credit?.contract_id,
    credit?.contract?.id,
    credit?.contract?.contract_id
  );

const contractGuidOf = (credit: CreditLike): string | undefined =>
  firstDefined(credit?.contract_guid, credit?.contract?.guid);

const creditIdOf = (credit: CreditLike): string | number | undefined =>
  firstDefined(credit?.id, credit?.credit_id, credit?.credit?.id);

const applicationsOf = (credit: CreditLike): CreditApplication[] =>
  (Array.isArray(credit?.applications) ? credit.applications : []).map(
    (application: CreditApplication): CreditApplication => ({
      ...application,
      amount: Number(application?.amount || 0),
      applied_contract_id: firstDefined(
        application?.applied_contract_id,
        application?.contract_id
      ),
      applied_contract_guid: firstDefined(
        application?.applied_contract_guid,
        application?.contract_guid
      ),
    })
  );

const statusOf = (credit: CreditLike): string => {
  const status = String(
    firstDefined(credit?.status, credit?.state) ?? ""
  )
    .trim()
    .toLowerCase();
  if (status) return status;
  return credit?.settled_at ? "settled" : "pending";
};

export const normalizeCredit = (credit: CreditLike = {}): CommissionCredit => {
  const amount = amountOf(credit);
  const status = statusOf(credit);
  const appliedAmount = Number(
    firstDefined(credit?.applied_amount, status === "settled" ? amount : 0)
  );
  const remainingAmount = Number(
    firstDefined(credit?.remaining_amount, amount - appliedAmount)
  );
  const applications = applicationsOf(credit);

  return {
    ...credit,
    id: creditIdOf(credit),
    amount,
    applied_amount: appliedAmount,
    remaining_amount: remainingAmount,
    source: firstDefined(credit?.source, "legacy"),
    applications_total: Number(
      firstDefined(credit?.applications_total, applications.length)
    ),
    applications,
    seller: sellerOf(credit),
    contract_id: contractOf(credit),
    contract_guid: contractGuidOf(credit),
    status,
    created_at: firstDefined(credit?.created_at, credit?.date) || null,
    settled_at: credit?.settled_at || null,
  };
};

export const readCommissionCredits = (
  data: CreditsSource | null | undefined
): CommissionCredit[] => {
  const raw = firstDefined<unknown>(
    data?.credits,
    data?.commission_credits,
    data?.seller_commission_credits
  );

  const entries: unknown[] = Array.isArray(raw)
    ? raw
    : isRecord(raw)
      ? Object.entries(raw).map(([seller, value]) =>
          Array.isArray(value)
            ? { seller, credits: value }
            : { seller, ...(isRecord(value) ? value : {}) }
        )
      : [];

  return entries.flatMap((entry): CommissionCredit[] => {
    if (!isRecord(entry)) return [];

    const nested = firstDefined<unknown>(entry.credits, entry.items);
    if (Array.isArray(nested)) {
      const seller = sellerOf(entry as CreditLike);
      return nested.map((credit: unknown) => {
        const rawCredit = isRecord(credit) ? credit : {};
        return normalizeCredit({
          seller: sellerOf(rawCredit as CreditLike) || seller,
          ...rawCredit,
        } as CreditLike);
      });
    }

    return [normalizeCredit(entry as CreditLike)];
  });
};

export const isPendingCredit = (credit: CreditLike): boolean =>
  statusOf(credit) !== "settled";

export const summarizeCredits = (credits: CommissionCredit[] = []) =>
  credits.reduce(
    (
      acc: { total: number; pending: number; settled: number; count: number },
      credit: CommissionCredit
    ) => {
      const amount = Number(credit?.amount || 0);
      acc.total += amount;
      acc.count += 1;
      if (isPendingCredit(credit)) {
        acc.pending += Number(
          firstDefined<number | string>(credit?.remaining_amount, amount)
        );
      } else {
        acc.settled += Number(
          firstDefined<number | string>(credit?.applied_amount, amount)
        );
      }
      return acc;
    },
    { total: 0, pending: 0, settled: 0, count: 0 }
  );

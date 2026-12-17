import { z } from "zod";
import { apiClient } from "../../lib/apiClient";

const BANKS_ENDPOINT = "/api/v1/banks";
const PUBLIC_BANKS_ENDPOINT = "/api/v1/public/banks";

const BANKS_CACHE_TTL_MS = 60_000;

/**
 * A normalized financing bank from the registry. Declared as a type alias (not
 * an interface) so it stays assignable to the index-signature row constraint of
 * `shared/ui/Table`.
 */
export type FinancingBank = {
  id: number;
  name: string;
  reference_down_payment_percent: number;
  active: boolean;
};

/** Fields accepted by create/update. */
export type FinancingBankPayload = {
  name?: string;
  reference_down_payment_percent?: number;
  active?: boolean;
};

type RawRecord = Record<string, unknown>;

const bankIdSchema = z.union([z.string(), z.number()]);
const bankReferenceSchema = z.union([z.number(), z.string()]);

/**
 * Raw registry row. `reference_percent` is accepted for older payloads that
 * used the legacy field; normalization maps it to the canonical name.
 */
const bankRecordSchema = z.looseObject({
  id: bankIdSchema,
  name: z.string(),
  reference_down_payment_percent: bankReferenceSchema.optional(),
  reference_percent: bankReferenceSchema.optional(),
  active: z.boolean().optional(),
});

/** The registry has returned a bare array and wrapped lists over time. */
export const banksListResponseSchema = z.union([
  z.looseObject({ banks: z.array(bankRecordSchema) }),
  z.looseObject({ data: z.array(bankRecordSchema) }),
  z.array(bankRecordSchema),
]);

/** Create/update responses may be enveloped or a bare bank record. */
export const bankResponseSchema = z.union([
  z.looseObject({ bank: bankRecordSchema }),
  z.looseObject({ data: bankRecordSchema }),
  bankRecordSchema,
]);

export const bankDeleteResponseSchema = z.looseObject({
  message: z.string(),
});

const asArray = (data: unknown): RawRecord[] => {
  if (Array.isArray(data)) return data as RawRecord[];
  const record = typeof data === "object" && data !== null ? (data as RawRecord) : {};
  if (Array.isArray(record.banks)) return record.banks as RawRecord[];
  if (Array.isArray(record.data)) return record.data as RawRecord[];
  return [];
};

const normalizeReference = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 0;
};

/**
 * Normalizes a registry bank so the UI always reads the API's
 * `reference_down_payment_percent` field, even from older payloads that used
 * a shorter reference name.
 */
export const normalizeBank = (raw: unknown): FinancingBank | null => {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as RawRecord;
  const id = Number(source.id);
  const rawName = source.name;
  // Normalizes the legacy field. Only string names are meaningful here: the old
  // `String(raw.name ?? "")` produced "[object Object]" for object payloads,
  // which never survived the name check anyway, so non-strings map to "".
  const name = (typeof rawName === "string" ? rawName : "").trim();
  if (!Number.isFinite(id) || id <= 0 || !name) return null;
  return {
    id,
    name,
    reference_down_payment_percent: normalizeReference(
      source.reference_down_payment_percent ?? source.reference_percent
    ),
    active: source.active !== false,
  };
};

export const normalizeBankList = (data: unknown): FinancingBank[] =>
  asArray(data)
    .map(normalizeBank)
    .filter((bank): bank is FinancingBank => bank !== null);

interface BanksCacheEntry {
  at: number;
  banks: FinancingBank[] | null;
}

const cache: Record<"all" | "public", BanksCacheEntry> = {
  all: { at: 0, banks: null },
  public: { at: 0, banks: null },
};

const cacheKey = (activeOnly: boolean) => (activeOnly ? "public" : "all");

const readBanksCache = ({
  activeOnly = false,
  now = Date.now(),
}: {
  activeOnly?: boolean;
  now?: number;
} = {}): FinancingBank[] | null => {
  const entry = cache[cacheKey(activeOnly)];
  if (!entry.banks || now - entry.at > BANKS_CACHE_TTL_MS) return null;
  return entry.banks;
};

const writeBanksCache = (activeOnly: boolean, banks: FinancingBank[]) => {
  const key = cacheKey(activeOnly);
  cache[key] = { at: Date.now(), banks };
  return banks;
};

export const clearBanksCache = () => {
  cache.all = { at: 0, banks: null };
  cache.public = { at: 0, banks: null };
};

const afterMutation = <T>(request: Promise<T>): Promise<T> =>
  request.then((data) => {
    clearBanksCache();
    return data;
  });

const pickBankRecord = (data: unknown): unknown => {
  if (typeof data !== "object" || data === null) return data;
  const record = data as RawRecord;
  return record.bank ?? record.data ?? record;
};

export const financingBanksApi = {
  async list({ force = false }: { force?: boolean } = {}): Promise<FinancingBank[]> {
    if (!force) {
      const cached = readBanksCache();
      if (cached) return cached;
    }
    const banks = normalizeBankList(
      await apiClient.get(BANKS_ENDPOINT, { schema: banksListResponseSchema })
    );
    return writeBanksCache(false, banks);
  },

  async listPublic({
    force = false,
  }: {
    force?: boolean;
  } = {}): Promise<FinancingBank[]> {
    if (!force) {
      const cached = readBanksCache({ activeOnly: true });
      if (cached) return cached;
    }
    const banks = normalizeBankList(
      await apiClient.get(PUBLIC_BANKS_ENDPOINT, {
        schema: banksListResponseSchema,
      })
    );
    return writeBanksCache(true, banks);
  },

  create(payload: FinancingBankPayload): Promise<FinancingBank | null> {
    return afterMutation(
      apiClient.post(BANKS_ENDPOINT, { ...payload }, {
        invalidate: [BANKS_ENDPOINT, PUBLIC_BANKS_ENDPOINT],
        schema: bankResponseSchema,
      })
    ).then((data) => normalizeBank(pickBankRecord(data)));
  },

  update(
    id: number | string,
    payload: FinancingBankPayload
  ): Promise<FinancingBank | null> {
    return afterMutation(
      apiClient.patch(`${BANKS_ENDPOINT}/${id}`, { ...payload }, {
        invalidate: [BANKS_ENDPOINT, PUBLIC_BANKS_ENDPOINT],
        schema: bankResponseSchema,
      })
    ).then((data) => normalizeBank(pickBankRecord(data)));
  },

  deactivate(id: number | string): Promise<unknown> {
    return afterMutation(
      apiClient.delete(`${BANKS_ENDPOINT}/${id}`, {
        invalidate: [BANKS_ENDPOINT, PUBLIC_BANKS_ENDPOINT],
        schema: bankDeleteResponseSchema,
      })
    );
  },
};

import { apiClient } from "../../lib/apiClient";

const BANKS_ENDPOINT = "/api/v1/banks";
const PUBLIC_BANKS_ENDPOINT = "/api/v1/public/banks";

export const BANKS_CACHE_TTL_MS = 60_000;

const asArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.banks)) return data.banks;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const normalizeReference = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 0;
};

/**
 * Normalizes a registry bank so the UI always reads the API's
 * `reference_down_payment_percent` field, even from older payloads that used
 * a shorter reference name.
 */
export const normalizeBank = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const id = Number(raw.id);
  const name = String(raw.name ?? "").trim();
  if (!Number.isFinite(id) || id <= 0 || !name) return null;
  return {
    id,
    name,
    reference_down_payment_percent: normalizeReference(
      raw.reference_down_payment_percent ?? raw.reference_percent
    ),
    active: raw.active !== false,
  };
};

export const normalizeBankList = (data) =>
  asArray(data).map(normalizeBank).filter(Boolean);

const cache = {
  all: { at: 0, banks: null },
  public: { at: 0, banks: null },
};

const cacheKey = (activeOnly) => (activeOnly ? "public" : "all");

export const readBanksCache = ({ activeOnly = false, now = Date.now() } = {}) => {
  const entry = cache[cacheKey(activeOnly)];
  if (!entry.banks || now - entry.at > BANKS_CACHE_TTL_MS) return null;
  return entry.banks;
};

const writeBanksCache = (activeOnly, banks) => {
  const key = cacheKey(activeOnly);
  cache[key] = { at: Date.now(), banks };
  return banks;
};

export const clearBanksCache = () => {
  cache.all = { at: 0, banks: null };
  cache.public = { at: 0, banks: null };
};

const afterMutation = (request) =>
  request.then((data) => {
    clearBanksCache();
    return data;
  });

export const financingBanksApi = {
  async list({ force = false } = {}) {
    if (!force) {
      const cached = readBanksCache();
      if (cached) return cached;
    }
    const banks = normalizeBankList(await apiClient.get(BANKS_ENDPOINT));
    return writeBanksCache(false, banks);
  },

  async listPublic({ force = false } = {}) {
    if (!force) {
      const cached = readBanksCache({ activeOnly: true });
      if (cached) return cached;
    }
    const banks = normalizeBankList(await apiClient.get(PUBLIC_BANKS_ENDPOINT));
    return writeBanksCache(true, banks);
  },

  create(payload) {
    return afterMutation(
      apiClient.post(BANKS_ENDPOINT, payload, {
        invalidate: [BANKS_ENDPOINT, PUBLIC_BANKS_ENDPOINT],
      })
    ).then((data) => normalizeBank(data?.bank ?? data?.data ?? data));
  },

  update(id, payload) {
    return afterMutation(
      apiClient.patch(`${BANKS_ENDPOINT}/${id}`, payload, {
        invalidate: [BANKS_ENDPOINT, PUBLIC_BANKS_ENDPOINT],
      })
    ).then((data) => normalizeBank(data?.bank ?? data?.data ?? data));
  },

  deactivate(id) {
    return afterMutation(
      apiClient.delete(`${BANKS_ENDPOINT}/${id}`, {
        invalidate: [BANKS_ENDPOINT, PUBLIC_BANKS_ENDPOINT],
      })
    );
  },
};

export default financingBanksApi;

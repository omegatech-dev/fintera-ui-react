import { CUSTOMER_PORTAL_URL } from "@config";
import {
  trimLeadingSlashes as trimLeadingSlashesText,
  trimTrailingSlashes as trimTrailingSlashesText,
} from "@/shared/utils/text";

const REFERRAL_PATH = "r";
type DataRecord = Record<string, unknown>;

const firstValue = (source: DataRecord | null | undefined, keys: string[]): unknown => {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
};

const firstNumber = (source: DataRecord | null | undefined, keys: string[]): number | null => {
  const value = firstValue(source, keys);
  if (value === null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

const withProtocol = (value: unknown) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
};

const trimTrailingSlashes = (value: unknown) =>
  trimTrailingSlashesText(String(value ?? "").trim());

const trimLeadingSlashes = (value: unknown) =>
  trimLeadingSlashesText(String(value ?? "").trim());

export const normalizeReferral = (payload: unknown): DataRecord | null => {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as DataRecord;
  if (data.referral && typeof data.referral === "object") {
    return data.referral as DataRecord;
  }
  return data;
};

export const referralCode = (referral: DataRecord | null | undefined) =>
  firstValue(referral, ["referral_guid", "guid", "slug", "referral_slug"]);

export const referralUrl = (referral: DataRecord | null | undefined) => {
  const code = referralCode(referral);
  if (code) {
    const raw = String(code).trim();
    if (/^https?:\/\//i.test(raw)) return trimTrailingSlashes(raw);
    const base = trimTrailingSlashes(CUSTOMER_PORTAL_URL);
    if (base) {
      return `${base}/${REFERRAL_PATH}/${trimLeadingSlashes(raw)}`;
    }
  }

  const direct = firstValue(referral, [
    "url",
    "public_url",
    "referral_url",
    "link",
  ]);
  if (direct) return trimTrailingSlashes(withProtocol(direct));

  return "";
};

export const displayReferralUrl = (url: string | null | undefined) =>
  trimTrailingSlashesText(
    String(url || "").replace(/^https?:\/\//i, "")
  );

export const referralMetrics = (referral: DataRecord | null | undefined) => {
  const visits = firstNumber(referral, [
    "visits",
    "visits_count",
    "total_visits",
  ]);
  const reservations =
    firstNumber(referral, [
      "attributed_reservations",
      "reservations_count",
      "attributed_reservations_count",
    ]) ??
    (typeof referral?.reservations === "number"
      ? referral.reservations
      : null);
  const commission =
    firstNumber(referral, [
      "generated_commission",
      "commission_generated",
      "commission_amount",
    ]) ?? (typeof referral?.commission === "number" ? referral.commission : null);
  const uniques =
    firstNumber(referral, [
      "unique_visitors",
      "unique_visits",
      "uniques",
      "unique_visits_count",
    ]) ?? null;
  const pendingCommission =
    firstNumber(referral, [
      "pending_commission",
      "commission_pending",
      "generated_commission_pending",
    ]) ?? null;
  const visitsThisMonth =
    firstNumber(referral, ["visits_this_month", "month_visits"]) ?? null;
  const reservationsThisMonth =
    firstNumber(referral, [
      "reservations_this_month",
      "month_reservations",
    ]) ?? null;
  const explicitConversion = firstNumber(referral, [
    "conversion_rate",
    "conversion",
    "conversion_percent",
  ]);

  const safeVisits = visits ?? 0;
  const safeReservations = reservations ?? 0;
  const computedConversion =
    safeVisits > 0 ? (safeReservations / safeVisits) * 100 : 0;
  const conversion = Math.min(
    100,
    Math.max(0, explicitConversion ?? computedConversion)
  );

  return {
    visits: safeVisits,
    uniques: uniques ?? safeVisits,
    reservations: safeReservations,
    conversion,
    commission: commission ?? 0,
    pendingCommission: pendingCommission ?? 0,
    visitsThisMonth,
    reservationsThisMonth,
  };
};

export const referralQrUrl = (referral: DataRecord | null | undefined, url: string | null | undefined) => {
  const provided = firstValue(referral, ["qr_url", "qr_code_url", "qr"]);
  if (provided && typeof provided === "string") return withProtocol(provided);
  if (!url) return "";
  const target = encodeURIComponent(url);
  return `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=0&data=${target}`;
};

export const referralReservations = (payload: unknown): DataRecord[] => {
  const data = payload && typeof payload === "object" ? payload as DataRecord : {};
  if (Array.isArray(payload)) return payload;
  const nested = data.data;
  const list =
    data.reservations ??
    (Array.isArray(nested) ? nested : (nested as DataRecord | undefined)?.reservations) ??
    data.items;
  return Array.isArray(list) ? list.filter((item): item is DataRecord => Boolean(item && typeof item === "object")) : [];
};

const textValue = (value: unknown) => {
  if (typeof value === "string" && value.trim()) return value.trim();
  return "";
};

export const reservationClientName = (row: DataRecord | null | undefined) =>
  textValue(row?.client_name) ||
  textValue(row?.customer_name) ||
  textValue((row?.client as DataRecord | undefined)?.full_name) ||
  textValue((row?.client as DataRecord | undefined)?.name) ||
  textValue((row?.customer as DataRecord | undefined)?.name) ||
  textValue(row?.name);

const reservationLot = (row: DataRecord | null | undefined) => {
  const value =
    row?.lot_label ??
    (typeof row?.lot === "string" ? row.lot : (row?.lot as DataRecord | undefined)?.label) ??
    (row?.lot as DataRecord | undefined)?.name ??
    row?.lot_number;
  return textValue(value);
};

const reservationProject = (row: DataRecord | null | undefined) => {
  const value =
    row?.project_name ??
    (typeof row?.project === "string" ? row.project : (row?.project as DataRecord | undefined)?.name);
  return textValue(value);
};

export const reservationLotProject = (row: DataRecord | null | undefined) =>
  [reservationLot(row), reservationProject(row)].filter(Boolean).join(" · ");

export const reservationAmount = (row: DataRecord | null | undefined) =>
  firstNumber(row, [
    "amount",
    "sale_price",
    "total_amount",
    "price",
    "lot_price",
  ]) ?? 0;

export const reservationDate = (row: DataRecord | null | undefined) =>
  firstValue(row, [
    "date",
    "reservation_date",
    "created_at",
    "sold_at",
  ]);

export const reservationStatus = (row: DataRecord | null | undefined) =>
  String(
    firstValue(row, ["status", "reservation_status", "assignment_status"]) ??
      ""
  ).trim();

const reservationStatusKey = (row: DataRecord | null | undefined) => {
  const status = reservationStatus(row);
  return status ? status.toLowerCase().replace(/\s+/g, "_") : "";
};

const STATUS_TONES: Record<string, string> = {
  approved: "success",
  accepted: "success",
  closed: "success",
  paid: "success",
  signed: "success",
  pending: "warning",
  in_review: "info",
  under_review: "info",
  submitted: "info",
  in_process: "info",
  expired: "danger",
  rejected: "danger",
  cancelled: "danger",
  canceled: "danger",
};

export const reservationStatusTone = (row: DataRecord | null | undefined) =>
  STATUS_TONES[reservationStatusKey(row)] || "neutral";

export const reservationStatusTranslationKey = (row: DataRecord | null | undefined) => {
  const key = reservationStatusKey(row);
  return STATUS_TONES[key] ? `sellerHome.reservationStatus.${key}` : "";
};

export const copyToClipboard = async (value: string | null | undefined) => {
  if (!value) return false;
  try {
    if (!navigator?.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
};

export const shareOrPrint = async ({ title, url }: { title: string; url: string }) => {
  if (navigator?.share) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  if (typeof window?.print === "function") {
    window.print();
    return "printed";
  }
  return "unavailable";
};

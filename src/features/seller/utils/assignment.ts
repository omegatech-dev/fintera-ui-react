const ASSIGNMENT_STATUS = {
  pending: "pending",
  accepted: "accepted",
  expired: "expired",
};

type Assignment = Record<string, unknown> & {
  contract?: Record<string, unknown> | null;
  accept_deadline_at?: string | number | Date | null;
  deadline?: string | number | Date | null;
  expires_at?: string | number | Date | null;
  responded_at?: string | null;
  accepted_at?: string | null;
  amount?: string | number | null;
  sale_amount?: string | number | null;
  commission_amount?: string | number | null;
  commission_estimate?: string | number | null;
  estimated_commission?: string | number | null;
};
type Seller = Record<string, unknown>;

export const normalizeAssignmentStatus = (value: unknown) => {
  const status = String(value || "").toLowerCase();
  if (status === "accepted") return ASSIGNMENT_STATUS.accepted;
  if (status === "expired" || status === "rejected") {
    return ASSIGNMENT_STATUS.expired;
  }
  return ASSIGNMENT_STATUS.pending;
};

export const assignmentDeadline = (assignment: Assignment | null | undefined) =>
  assignment?.accept_deadline_at ||
  assignment?.deadline ||
  assignment?.expires_at ||
  null;

export const secondsUntil = (deadline: string | number | Date | null | undefined, now = Date.now()) => {
  if (!deadline) return null;
  const timestamp = new Date(deadline).getTime();
  if (Number.isNaN(timestamp)) return null;
  return Math.max(0, Math.floor((timestamp - now) / 1000));
};

export const formatCountdown = (seconds: number | null | undefined) => {
  if (seconds === null || seconds === undefined) return "--:--:--";
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  return [hours, minutes, rest]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
};

const assignmentContract = (assignment: Assignment | null | undefined): Record<string, unknown> & {
  lot_name?: string; project_name?: string; applicant_name?: string;
  amount?: string | number | null; commission_amount?: string | number | null;
} => (assignment?.contract || {}) as Record<string, unknown> & {
  lot_name?: string; project_name?: string; applicant_name?: string;
  amount?: string | number | null; commission_amount?: string | number | null;
};

export const assignmentLotName = (assignment: Assignment | null | undefined) =>
  assignment?.lot_name || assignmentContract(assignment).lot_name || "";

export const assignmentProjectName = (assignment: Assignment | null | undefined) =>
  assignment?.project_name || assignmentContract(assignment).project_name || "";

export const assignmentClientName = (assignment: Assignment | null | undefined) =>
  assignment?.client_name ||
  assignment?.applicant_name ||
  assignmentContract(assignment).applicant_name ||
  "";

export const assignmentAmount = (assignment: Assignment | null | undefined) =>
  assignment?.amount ??
  assignment?.sale_amount ??
  assignmentContract(assignment).amount ??
  null;

export const assignmentCommission = (assignment: Assignment | null | undefined) =>
  assignment?.commission_amount ??
  assignment?.commission_estimate ??
  assignment?.estimated_commission ??
  assignmentContract(assignment).commission_amount ??
  null;

export const assignmentAcceptedAt = (assignment: Assignment | null | undefined) =>
  assignment?.responded_at || assignment?.accepted_at || null;

export const sellerName = (seller: Seller | null | undefined) =>
  seller?.full_name || seller?.name || seller?.email || "";

export const sellerZone = (seller: Seller | null | undefined) => seller?.address || seller?.zone || "";

export const normalizeSellerList = (data: unknown): Seller[] => {
  const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
  const root = record.data ?? data;
  const list = Array.isArray(root)
    ? root
    : (root as Record<string, unknown> | null)?.sellers || (root as Record<string, unknown> | null)?.users || record.sellers || record.users || [];
  return Array.isArray(list) ? list.filter((seller): seller is Seller => Boolean(seller && typeof seller === "object" && (seller as Seller).id)) : [];
};

export const normalizeAssignmentList = (data: unknown): Assignment[] => {
  const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
  const root = record.data ?? data;
  const list = Array.isArray(root)
    ? root
    : (root as Record<string, unknown> | null)?.assignments ||
      (root as Record<string, unknown> | null)?.pending_assignments ||
      record.assignments ||
      record.pending_assignments ||
      [];
  return Array.isArray(list) ? list.filter((item): item is Assignment => Boolean(item && typeof item === "object" && (item as Assignment).id)) : [];
};

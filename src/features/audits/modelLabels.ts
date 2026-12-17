export const AUDIT_MODELS = [
  "Contract",
  "Lot",
  "User",
  "Project",
  "Payment",
  "ProjectPhoto",
  "LotPhoto",
  "ProjectDrawing",
  "PaymentInstruction",
  "Bank",
  "Assignment",
  "GeneralSettings",
  "Branding",
  "Notification",
] as const;

type Translator = (key: string) => string;

const ACTION_ALIASES: Record<string, string> = {
  created: "create",
  updated: "update",
  deleted: "destroy",
  destroy: "destroy",
  approved: "approve",
  rejected: "reject",
  cancelled: "cancel",
  canceled: "cancel",
  closed: "close",
};

const humanize = (value: unknown) =>
  String(value)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());

const translate = (key: string, t: unknown) => {
  const translated = typeof t === "function" ? (t as Translator)(key) : key;
  return translated === key ? null : translated;
};

export const formatAuditModel = (model: unknown, t: Translator) => {
  if (!model) return "";
  const key = `audits.models.${String(model)}`;
  return translate(key, t) ?? humanize(model);
};

export const formatAuditEvent = (event: unknown, t: Translator) => {
  if (!event) return "";
  const key = `audits.events.${String(event).toLowerCase()}`;
  return translate(key, t) ?? humanize(event);
};

export const normalizeAuditAction = (action: unknown): string => {
  const value = String(action || "").toLowerCase();
  return ACTION_ALIASES[value] ?? value;
};

export const formatAuditActionPast = (action: unknown, t: Translator) => {
  if (!action) return "";
  const normalized = normalizeAuditAction(action);
  return translate(`audits.past.${normalized}`, t) ?? formatAuditEvent(action, t);
};

export const formatAuditEntityPhrase = (model: unknown, t: Translator) => {
  if (!model) return "";
  return translate(`audits.entityPhrases.${String(model)}`, t) ?? formatAuditModel(model, t);
};

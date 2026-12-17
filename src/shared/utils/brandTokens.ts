export const APP_NAME_TOKEN = "{appName}";

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const resolvedName = (appName: unknown): string => String(appName ?? "").trim();

export function replaceAppName(value: unknown, appName: unknown): unknown {
  if (typeof value !== "string") return value;
  const name = resolvedName(appName);
  if (!name) return value;
  return value.split(APP_NAME_TOKEN).join(name);
}

export function replaceAppNameInHtml(html: unknown, appName: unknown): unknown {
  if (typeof html !== "string") return html;
  const name = resolvedName(appName);
  if (!name) return html;
  return html.split(APP_NAME_TOKEN).join(escapeHtml(name));
}

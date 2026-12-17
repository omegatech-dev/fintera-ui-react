/**
 * First letter of the application name, used by monograms and favicons.
 * `Array.from` keeps surrogate pairs (emoji, non-BMP characters) from
 * splitting, and the fallback keeps the design's "F" for empty names.
 */
export function brandInitial(appName: unknown): string {
  const name = typeof appName === "string" ? appName : "";
  return Array.from(name.trim())[0]?.toUpperCase() || "F";
}

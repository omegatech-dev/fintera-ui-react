import { describe, expect, it } from "vitest";
import {
  SUPPORTED_LOCALES,
  canonicalLocale,
  isSupportedLocale,
} from "./localeCodes";

describe("canonicalLocale", () => {
  it("returns the same literal code for every supported locale", () => {
    for (const code of Object.keys(SUPPORTED_LOCALES)) {
      expect(canonicalLocale(code)).toBe(code);
      expect(isSupportedLocale(code)).toBe(true);
    }
  });

  it("rejects inherited Object.prototype keys", () => {
    expect(canonicalLocale("constructor")).toBeNull();
    expect(canonicalLocale("toString")).toBeNull();
    expect(canonicalLocale("__proto__")).toBeNull();
    expect(isSupportedLocale("constructor")).toBe(false);
  });

  it("rejects unknown and non-string values", () => {
    expect(canonicalLocale("fr")).toBeNull();
    expect(canonicalLocale("")).toBeNull();
    expect(canonicalLocale(null)).toBeNull();
    expect(canonicalLocale(undefined)).toBeNull();
    expect(canonicalLocale(123)).toBeNull();
  });
});

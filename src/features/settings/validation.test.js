import { describe, expect, it } from "vitest";
import { isValidEmail, isValidWhatsApp } from "./validation";

describe("settings validation", () => {
  it("accepts empty values so settings can be cleared", () => {
    expect(isValidEmail("")).toBe(true);
    expect(isValidWhatsApp("")).toBe(true);
  });

  it("accepts common email shapes", () => {
    expect(isValidEmail("user@example.com")).toBe(true);
    expect(isValidEmail("juan.perez@mail.example.co")).toBe(true);
    expect(isValidEmail("user+tag@example.com")).toBe(true);
  });

  it("rejects malformed emails without backtracking paths", () => {
    expect(isValidEmail("user@example")).toBe(false);
    expect(isValidEmail("user@.com")).toBe(false);
    expect(isValidEmail("user@example..com")).toBe(false);
    expect(isValidEmail("user@@example.com")).toBe(false);
  });

  it("validates international WhatsApp numbers", () => {
    expect(isValidWhatsApp("+50499999999")).toBe(true);
    expect(isValidWhatsApp("99999999")).toBe(true);
    expect(isValidWhatsApp("12345")).toBe(false);
    expect(isValidWhatsApp("+504 9999 9999")).toBe(false);
  });
});

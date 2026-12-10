import { describe, expect, it } from "vitest";
import { maskEmail } from "./maskEmail";

describe("maskEmail", () => {
  it("keeps the first three characters and the domain", () => {
    expect(maskEmail("juan.perez@mail.com")).toBe("jua***@mail.com");
    expect(maskEmail("abcd@x.com")).toBe("abc***@x.com");
  });

  it("leaves short local parts and non-addresses unchanged", () => {
    expect(maskEmail("abc@x.com")).toBe("abc@x.com");
    expect(maskEmail("not-an-email")).toBe("not-an-email");
    expect(maskEmail(undefined)).toBe("");
  });
});

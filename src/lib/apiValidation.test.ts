import { describe, expect, it } from "vitest";
import { z, type ZodIssue } from "zod";
import { toValidationIssues } from "./apiValidation";

describe("toValidationIssues", () => {
  it("replaces union failures with their leaf paths", () => {
    const schema = z.union([
      z.object({ contracts: z.array(z.object({ amount: z.number() })) }),
      z.object({ data: z.array(z.object({ amount: z.number() })) }),
    ]);
    const result = schema.safeParse({ contracts: [{ amount: "SECRET_VALUE" }] });

    expect(result.success).toBe(false);
    if (result.success) return;

    const issues = toValidationIssues(result.error.issues);
    expect(issues.some((issue) => issue.code === "invalid_union")).toBe(false);
    expect(issues).toContainEqual(
      expect.objectContaining({
        code: "invalid_type",
        path: ["contracts", 0, "amount"],
      })
    );
    expect(JSON.stringify(issues)).not.toContain("SECRET_VALUE");
    for (const issue of issues) {
      expect(Object.keys(issue).sort()).toEqual(["code", "message", "path"]);
    }
  });

  it("deduplicates identical branch failures", () => {
    const branch = z.object({ amount: z.number() });
    const result = z.union([branch, branch]).safeParse({ amount: "bad" });
    expect(result.success).toBe(false);
    if (result.success) return;

    expect(toValidationIssues(result.error.issues)).toHaveLength(1);
  });

  it("caps the number of reported leaf issues", () => {
    const fields = Object.fromEntries(
      Array.from({ length: 25 }, (_, index) => [`field_${index}`, z.number()])
    );
    const result = z.object(fields).safeParse({});
    expect(result.success).toBe(false);
    if (result.success) return;

    const issues = toValidationIssues(result.error.issues);
    expect(issues).toHaveLength(20);
    expect(issues[0]?.path).toEqual(["field_0"]);
    expect(issues[19]?.path).toEqual(["field_19"]);
  });

  it("keeps a union issue when it has no branch details", () => {
    const issue = {
      code: "invalid_union",
      errors: [],
      path: ["contracts"],
      message: "Invalid input",
    } as ZodIssue;

    expect(toValidationIssues([issue])).toEqual([
      { code: "invalid_union", path: ["contracts"], message: "Invalid input" },
    ]);
  });
});

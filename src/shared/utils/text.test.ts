import { describe, expect, it } from "vitest";
import {
  collapseWhitespace,
  isNumericLikeString,
  stripHtmlTags,
  trimLeadingSlashes,
  trimTrailingSlashes,
} from "./text";

describe("isNumericLikeString", () => {
  it.each([
    "0",
    "150000",
    "12.5",
    "1.",
    ".5",
    "-.5",
    "-12",
    " -7.25 ",
    "\t-7\n",
    "\u00a01",
  ])("accepts numeric string %j", (value) => {
    expect(isNumericLikeString(value)).toBe(true);
  });

  it.each([
    "",
    " ",
    "-",
    ".",
    "-.",
    "+1",
    "1.2.3",
    "1..2",
    "1e3",
    "12,5",
    "--1",
    "- 1",
    "Infinity",
    "NaN",
    "1 2",
  ])("rejects non-numeric string %j", (value) => {
    expect(isNumericLikeString(value)).toBe(false);
  });
});

describe("trimTrailingSlashes", () => {
  it("removes every trailing slash but keeps inner slashes", () => {
    expect(trimTrailingSlashes("https://portal.test///")).toBe(
      "https://portal.test"
    );
    expect(trimTrailingSlashes("https://portal.test/a//b//")).toBe(
      "https://portal.test/a//b"
    );
    expect(trimTrailingSlashes("https://portal.test")).toBe(
      "https://portal.test"
    );
    expect(trimTrailingSlashes("///")).toBe("");
    expect(trimTrailingSlashes("")).toBe("");
  });
});

describe("trimLeadingSlashes", () => {
  it("removes every leading slash but keeps inner slashes", () => {
    expect(trimLeadingSlashes("///guid")).toBe("guid");
    expect(trimLeadingSlashes("//a//b//")).toBe("a//b//");
    expect(trimLeadingSlashes("guid")).toBe("guid");
    expect(trimLeadingSlashes("///")).toBe("");
    expect(trimLeadingSlashes("")).toBe("");
  });
});

describe("stripHtmlTags", () => {
  it("replaces tags with spaces and leaves text and stray angle brackets alone", () => {
    expect(stripHtmlTags("<p>Hello <strong>world</strong></p>")).toBe(
      " Hello  world  "
    );
    expect(stripHtmlTags("a < b > c")).toBe("a   c");
    expect(stripHtmlTags("<<p>x")).toBe(" x");
    expect(stripHtmlTags("a < b")).toBe("a < b");
    expect(stripHtmlTags("")).toBe("");
  });
});

describe("collapseWhitespace", () => {
  it("collapses runs and trims without regex backtracking", () => {
    expect(collapseWhitespace("  a \t\n b  ")).toBe("a b");
    expect(collapseWhitespace("a\u00a0b")).toBe("a b");
    expect(collapseWhitespace("\u00a0\t\n")).toBe("");
    expect(collapseWhitespace("")).toBe("");
  });
});

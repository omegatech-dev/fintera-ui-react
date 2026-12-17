import { describe, expect, it } from "vitest";
import {
  apiQueryKey,
  endpointFromQueryKey,
  normalizeQueryParams,
  queryKeyMatchesPrefix,
} from "./queryKeys";

describe("query key normalization", () => {
  it("prefixes GET keys with the method", () => {
    expect(apiQueryKey("/api/v1/projects")).toBe("GET /api/v1/projects");
  });

  it("sorts query parameters and drops blanks", () => {
    expect(
      apiQueryKey("/api/v1/payments", {
        page: 2,
        status: "submitted",
        search: "",
        missing: undefined,
        nullable: null,
      })
    ).toBe("GET /api/v1/payments?page=2&status=submitted");
  });

  it("produces the same key regardless of parameter insertion order", () => {
    expect(apiQueryKey("/api/v1/projects", { status: "open", page: 1 })).toBe(
      apiQueryKey("/api/v1/projects", { page: 1, status: "open" })
    );
  });

  it("merges existing endpoint parameters with new parameters", () => {
    expect(
      apiQueryKey("/api/v1/projects?status=open", { page: 2 })
    ).toBe("GET /api/v1/projects?page=2&status=open");
  });

  it("normalizes URLSearchParams and ignores the hash fragment", () => {
    expect(
      apiQueryKey("/api/v1/search#results", new URLSearchParams("b=2&a=1"))
    ).toBe("GET /api/v1/search?a=1&b=2");
  });

  it("normalizes standalone query parameters deterministically", () => {
    expect(normalizeQueryParams({ b: "two words", a: 1, empty: "" })).toBe(
      "a=1&b=two+words"
    );
    expect(normalizeQueryParams()).toBe("");
  });

  it("round-trips a key back to its endpoint", () => {
    const key = apiQueryKey("/api/v1/projects", { page: 2 });
    expect(endpointFromQueryKey(key)).toBe("/api/v1/projects?page=2");
    expect(() => endpointFromQueryKey("POST /api/v1/projects")).toThrow(
      "Invalid GET query key"
    );
  });
});

describe("query key prefix matching", () => {
  it("matches the exact resource and nested resources", () => {
    expect(queryKeyMatchesPrefix("GET /api/v1/projects", "/api/v1/projects")).toBe(true);
    expect(
      queryKeyMatchesPrefix("GET /api/v1/projects/1/lots", "/api/v1/projects")
    ).toBe(true);
  });

  it("matches query-string variants of the same path", () => {
    expect(
      queryKeyMatchesPrefix("GET /api/v1/projects?page=2", "/api/v1/projects")
    ).toBe(true);
  });

  it("does not match prefixes that only share a string prefix", () => {
    expect(
      queryKeyMatchesPrefix("GET /api/v1/projects-archive", "/api/v1/projects")
    ).toBe(false);
    expect(
      queryKeyMatchesPrefix("GET /api/v1/project", "/api/v1/projects")
    ).toBe(false);
  });

  it("normalizes trailing slashes, whitespace, and GET-prefixed prefixes", () => {
    expect(
      queryKeyMatchesPrefix("GET /api/v1/projects/1", " /api/v1/projects/ ")
    ).toBe(true);
    expect(
      queryKeyMatchesPrefix("GET /api/v1/projects/1", "GET /api/v1/projects")
    ).toBe(true);
  });

  it("only matches GET query keys", () => {
    expect(queryKeyMatchesPrefix("POST /api/v1/projects", "/api/v1/projects")).toBe(false);
    expect(queryKeyMatchesPrefix("GET /api/v1/projects", "GET ")).toBe(false);
    expect(queryKeyMatchesPrefix("GET /api/v1/projects", "")).toBe(false);
  });

  it("treats a root prefix as matching every GET key", () => {
    expect(queryKeyMatchesPrefix("GET /api/v1/projects", "/")).toBe(true);
    expect(queryKeyMatchesPrefix("POST /api/v1/projects", "/")).toBe(false);
  });
});

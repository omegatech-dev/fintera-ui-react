import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearQueryInvalidators,
  notifyQueryInvalidation,
  registerQueryInvalidator,
} from "./queryInvalidation";

afterEach(() => {
  clearQueryInvalidators();
  vi.restoreAllMocks();
});

describe("query invalidation registry", () => {
  it("notifies every registered invalidator with the affected prefixes", () => {
    const first = vi.fn();
    const second = vi.fn();
    registerQueryInvalidator(first);
    registerQueryInvalidator(second);

    notifyQueryInvalidation(["/api/v1/projects", "/api/v1/reports"]);

    expect(first).toHaveBeenCalledWith(["/api/v1/projects", "/api/v1/reports"]);
    expect(second).toHaveBeenCalledWith(["/api/v1/projects", "/api/v1/reports"]);
  });

  it("stops notifying after the unregister cleanup runs", () => {
    const invalidator = vi.fn();
    const unregister = registerQueryInvalidator(invalidator);

    unregister();
    notifyQueryInvalidation(["/api/v1/projects"]);

    expect(invalidator).not.toHaveBeenCalled();
  });

  it("keeps notifying other listeners when one throws", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    registerQueryInvalidator(() => {
      throw new Error("cache unavailable");
    });
    const healthy = vi.fn();
    registerQueryInvalidator(healthy);

    expect(() => notifyQueryInvalidation(["/api/v1/projects"])).not.toThrow();
    expect(healthy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalled();
  });

  it("does nothing for an empty prefix list", () => {
    const invalidator = vi.fn();
    registerQueryInvalidator(invalidator);

    notifyQueryInvalidation([]);

    expect(invalidator).not.toHaveBeenCalled();
  });

  it("clears registered invalidators for test isolation", () => {
    const invalidator = vi.fn();
    registerQueryInvalidator(invalidator);

    clearQueryInvalidators();
    notifyQueryInvalidation(["/api/v1/projects"]);

    expect(invalidator).not.toHaveBeenCalled();
  });
});

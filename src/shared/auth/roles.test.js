import { describe, expect, it } from "vitest";
import {
  ROLES,
  canChangeRoles,
  canEditTarget,
  canImpersonate,
  canManageUsers,
  isAdmin,
  isAdminLike,
  isCollaborator,
  isStaff,
  normalizeRole,
} from "./roles";

describe("role catalog", () => {
  it("recognizes the four supported roles", () => {
    expect(Object.values(ROLES)).toEqual([
      "admin",
      "collaborator",
      "seller",
      "user",
    ]);
  });

  it("normalizes unknown roles to the customer role", () => {
    expect(normalizeRole("collaborator")).toBe("collaborator");
    expect(normalizeRole("ADMIN")).toBe("admin");
    expect(normalizeRole("")).toBe("user");
    expect(normalizeRole(undefined)).toBe("user");
    expect(normalizeRole("owner")).toBe("user");
  });

  it("classifies staff and back-office roles", () => {
    expect(isAdmin("admin")).toBe(true);
    expect(isCollaborator("collaborator")).toBe(true);
    expect(isAdminLike("collaborator")).toBe(true);
    expect(isAdminLike("seller")).toBe(false);
    expect(isStaff("collaborator")).toBe(true);
    expect(isStaff("seller")).toBe(true);
    expect(isStaff("user")).toBe(false);
    expect(isAdmin("unknown")).toBe(false);
  });

  it("keeps role changes and impersonation admin-only", () => {
    expect(canManageUsers("admin")).toBe(true);
    expect(canManageUsers("collaborator")).toBe(true);
    expect(canManageUsers("seller")).toBe(false);
    expect(canChangeRoles("collaborator")).toBe(false);
    expect(canImpersonate("collaborator")).toBe(false);
    expect(canImpersonate("admin")).toBe(true);
  });

  it("protects administrator targets from collaborators", () => {
    const collaborator = { id: 5, role: "collaborator" };
    expect(
      canEditTarget(collaborator, { id: 9, role: "admin" })
    ).toBe(false);
    expect(
      canEditTarget(collaborator, { id: 9, role: "seller" })
    ).toBe(true);
    expect(canEditTarget(collaborator, collaborator)).toBe(true);
    expect(
      canEditTarget({ id: 1, role: "admin" }, { id: 9, role: "admin" })
    ).toBe(true);
    expect(
      canEditTarget({ id: 3, role: "seller" }, { id: 3, role: "seller" })
    ).toBe(true);
    expect(
      canEditTarget({ id: 3, role: "seller" }, { id: 4, role: "user" })
    ).toBe(false);
  });
});

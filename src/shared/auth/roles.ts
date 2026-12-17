export const ROLES = {
  ADMIN: "admin",
  COLLABORATOR: "collaborator",
  SELLER: "seller",
  USER: "user",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

const ROLE_VALUES = Object.values(ROLES);

export function normalizeRole(role: unknown): Role {
  const value = String(role || "").toLowerCase();
  return (ROLE_VALUES as readonly string[]).includes(value)
    ? (value as Role)
    : ROLES.USER;
}

export const isAdmin = (role: unknown): boolean => normalizeRole(role) === ROLES.ADMIN;

export const isCollaborator = (role: unknown): boolean =>
  normalizeRole(role) === ROLES.COLLABORATOR;

export const isAdminLike = (role: unknown): boolean =>
  isAdmin(role) || isCollaborator(role);

export const isStaff = (role: unknown): boolean =>
  isAdminLike(role) || normalizeRole(role) === ROLES.SELLER;

export const canManageUsers = (role: unknown): boolean => isAdminLike(role);

export const canChangeRoles = (role: unknown): boolean => isAdmin(role);

export const canImpersonate = (role: unknown): boolean => isAdmin(role);

/**
 * A collaborator may edit any non-administrator target; administrators may edit
 * everyone. Other roles are limited to their own profile.
 */
interface RoleUser {
  role?: unknown;
  id?: unknown;
}

export const canEditTarget = (
  viewer: RoleUser | null | undefined,
  target: RoleUser | null | undefined
): boolean => {
  const viewerRole = normalizeRole(viewer?.role);
  if (isAdmin(viewerRole)) return true;
  if (!isCollaborator(viewerRole)) {
    return (
      viewer?.id !== undefined &&
      target?.id !== undefined &&
      String(viewer.id) === String(target.id)
    );
  }
  if (!target) return true;
  return !isAdmin(target.role);
};

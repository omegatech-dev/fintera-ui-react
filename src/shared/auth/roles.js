export const ROLES = {
  ADMIN: "admin",
  COLLABORATOR: "collaborator",
  SELLER: "seller",
  USER: "user",
};

const ROLE_VALUES = Object.values(ROLES);

export function normalizeRole(role) {
  const value = String(role || "").toLowerCase();
  return ROLE_VALUES.includes(value) ? value : ROLES.USER;
}

export const isAdmin = (role) => normalizeRole(role) === ROLES.ADMIN;

export const isCollaborator = (role) =>
  normalizeRole(role) === ROLES.COLLABORATOR;

export const isAdminLike = (role) =>
  isAdmin(role) || isCollaborator(role);

export const isStaff = (role) =>
  isAdminLike(role) || normalizeRole(role) === ROLES.SELLER;

export const canManageUsers = (role) => isAdminLike(role);

export const canChangeRoles = (role) => isAdmin(role);

export const canImpersonate = (role) => isAdmin(role);

/**
 * A collaborator may edit any non-administrator target; administrators may edit
 * everyone. Other roles are limited to their own profile.
 */
export const canEditTarget = (viewer, target) => {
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

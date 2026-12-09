import { hasPermission, normalizeRole, PERMISSIONS, ROLES } from "../../shared/auth/rbac";

export const canEnrollMembership = (role) => normalizeRole(role) === ROLES.CUSTOMER;
export const canReadMembership = (role) => hasPermission(role, PERMISSIONS.MEMBERSHIP_READ_OWN);
export const canManageMembership = (role) => hasPermission(role, PERMISSIONS.MEMBERSHIP_MANAGE);

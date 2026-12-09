import { hasAnyRole, hasPermission, PERMISSIONS, ROLES } from "../../shared/auth/rbac";

export function canAdministerCatalog(role) {
  return hasAnyRole(role, [ROLES.MANAGER, ROLES.ADMIN]) && hasPermission(role, PERMISSIONS.SERVICES_MANAGE);
}

import { hasPermission, PERMISSIONS } from "../../shared/auth/rbac";

export function canReadRevenue(role) {
  return hasPermission(role, PERMISSIONS.REPORTS_READ);
}

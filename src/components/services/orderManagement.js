import commerceI18n from "../../i18n";
import { hasAnyRole, hasPermission, PERMISSIONS, ROLES } from "../../shared/auth/rbac";
export const orderStatusLabels = {
  get PLACED() {
    return commerceI18n.t("commerce:m81898dc8c1");
  },
  get CONFIRMED() {
    return commerceI18n.t("commerce:m2cff7dc292");
  },
  get IN_PROGRESS() {
    return commerceI18n.t("commerce:m39fc933455");
  },
  get COMPLETED() {
    return commerceI18n.t("commerce:m58f8d6d2c4");
  },
  get CANCELLED() {
    return commerceI18n.t("commerce:mfe90dc3bca");
  }
};
export const canManageOrders = role => hasAnyRole(role, [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN]) && hasPermission(role, PERMISSIONS.SERVICES_MANAGE);
export const canViewOwnOrders = role => hasPermission(role, PERMISSIONS.SERVICES_ORDER_OWN);

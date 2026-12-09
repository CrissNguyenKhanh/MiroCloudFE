import commerceI18n from "../../i18n";
import { hasPermission, PERMISSIONS } from "../../shared/auth/rbac";
export const canReadOwnInvoices = role => hasPermission(role, PERMISSIONS.BOOKINGS_READ_OWN);
export const canReadStaffInvoices = role => hasPermission(role, PERMISSIONS.PAYMENTS_READ);
export const canIssueInvoice = role => hasPermission(role, PERMISSIONS.PAYMENTS_MANAGE);
const money = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  style: "currency",
  currency: "VND"
});
const date = () => new Intl.DateTimeFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh"
});
export const invoiceMoney = value => money().format(BigInt(value));
export const invoiceTime = value => date().format(new Date(value));
export const documentLabel = type => type === "REFUND_ADJUSTMENT" ? commerceI18n.t("commerce:m92c50e22bf") : commerceI18n.t("commerce:me1ca7b2383");

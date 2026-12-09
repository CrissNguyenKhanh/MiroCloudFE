import commerceI18n from "../../i18n";
import { apiConfig } from "../../api/config";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function orderIntentSlot(userId, serviceId, origin = apiConfig.bookingBaseUrl) {
  return `cloudstay.service-order.v1:${JSON.stringify([origin, userId, serviceId?.toLowerCase()])}`;
}
export function readOrderIntent(slot, serviceId) {
  const raw = sessionStorage.getItem(slot);
  if (raw === null) return null;
  const value = JSON.parse(raw);
  if (!value || !uuid.test(value.bookingId) || value.serviceId !== serviceId || !Number.isInteger(value.quantity) || value.quantity < 1 || value.quantity > 10 || !Number.isSafeInteger(value.expectedTotal) || value.expectedTotal < 0 || typeof value.key !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(value.key)) {
    throw new Error(commerceI18n.t("commerce:m634b72bc31"));
  }
  return value;
}
export function writeOrderIntent(slot, intent) {
  if (intent) sessionStorage.setItem(slot, JSON.stringify(intent));else sessionStorage.removeItem(slot);
}

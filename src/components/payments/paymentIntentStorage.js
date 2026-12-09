import commerceI18n from "../../i18n";
import { apiConfig } from "../../api/config";
export function paymentIntentSlot(userId, bookingId, config = apiConfig) {
  if (!userId || !bookingId) return null;
  return `cloudstay.payment-intent.v1:${JSON.stringify([config.useMock ? "mock" : config.bookingBaseUrl, userId, bookingId])}`;
}
export function readPaymentIntent(slot) {
  if (!slot) throw new Error(commerceI18n.t("commerce:m96eb2d57b6"));
  const key = sessionStorage.getItem(slot);
  if (key !== null && !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) {
    throw new Error(commerceI18n.t("commerce:m7a3c2714d0"));
  }
  return key;
}
export function storePaymentIntent(slot, key) {
  if (!slot) throw new Error(commerceI18n.t("commerce:m96eb2d57b6"));
  if (key === null) sessionStorage.removeItem(slot);else sessionStorage.setItem(slot, key);
}

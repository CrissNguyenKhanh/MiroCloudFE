import { apiConfig } from "../../api/config";

export function paymentIntentSlot(userId, bookingId, config = apiConfig) {
  if (!userId || !bookingId) return null;
  return `cloudstay.payment-intent.v1:${JSON.stringify([
    config.useMock ? "mock" : config.bookingBaseUrl, userId, bookingId,
  ])}`;
}

export function readPaymentIntent(slot) {
  if (!slot) throw new Error("Thiếu thông tin người dùng để lưu yêu cầu thanh toán.");
  const key = sessionStorage.getItem(slot);
  if (key !== null && !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) {
    throw new Error("Không thể khôi phục yêu cầu thanh toán trong phiên này.");
  }
  return key;
}

export function storePaymentIntent(slot, key) {
  if (!slot) throw new Error("Thiếu thông tin người dùng để lưu yêu cầu thanh toán.");
  if (key === null) sessionStorage.removeItem(slot);
  else sessionStorage.setItem(slot, key);
}

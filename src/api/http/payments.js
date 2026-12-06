import { encodeId, normalizePayment } from "./mapping";
import { ApiError } from "../errors";

function readPayment(response, bookingId, allowEmpty = false) {
  if (allowEmpty && response?.data === null) return null;
  const payment = normalizePayment(response?.data);
  if (typeof payment?.id !== "string" || !payment.id ||
      typeof payment.bookingId !== "string" || payment.bookingId.toLowerCase() !== bookingId.toLowerCase() ||
      payment.provider !== "MOCK" || payment.currency !== "VND" ||
      !["pending", "succeeded", "failed"].includes(payment.status) ||
      !Number.isSafeInteger(response.data.amount) || payment.amount <= 0) {
    throw new ApiError("Không thể xác nhận dữ liệu thanh toán.", { code: "INVALID_RESPONSE" });
  }
  return payment;
}

export function createPaymentsHttpApi(request) {
  return {
    async create(bookingId, { idempotencyKey, provider = "MOCK" } = {}) {
      const response = await request(
        `/api/v1/bookings/${encodeId(bookingId)}/payments`,
        {
          method: "POST",
          headers: idempotencyKey
            ? { "Idempotency-Key": idempotencyKey }
            : undefined,
          body: { provider },
          preserveEnvelope: true,
        },
      );
      return readPayment(response, bookingId);
    },

    async getForBooking(bookingId) {
      const response = await request(
        `/api/v1/bookings/${encodeId(bookingId)}/payment`,
        { preserveEnvelope: true },
      );
      return readPayment(response, bookingId, true);
    },
  };
}

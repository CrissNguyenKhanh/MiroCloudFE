import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";
const root = "/api/v1/refunds";
const staff = `${root}/staff/payments`;
const invalid = () => new ApiError(commerceI18n.t("commerce:m28bb00424f"), {
  code: "INVALID_RESPONSE"
});
function refund(data, field, id) {
  if (!data || data[field] !== id || typeof data.id !== "string" || data.status !== "SUCCEEDED" || data.currency !== "VND" || data.provider !== "MOCK" || typeof data.amount !== "string" || !/^[1-9]\d*$/.test(data.amount) || !Number.isFinite(Date.parse(data.completedAt))) throw invalid();
  return data;
}
export function createRefundHttpApi(request) {
  return {
    async getOwn(bookingId) {
      const {
        data
      } = (await request(`${root}/me/bookings/${encodeId(bookingId)}`, {
        preserveEnvelope: true
      })) ?? {};
      return data === null ? null : refund(fromApi(data), "bookingId", bookingId);
    },
    async list(query) {
      const result = fromApi(await request(staff, {
        query,
        preserveEnvelope: true
      }));
      const {
        data,
        meta
      } = result ?? {};
      if (!Array.isArray(data) || meta?.page !== query.page || typeof meta?.hasMore !== "boolean") throw invalid();
      for (const entry of data) {
        if (typeof entry?.paymentId !== "string" || typeof entry.bookingId !== "string" || typeof entry.amount !== "string" || !/^[1-9]\d*$/.test(entry.amount) || typeof entry.eligibility?.eligible !== "boolean") throw invalid();
        if (entry.refund !== null) refund(entry.refund, "paymentId", entry.paymentId);
      }
      return result;
    },
    async create(paymentId, {
      key,
      reason
    }) {
      const {
        data
      } = (await request(`${staff}/${encodeId(paymentId)}`, {
        preserveEnvelope: true,
        method: "POST",
        headers: {
          "Idempotency-Key": key
        },
        body: {
          reason
        }
      })) ?? {};
      return refund(fromApi(data), "paymentId", paymentId);
    }
  };
}

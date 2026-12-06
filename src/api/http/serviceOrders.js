import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readOrder(response, matches) {
  const order = fromApi(response?.data);
  if (!order || ![order.id, order.bookingId, order.serviceId].every((value) => typeof value === "string" && uuid.test(value)) ||
      typeof order.serviceName !== "string" || !order.serviceName.trim() ||
      !Number.isInteger(order.quantity) || order.quantity < 1 || order.quantity > 10 ||
      !Number.isInteger(order.unitPrice) || order.unitPrice < 0 || order.unitPrice > 2_147_483_647 ||
      !Number.isSafeInteger(order.totalAmount) || order.totalAmount !== order.unitPrice * order.quantity ||
      order.currency !== "VND" || order.status !== "PLACED" ||
      typeof order.createdAt !== "string" || Number.isNaN(Date.parse(order.createdAt)) || !matches(order)) {
    throw new ApiError("Chưa thể xác nhận dữ liệu đơn dịch vụ.", { code: "INVALID_RESPONSE" });
  }
  const { id, bookingId, serviceId, serviceName, quantity, unitPrice, totalAmount, currency, status, createdAt } = order;
  return { id, bookingId, serviceId, serviceName, quantity, unitPrice, totalAmount, currency, status, createdAt };
}

export function createServiceOrdersHttpApi(request) {
  return {
    async create({ bookingId, serviceId, quantity, key }) {
      const response = await request("/api/v1/services/orders", {
        method: "POST",
        preserveEnvelope: true,
        headers: { "Idempotency-Key": key },
        body: { booking_id: bookingId, service_id: serviceId, quantity },
      });
      return readOrder(response, (order) => order.bookingId.toLowerCase() === bookingId.toLowerCase() &&
        order.serviceId.toLowerCase() === serviceId.toLowerCase() && order.quantity === quantity);
    },
    async getOwn(id) {
      const response = await request(`/api/v1/services/orders/${encodeId(id)}`, { preserveEnvelope: true });
      return readOrder(response, (order) => order.id.toLowerCase() === id.toLowerCase());
    },
  };
}

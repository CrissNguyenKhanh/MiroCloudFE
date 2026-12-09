import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";
import { orderStatusLabels } from "../../components/services/orderManagement";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses = new Set(Object.keys(orderStatusLabels));
const managePath = "/api/v1/services/orders/manage";
const invalid = () => new ApiError(commerceI18n.t("commerce:ma30dd00f74"), {
  code: "INVALID_RESPONSE"
});
function readOrder(response, matches) {
  const order = fromApi(response?.data);
  if (!order || ![order.id, order.bookingId, order.serviceId].every(value => typeof value === "string" && uuid.test(value)) || typeof order.serviceName !== "string" || !order.serviceName.trim() || !Number.isInteger(order.quantity) || order.quantity < 1 || order.quantity > 10 || !Number.isInteger(order.unitPrice) || order.unitPrice < 0 || order.unitPrice > 2_147_483_647 || !Number.isSafeInteger(order.totalAmount) || order.totalAmount !== order.unitPrice * order.quantity || order.currency !== "VND" || !statuses.has(order.status) || typeof order.createdAt !== "string" || Number.isNaN(Date.parse(order.createdAt)) || !matches(order)) {
    throw invalid();
  }
  const {
    id,
    bookingId,
    serviceId,
    serviceName,
    quantity,
    unitPrice,
    totalAmount,
    currency,
    status,
    createdAt
  } = order;
  return {
    id,
    bookingId,
    serviceId,
    serviceName,
    quantity,
    unitPrice,
    totalAmount,
    currency,
    status,
    createdAt
  };
}
function readStaff(item) {
  const order = readOrder({
    data: item
  }, () => true);
  const {
    bookingCode,
    userId,
    version,
    statusChangedAt
  } = fromApi(item);
  if (!bookingCode || !uuid.test(userId) || !Number.isInteger(version) || version < 0) throw invalid();
  return {
    ...order,
    bookingCode,
    userId,
    version,
    statusChangedAt
  };
}
function readList(response, staff) {
  const {
    data,
    meta
  } = response ?? {};
  if (!Array.isArray(data) || !Number.isSafeInteger(meta?.total) || meta.total < 0 || !Number.isInteger(meta.page) || !Number.isInteger(meta.limit)) throw invalid();
  return {
    data: data.map(item => staff ? readStaff(item) : readOrder({
      data: item
    }, () => true)),
    meta
  };
}
function readEvent(input, id) {
  const event = fromApi(input);
  if (!event || event.orderId !== id || !uuid.test(event.actorUserId) || !statuses.has(event.fromStatus) || !statuses.has(event.toStatus) || !Number.isInteger(event.fromVersion) || event.fromVersion < 0 || typeof event.changedAt !== "string" || Number.isNaN(Date.parse(event.changedAt))) throw invalid();
  return event;
}
export function createServiceOrdersHttpApi(request) {
  return {
    async create({
      bookingId,
      serviceId,
      quantity,
      key
    }) {
      const response = await request("/api/v1/services/orders", {
        method: "POST",
        preserveEnvelope: true,
        headers: {
          "Idempotency-Key": key
        },
        body: {
          booking_id: bookingId,
          service_id: serviceId,
          quantity
        }
      });
      return readOrder(response, order => order.bookingId.toLowerCase() === bookingId.toLowerCase() && order.serviceId.toLowerCase() === serviceId.toLowerCase() && order.quantity === quantity);
    },
    async getOwn(id) {
      const response = await request(`/api/v1/services/orders/${encodeId(id)}`, {
        preserveEnvelope: true
      });
      return readOrder(response, order => order.id.toLowerCase() === id.toLowerCase());
    },
    async listOwn(query) {
      return readList(await request("/api/v1/services/orders", {
        query,
        preserveEnvelope: true
      }), false);
    },
    async listStaff(query) {
      return readList(await request(managePath, {
        query,
        preserveEnvelope: true
      }), true);
    },
    async getStaff(id) {
      const response = await request(`${managePath}/${encodeId(id)}`, {
        preserveEnvelope: true
      });
      const order = readStaff(response?.data);
      const {
        bookingStatus,
        checkInDate,
        checkOutDate,
        allowedTransitions,
        history
      } = fromApi(response.data);
      if (order.id.toLowerCase() !== id.toLowerCase() || !Array.isArray(allowedTransitions) || !allowedTransitions.every(status => statuses.has(status)) || !Array.isArray(history)) throw invalid();
      return {
        ...order,
        bookingStatus,
        checkInDate,
        checkOutDate,
        allowedTransitions,
        history: history.map(event => readEvent(event, order.id))
      };
    },
    async transition(id, {
      key,
      status,
      version,
      reason
    }) {
      const response = await request(`${managePath}/${encodeId(id)}/transitions`, {
        method: "POST",
        preserveEnvelope: true,
        headers: {
          "Idempotency-Key": key
        },
        body: {
          status,
          expected_version: version,
          ...(reason === undefined ? {} : {
            reason
          })
        }
      });
      const event = readEvent(response?.data, id.toLowerCase());
      if (event.toStatus !== status || event.fromVersion !== version || (event.reason ?? null) !== (reason ?? null)) throw invalid();
      return event;
    }
  };
}

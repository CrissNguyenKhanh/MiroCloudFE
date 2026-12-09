import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";
const money = value => Number.isSafeInteger(value) && value >= 0;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const amounts = group => group && [group.chargedAmount, group.paidAmount, group.dueAmount].every(money) && group.dueAmount === group.chargedAmount - group.paidAmount;
function validReconciliation(room) {
  const fields = ["originalPaymentAmount", "grossPaidAmount", "refundedAmount", "netPaidAmount"];
  if (!fields.some(key => Object.hasOwn(room, key))) return true;
  return fields.every(key => money(room[key])) && room.grossPaidAmount === room.originalPaymentAmount && room.refundedAmount > 0 && room.netPaidAmount === room.grossPaidAmount - room.refundedAmount && room.netPaidAmount === room.paidAmount;
}
function validDiscount(room) {
  const fields = ["originalRoomAmount", "discountAmount", "finalRoomAmount"];
  if (!fields.some(field => Object.hasOwn(room, field))) return true;
  return fields.every(field => money(room[field])) && room.discountAmount > 0 && room.originalRoomAmount - room.discountAmount === room.finalRoomAmount && room.finalRoomAmount === room.bookedAmount;
}
function validItem(item) {
  return typeof item?.id === "string" && uuid.test(item.id) && typeof item.serviceName === "string" && item.serviceName.trim() && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 10 && money(item.unitPrice) && money(item.totalAmount) && item.unitPrice * item.quantity === item.totalAmount;
}
function readSummary(response, bookingId) {
  const summary = fromApi(response?.data);
  const {
    currency,
    room,
    services,
    totals
  } = summary ?? {};
  if (typeof summary?.bookingId !== "string" || summary.bookingId.toLowerCase() !== bookingId.toLowerCase() || currency !== "VND" || !amounts(room) || !validReconciliation(room) || !validDiscount(room) || !money(room.bookedAmount) || !["PAID", "UNPAID", "NOT_DUE"].includes(room.status) || !amounts(services) || services.paidAmount !== 0 || !["UNPAID", "NOT_DUE"].includes(services.status) || !Array.isArray(services.items) || !services.items.every(validItem) || !amounts(totals)) {
    throw new ApiError(commerceI18n.t("commerce:ma61a9083d2"), {
      code: "INVALID_RESPONSE"
    });
  }
  return summary;
}
export function createBookingBillingHttpApi(request) {
  async function read(bookingId, staff = false) {
    const base = staff ? "/api/v1/payments/staff/bookings" : "/api/v1/payments/bookings";
    return readSummary(await request(`${base}/${encodeId(bookingId)}/summary`, {
      preserveEnvelope: true
    }), bookingId);
  }
  return {
    getOwn: id => read(id),
    getStaff: id => read(id, true)
  };
}

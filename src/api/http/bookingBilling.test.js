import { describe, expect, it, vi } from "vitest";
import { createBookingBillingHttpApi } from "./bookingBilling";

const booking = "50000000-0000-4000-8000-000000000001";
const order = "50000000-0000-4000-8000-000000000002";
const payload = {
  booking_id: booking, currency: "VND",
  room: { booked_amount: 100000, charged_amount: 100000, paid_amount: 100000, due_amount: 0, status: "PAID" },
  services: { items: [{ id: order, service_name: "Ăn sáng", quantity: 1, unit_price: 0, total_amount: 0 }],
    charged_amount: 0, paid_amount: 0, due_amount: 0, status: "NOT_DUE" },
  totals: { charged_amount: 100000, paid_amount: 100000, due_amount: 0 },
};

describe("booking billing API", () => {
  it("reads only the scoped summary endpoints and preserves zero-priced snapshot lines", async () => {
    const request = vi.fn().mockResolvedValue({ data: payload });
    const api = createBookingBillingHttpApi(request);
    expect((await api.getOwn(booking)).services.items[0].unitPrice).toBe(0);
    expect((await api.getStaff(booking)).room.paidAmount).toBe(100000);
    expect(request.mock.calls).toEqual([
      [`/api/v1/payments/bookings/${booking}/summary`, { preserveEnvelope: true }],
      [`/api/v1/payments/staff/bookings/${booking}/summary`, { preserveEnvelope: true }],
    ]);
  });

  it.each([
    { ...payload, booking_id: order },
    { ...payload, room: { ...payload.room, paid_amount: Number.MAX_SAFE_INTEGER + 1 } },
    { ...payload, totals: { ...payload.totals, due_amount: "0" } },
    { ...payload, services: { ...payload.services, paid_amount: 1 } },
    { ...payload, services: { ...payload.services, items: [{ ...payload.services.items[0], quantity: 11 }] } },
  ])("rejects malformed or mismatched financial data", async (data) => {
    const api = createBookingBillingHttpApi(vi.fn().mockResolvedValue({ data }));
    await expect(api.getOwn(booking)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});

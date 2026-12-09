import { describe, expect, it, vi } from "vitest";
import { createServiceOrdersHttpApi } from "./serviceOrders";

const bookingId = "11111111-1111-4111-8111-111111111111";
const serviceId = "22222222-2222-4222-8222-222222222222";
const id = "33333333-3333-4333-8333-333333333333";
const input = { bookingId, serviceId, quantity: 2, key: "test-order-key", expectedTotal: 0 };
const order = {
  id, booking_id: bookingId, service_id: serviceId, service_name: "Dịch vụ mẫu",
  quantity: 2, unit_price: 0, total_amount: 0, currency: "VND", status: "PLACED", created_at: "2026-12-06T12:00:00Z",
};

describe("service orders Booking API", () => {
  it("posts only the authorized fields and maps a price of zero", async () => {
    const request = vi.fn().mockResolvedValue({ data: order });
    const adapter = createServiceOrdersHttpApi(request);
    await expect(adapter.create(input)).resolves.toMatchObject({ id, bookingId, serviceId, unitPrice: 0, totalAmount: 0 });
    expect(request).toHaveBeenCalledWith("/api/v1/services/orders", {
      method: "POST", preserveEnvelope: true, headers: { "Idempotency-Key": input.key },
      body: { booking_id: bookingId, service_id: serviceId, quantity: 2 },
    });
    await expect(adapter.getOwn(id)).resolves.toMatchObject({ id });
    expect(request).toHaveBeenLastCalledWith(`/api/v1/services/orders/${id}`, { preserveEnvelope: true });
  });

  it.each([null, { ...order, total_amount: 1 }, { ...order, quantity: 3 },
    { ...order, booking_id: id }, { ...order, service_id: id }, { ...order, currency: "USD" },
    { ...order, unit_price: "0" }, { ...order, status: "COMPLETE" }])(
    "treats incompatible responses as unresolved", async (data) => {
      const adapter = createServiceOrdersHttpApi(vi.fn().mockResolvedValue({ data }));
      await expect(adapter.create(input)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    },
  );

  it("rejects a receipt for the wrong ID", async () => {
    const adapter = createServiceOrdersHttpApi(vi.fn().mockResolvedValue({ data: order }));
    await expect(adapter.getOwn(bookingId)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});

import { expect, it, vi } from "vitest";
import { createServiceOrdersHttpApi } from "./serviceOrders";

const id = "11111111-1111-4111-8111-111111111111";
const owner = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const row = {
  id, booking_id: "22222222-2222-4222-8222-222222222222", service_id: "33333333-3333-4333-8333-333333333333",
  service_name: "Bữa sáng", quantity: 1, unit_price: 100000, total_amount: 100000, currency: "VND",
  status: "CONFIRMED", created_at: "2026-12-06T12:00:00Z",
};
const event = { order_id: id, from_status: "PLACED", to_status: "CONFIRMED", from_version: 0,
  actor_user_id: owner, changed_at: "2026-12-06T12:01:00Z", reason: null };

it("reads progressing 003 receipts and bounds results for the own list", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: row })
    .mockResolvedValueOnce({ data: [row], meta: { page: 1, limit: 20, total: 1 } });
  const api = createServiceOrdersHttpApi(request);
  await expect(api.getOwn(id)).resolves.toMatchObject({ id, status: "CONFIRMED" });
  await expect(api.listOwn({ page: 1 })).resolves.toMatchObject({ data: [{ id, status: "CONFIRMED" }] });
  expect(request).toHaveBeenLastCalledWith("/api/v1/services/orders", { query: { page: 1 }, preserveEnvelope: true });
});

it("maps staff metadata/history and sends an exact transition request", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: { ...row, booking_code: "BK-4", user_id: owner, version: 1,
    allowed_transitions: ["IN_PROGRESS", "CANCELLED"], history: [event] } }).mockResolvedValueOnce({ data: event });
  const api = createServiceOrdersHttpApi(request);
  await expect(api.getStaff(id)).resolves.toMatchObject({ bookingCode: "BK-4", version: 1, history: [{ fromVersion: 0 }] });
  await expect(api.transition(id, { status: "CONFIRMED", version: 0, key: "transition-key" })).resolves.toMatchObject({ orderId: id });
  expect(request).toHaveBeenLastCalledWith(`/api/v1/services/orders/manage/${id}/transitions`, {
    method: "POST", preserveEnvelope: true, headers: { "Idempotency-Key": "transition-key" },
    body: { status: "CONFIRMED", expected_version: 0 },
  });
});

it("treats a malformed or mismatched transition as uncertain", async () => {
  const api = createServiceOrdersHttpApi(vi.fn().mockResolvedValue({ data: { ...event, from_version: 1 } }));
  await expect(api.transition(id, { status: "CONFIRMED", version: 0, key: "transition-key" }))
    .rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});

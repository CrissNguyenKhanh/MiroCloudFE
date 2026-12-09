import { expect, test, vi } from "vitest";
import { createPaymentsHttpApi } from "./payments";

const failed = { id: "p1", booking_id: "b1", status: "FAILED", amount: 500, provider: "MOCK", currency: "VND" };

test("distinguishes a valid empty GET from an ambiguous result or invalid POST envelope", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ result: null })
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: failed });
  const api = createPaymentsHttpApi(request);
  await expect(api.getForBooking("b1")).resolves.toBeNull();
  await expect(api.getForBooking("b1")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(api.create("b1", { idempotencyKey: "valid-key" })).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(api.create("b1", { idempotencyKey: "valid-key" })).resolves.toMatchObject({ status: "failed" });
  expect(request.mock.calls[3][1]).toMatchObject({
    method: "POST", body: { provider: "MOCK" }, headers: { "Idempotency-Key": "valid-key" },
  });
});

test.each([{ booking_id: "b2" }, { amount: true }, { amount: "500" }, { provider: "OTHER" }, { currency: "USD" }])(
  "keeps a payment result with incompatible fields unresolved (%o)", async (override) => {
    const api = createPaymentsHttpApi(vi.fn().mockResolvedValue({ data: { ...failed, ...override } }));
    await expect(api.getForBooking("b1")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    await expect(api.create("b1", { idempotencyKey: "valid-key" })).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  },
);

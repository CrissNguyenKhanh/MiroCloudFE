import { expect, test, vi } from "vitest";
import { createRefundHttpApi } from "./refunds";
import { createLoyaltyHttpApi } from "./loyalty";

const booking = "b0a320c4-83aa-4ca0-8916-9efc3bb7dd77";
const payment = "9c3e0170-2584-4e8b-aba3-4602afcb8062";
const refund = { id: "refund-id", booking_id: booking, payment_id: payment,
  status: "SUCCEEDED", provider: "MOCK", currency: "VND", amount: "9007199254740993",
  completed_at: "2026-12-06T16:00:00Z" };

test("refund request reuses the supplied intent and sends no amount", async () => {
  const request = vi.fn().mockResolvedValue({ data: refund });
  const api = createRefundHttpApi(request);
  const intent = { key:"stable-key", reason:"Synthetic", amount:"7" };
  await expect(api.create(payment,intent)).resolves.toMatchObject({ amount:"9007199254740993", paymentId:payment });
  await api.create(payment,intent);
  const options = { preserveEnvelope:true, method:"POST", headers:{ "Idempotency-Key":"stable-key" },
    body:{ reason:"Synthetic" } };
  expect(request.mock.calls).toEqual(Array(2).fill([`/api/v1/refunds/staff/payments/${payment}`,options]));
  await expect(api.getOwn(booking)).resolves.toMatchObject({ bookingId:booking });
  await expect(api.getOwn(payment)).rejects.toMatchObject({ code:"INVALID_RESPONSE" });
});

test("loyalty keeps signed reversal exact and rejects the wrong sign", async () => {
  const transaction = { id:payment, transaction_type:"REVERSAL", points_delta:"-9007199254740993",
    created_at:"2026-12-06T16:00:00Z" };
  const policy = { version:"ROOM_MOCK_V1", earn_rate_vnd:10000, effective_at:transaction.created_at };
  const data = { balance:"0", total_earned:"9007199254740993", meta:{ page:1,limit:20,total:"1" },
    policy, transactions:[transaction] };
  const request = vi.fn().mockResolvedValueOnce({ data }).mockResolvedValueOnce({
    data:{ ...data, transactions:[{ ...transaction, points_delta:"9007199254740993" }] },
  });
  const api = createLoyaltyHttpApi(request);
  await expect(api.getOwn({ page:1,limit:20 })).resolves.toMatchObject({
    transactions:[{ transactionType:"REVERSAL", pointsDelta:"-9007199254740993" }],
  });
  await expect(api.getOwn({ page:1,limit:20 })).rejects.toMatchObject({ code:"INVALID_RESPONSE" });
});

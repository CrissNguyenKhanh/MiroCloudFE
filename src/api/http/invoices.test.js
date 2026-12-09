import { expect, test, vi } from "vitest";
import { createInvoicesHttpApi } from "./invoices";
import { invoiceMoney } from "../../components/invoices/invoiceFormat";

const paymentId = "payment";
const document = { id:"invoice", invoice_number:"CS-MOCK-1", document_type:"ROOM_PAYMENT",
  payment_id:paymentId, booking_id:"booking", booking_code:"CI-1", currency:"VND", amount:"9007199254740993",
  issued_at:"2026-12-07T02:00:00Z", transaction_at:"2026-12-07T01:00:00Z" };

test("issue sends no financial fields and keeps the exact decimal amount", async () => {
  const request = vi.fn().mockResolvedValue(document);
  const api = createInvoicesHttpApi(request);
  const result = await api.issue(paymentId);
  expect(result.amount).toBe("9007199254740993");
  expect(invoiceMoney(result.amount)).toMatch("9.007.199.254.740.993");
  await api.issue(paymentId);
  expect(request.mock.calls).toEqual(Array(2).fill(["/api/v1/invoices/staff/payments/payment", { method:"POST",body:{} }]));
});

test("detail validation requires exact reconciliation and a matching invoice id", async () => {
  const data = { document, related:null, reconciliation:{
    original_amount:document.amount, refunded_amount:document.amount, net_collected_amount:"0",
  } };
  const request = vi.fn().mockResolvedValueOnce(data).mockResolvedValueOnce({
    ...data,reconciliation:{...data.reconciliation,net_collected_amount:"1"},
  });
  const api = createInvoicesHttpApi(request);
  await expect(api.ownDetail("invoice")).resolves.toMatchObject({ reconciliation:{netCollectedAmount:"0"} });
  await expect(api.staffDetail("invoice")).rejects.toMatchObject({ code:"INVALID_RESPONSE" });
});

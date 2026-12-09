import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
import { encodeId, fromApi } from "./mapping";
const base = "/api/v1/invoices";
const invalid = () => new ApiError(commerceI18n.t("commerce:mdef5b6bc7b"), {
  code: "INVALID_RESPONSE"
});
const integer = value => typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value);
function document(data) {
  if (!data || typeof data.id !== "string" || typeof data.invoiceNumber !== "string" || !["ROOM_PAYMENT", "REFUND_ADJUSTMENT"].includes(data.documentType) || data.currency !== "VND" || !integer(data.amount) || data.amount === "0" || typeof data.bookingCode !== "string" || typeof data.bookingId !== "string" || !Number.isFinite(Date.parse(data.transactionAt)) || !Number.isFinite(Date.parse(data.issuedAt))) throw invalid();
  return data;
}
function reconciliation(group) {
  const {
    originalAmount,
    refundedAmount,
    netCollectedAmount
  } = group ?? {};
  if (![originalAmount, refundedAmount, netCollectedAmount].every(integer) || BigInt(originalAmount) - BigInt(refundedAmount) !== BigInt(netCollectedAmount)) throw invalid();
}
function staffPayment(row) {
  if (typeof row?.paymentId !== "string" || typeof row.bookingCode !== "string" || !integer(row.amount) || !integer(row.refundedAmount) || typeof row.eligible !== "boolean" || !["PENDING", "FAILED", "SUCCEEDED"].includes(row.status)) throw invalid();
  if (row.invoice) document(row.invoice);
  if (row.adjustment) document(row.adjustment);
  return row;
}
export function createInvoicesHttpApi(request) {
  async function list(path, query, map) {
    const payload = fromApi(await request(path, {
      preserveEnvelope: true,
      query
    }));
    if (!Array.isArray(payload?.data) || payload.meta?.page !== query.page || typeof payload.meta?.hasMore !== "boolean") throw invalid();
    return {
      data: payload.data.map(map),
      meta: payload.meta
    };
  }
  async function detail(path, id) {
    const data = fromApi(await request(`${path}/${encodeId(id)}`));
    if (document(data?.document).id.toLowerCase() !== id.toLowerCase()) throw invalid();
    reconciliation(data.reconciliation);
    return data;
  }
  return {
    ownList: query => list(`${base}/me`, query, document),
    staffPayments: query => list(`${base}/staff/payments`, query, staffPayment),
    ownDetail: id => detail(`${base}/me`, id),
    staffDetail: id => detail(`${base}/staff`, id),
    async issue(paymentId) {
      const data = document(fromApi(await request(`${base}/staff/payments/${encodeId(paymentId)}`, {
        method: "POST",
        body: {}
      })));
      if (data.paymentId !== paymentId || data.documentType !== "ROOM_PAYMENT") throw invalid();
      return data;
    }
  };
}

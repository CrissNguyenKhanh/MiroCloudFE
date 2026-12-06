import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../../api";
import { ErrorState, LoadingState } from "../common/States";

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
export const refundMoney = (amount) => vnd.format(BigInt(amount));
export const refundDate = (value) => new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
}).format(new Date(value));

export default function RefundReceipt({ bookingId, revision }) {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState({ loading: true });

  useEffect(() => {
    let active = true;
    setResult({ loading: true });
    api.refunds.getOwn(bookingId).then(
      (refund) => { if (active) setResult({ refund }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [bookingId, revision, retry]);

  if (result.loading) return <LoadingState compact label="Đang kiểm tra khoản hoàn tiền…" />;
  if (result.error) return <ErrorState title="Không thể tải khoản hoàn tiền"
    message={result.error} onRetry={() => setRetry((attempt) => attempt + 1)} />;
  if (!result.refund) return null;

  return <section aria-label="Khoản hoàn tiền" className="payment-panel">
    <h2>Đã hoàn tiền MOCK</h2>
    <p>Đã hoàn toàn bộ {refundMoney(result.refund.amount)} vào {refundDate(result.refund.completedAt)}. Đây là giao dịch mô phỏng.</p>
  </section>;
}

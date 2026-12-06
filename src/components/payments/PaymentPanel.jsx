import { useEffect, useRef, useState } from "react";
import { CircleAlert, CreditCard, RefreshCcw, ShieldCheck } from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { createIdempotencyKey } from "../../utils/booking";
import { formatCurrency } from "../../utils/date";
import PaymentStatusBadge from "./PaymentStatusBadge";
import { paymentIntentSlot, readPaymentIntent, storePaymentIntent } from "./paymentIntentStorage";

const storageMessage = "Không thể lưu yêu cầu thanh toán trong phiên trình duyệt này.";
const uncertainMessage = "Chưa thể xác nhận kết quả. Hãy kiểm tra trạng thái trước khi gửi lại.";

export default function PaymentPanel({ booking, onPaymentChange, userId }) {
  const slot = paymentIntentSlot(userId, booking.id);
  return <ScopedPaymentPanel key={slot ?? booking.id} booking={booking} slot={slot}
    onPaymentChange={onPaymentChange} />;
}

function ScopedPaymentPanel({ booking, onPaymentChange, slot }) {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [reconciled, setReconciled] = useState(false);
  const [hasIntent, setHasIntent] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const intent = useRef(null);
  const canSubmit = useRef(false);
  const busy = useRef(false);
  const generation = useRef(0);
  const succeeded = useRef(booking.paymentStatus === "succeeded");
  const onChange = useRef(onPaymentChange);
  onChange.current = onPaymentChange;

  function setReady(value) {
    canSubmit.current = value;
    setReconciled(value);
  }

  function saveIntent(key) {
    storePaymentIntent(slot, key);
    intent.current = key;
    setHasIntent(key !== null);
  }

  function closeIntent() {
    if (!intent.current) return;
    try {
      saveIntent(null);
    } catch {
      setStorageFailed(true);
      setError(storageMessage);
    }
  }

  function showPayment(next, fromPost = false) {
    if (succeeded.current && next?.status !== "succeeded") return;
    if (next?.status === "succeeded") succeeded.current = true;
    setPayment(next);
    const paymentStatus = next?.status ?? "unpaid";
    if (paymentStatus === "succeeded" || (fromPost && paymentStatus === "failed")) closeIntent();
    onChange.current?.({
      paymentStatus,
      canCancel: paymentStatus === "succeeded" ? false : booking.canCancel,
    });
  }

  async function reconcile() {
    if (busy.current) return;
    busy.current = true;
    const request = ++generation.current;
    setLoading(true);
    setReady(false);
    setError("");
    try {
      const latest = await api.payments.getForBooking(booking.id);
      if (request !== generation.current) return;
      showPayment(latest);
      setReady(true);
    } catch (loadError) {
      if (request === generation.current) setError(getErrorMessage(loadError));
    } finally {
      if (request === generation.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    try {
      intent.current = readPaymentIntent(slot);
      setHasIntent(intent.current !== null);
    } catch {
      setStorageFailed(true);
    }
    reconcile();
    return () => {
      generation.current += 1;
      busy.current = false;
    };
  }, [slot, booking.id]);

  async function pay() {
    if (busy.current || !canSubmit.current || storageFailed
        || booking.status === "cancelled" || status === "succeeded"
        || (status === "pending" && !intent.current)) return;
    if (!intent.current) {
      try {
        saveIntent(createIdempotencyKey());
      } catch {
        setStorageFailed(true);
        setError(storageMessage);
        return;
      }
    }

    busy.current = true;
    const request = ++generation.current;
    setReady(false);
    setProcessing(true);
    setError("");
    try {
      const result = await api.payments.create(booking.id, { idempotencyKey: intent.current });
      if (request !== generation.current) return;
      showPayment(result, true);
      if (result.status === "failed") setReady(true);
    } catch (paymentError) {
      if (request !== generation.current) return;
      const unresolved = ["TIMEOUT", "NETWORK_ERROR", "INVALID_RESPONSE"].includes(paymentError?.code)
        || paymentError?.status >= 500;
      setError(unresolved ? uncertainMessage : getErrorMessage(paymentError));
    } finally {
      if (request === generation.current) {
        busy.current = false;
        setProcessing(false);
      }
    }
  }

  const latestStatus = succeeded.current ? "succeeded" : payment?.status ?? booking.paymentStatus ?? "unpaid";
  const uncertain = hasIntent && (latestStatus === "failed" || latestStatus === "unpaid");
  const status = uncertain ? "uncertain" : latestStatus;
  const paid = status === "succeeded";
  const pending = status === "pending";
  const cancelled = booking.status === "cancelled";
  const amount = payment?.amount ?? booking.totalPrice;

  return (
    <section className="payment-panel" aria-labelledby="payment-panel-title">
      <div className="payment-panel__heading">
        <span className="payment-panel__icon"><CreditCard /></span>
        <div>
          <span className="eyebrow">Thanh toán mô phỏng</span>
          <h2 id="payment-panel-title">{cancelled && paid ? "Thanh toán gốc" : "Xác nhận thanh toán booking"}</h2>
        </div>
        <PaymentStatusBadge status={status} />
      </div>
      <div className="payment-panel__summary">
        <span><small>Số tiền từ backend</small><strong>{formatCurrency(amount)}</strong></span>
        <span><small>Nhà cung cấp</small><strong>{payment?.provider ?? "MOCK"}</strong></span>
        <span><small>Loại giao dịch</small><strong>Mô phỏng, không thu tiền thật</strong></span>
      </div>

      {loading && <p className="inline-notice">Đang đối chiếu trạng thái thanh toán…</p>}
      {(error || storageFailed) && <p className="inline-notice inline-notice--warning" role="alert"><CircleAlert /> {error || storageMessage}</p>}
      {paid && <p className="inline-notice inline-notice--success"><ShieldCheck /> {cancelled ? "Thanh toán MOCK gốc đã thành công." : "Backend đã xác nhận thanh toán MOCK thành công. Booking đã thanh toán cần nhân viên xử lý hoàn tiền."}</p>}
      {status === "failed" && <p className="inline-notice inline-notice--warning">Lần mô phỏng trước thất bại{payment?.failureReason ? `: ${payment.failureReason}` : "."} Bạn có thể thử lại bằng một yêu cầu mới.</p>}
      {cancelled && <p className="inline-notice inline-notice--warning">Booking đã hủy nên không thể thanh toán.</p>}

      <div className="payment-panel__actions">
        {!paid && (!pending || hasIntent) && !cancelled && (
          <button className="button button--copper" type="button" onClick={pay} disabled={processing || loading || !reconciled || storageFailed}>
            <CreditCard size={18} />
            {processing ? "Đang gửi yêu cầu…" : hasIntent ? "Gửi lại cùng yêu cầu" : status === "failed" ? "Thử lại thanh toán" : "Thanh toán mô phỏng"}
          </button>
        )}
        {!cancelled && (
          <button className="button button--outline" type="button" onClick={() => reconcile()} disabled={processing || loading}>
            <RefreshCcw size={17} /> Kiểm tra trạng thái
          </button>
        )}
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { refundDate, refundMoney } from "../components/payments/RefundReceipt";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import "./refunds.css";

const roles = ["RECEPTIONIST", "MANAGER", "ADMIN"];
const blockers = {
  PAYMENT_NOT_REFUNDABLE: "Chỉ hoàn giao dịch MOCK đã thanh toán.",
  BOOKING_NOT_CONFIRMED: "Booking không ở trạng thái có thể hủy.",
  STAY_EXISTS: "Booking đã có hồ sơ nhận hoặc trả phòng.",
  CANCELLATION_WINDOW_PASSED: "Đã qua thời hạn hủy trước 24 giờ.",
  SERVICE_ORDER_EXISTS: "Booking còn đơn dịch vụ cần xử lý.",
};
const statusLabels = { SUCCEEDED: "Đã thanh toán", PENDING: "Đang xử lý", FAILED: "Thất bại" };

function loadIntent(storageKey) {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey));
    return value?.key && value.paymentId && value.bookingId && value.reason ? value : null;
  } catch {
    return null;
  }
}

function ConfirmRefund({ payment, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const dialog = useDialogAccessibility({ onClose });
  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal admin-modal--small"
      role="dialog" aria-modal="true" aria-labelledby="refund-confirm-title">
      <h2 id="refund-confirm-title">Xác nhận hoàn tiền MOCK</h2>
      <p>Hoàn toàn bộ <strong>{refundMoney(payment.amount)}</strong> và hủy booking {payment.bookingCode}.</p>
      <form onSubmit={(event) => { event.preventDefault(); onConfirm(payment, reason.trim()); }}>
        <label className="refund-field">
          Lý do hoàn tiền
          <textarea aria-describedby="refund-reason-help" required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        <p id="refund-reason-help">Chỉ ghi lý do nghiệp vụ.</p>
        <div className="refund-actions">
          <button className="button button--outline" type="button" onClick={onClose}>Quay lại</button>
          <button className="button button--copper" type="submit" disabled={!reason.trim()}>Hoàn tiền và hủy booking</button>
        </div>
      </form>
    </section>
  </div>;
}

function RefundWorkspace({ user, role, bookingId }) {
  const storageKey = `cloudstay:refund-intent:${user.id}`;
  const [pending, setPending] = useState(() => loadIntent(storageKey));
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("ALL");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ loading: true });
  const [busy, setBusy] = useState(false);
  const [operation, setOperation] = useState(null);
  const lock = useRef(false);
  const manage = ["MANAGER", "ADMIN"].includes(role);

  useEffect(() => {
    let active = true;
    setResult({ loading: true });
    api.refunds.list({ page, filter, booking_id: bookingId }).then(
      (list) => { if (active) setResult({ list }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [page, filter, bookingId, revision]);

  const refresh = () => setRevision((current) => current + 1);
  const clearIntent = () => {
    sessionStorage.removeItem(storageKey);
    setPending(null);
  };

  async function resolveIntent(intent, reconcile = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setOperation(null);
    try {
      let refund;
      if (reconcile) {
        const { data } = await api.refunds.list({ page: 1, filter: "REFUNDED", booking_id: intent.bookingId });
        refund = data.find((row) => row.paymentId === intent.paymentId)?.refund;
        if (!refund) {
          setOperation({ error: "Chưa có kết quả hoàn tiền đã ghi nhận. Có thể gửi lại cùng yêu cầu." });
          return;
        }
      } else {
        refund = await api.refunds.create(intent.paymentId, intent);
      }
      clearIntent();
      setOperation({ refund });
      refresh();
    } catch (error) {
      if (["REFUND_NOT_ELIGIBLE", "PAYMENT_NOT_FOUND", "IDEMPOTENCY_KEY_REUSED"].includes(error.code)) {
        clearIntent();
        refresh();
      }
      setOperation({ error: getErrorMessage(error) });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function confirm(payment, reason) {
    if (!manage || pending || lock.current || !reason) return;
    const intent = { key: crypto.randomUUID(), paymentId: payment.paymentId, bookingId: payment.bookingId, reason };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(intent));
    } catch {
      setSelected(null);
      setOperation({ error: "Trình duyệt không lưu được yêu cầu hoàn tiền để gửi lại an toàn." });
      return;
    }
    setPending(intent);
    setSelected(null);
    void resolveIntent(intent);
  }

  return <section className="section"><div className="container service-management refund-workspace">
    <h1>Hoàn tiền MOCK</h1>
    <p>Tra cứu giao dịch thanh toán tiền phòng và lịch sử hoàn tiền mô phỏng.</p>
    {bookingId && <Link className="text-link" to="/payments/refunds">Xem mọi giao dịch</Link>}
    {operation?.refund && <p role="status" className="inline-notice inline-notice--success">
      Đã hoàn tiền MOCK {refundMoney(operation.refund.amount)}.
    </p>}
    {operation?.error && <p role="alert" className="inline-notice inline-notice--warning">{operation.error}</p>}
    {manage && pending && <div className="inline-notice refund-actions">
      <p>{busy ? "Đang xử lý yêu cầu hoàn tiền…" : "Còn yêu cầu hoàn tiền cần đối chiếu."}</p>
      <button className="button button--outline" type="button" disabled={busy}
        onClick={() => resolveIntent(pending, true)}>Kiểm tra kết quả</button>
      <button className="button button--outline" type="button" disabled={busy}
        onClick={() => resolveIntent(pending)}>Gửi lại cùng yêu cầu</button>
    </div>}
    <label className="refund-field">
      Lọc giao dịch
      <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
        <option value="ALL">Tất cả thanh toán</option>
        <option value="ELIGIBLE">Đủ điều kiện hoàn</option>
        <option value="REFUNDED">Đã hoàn</option>
      </select>
    </label>
    {result.loading && <LoadingState compact label="Đang tải giao dịch…" />}
    {result.error && <ErrorState title="Không thể tải giao dịch" message={result.error} onRetry={refresh} />}
    {result.list?.data.length === 0 && <EmptyState title="Không có giao dịch phù hợp" />}
    {result.list?.data.map((row) => <article key={row.paymentId} className="service-management__card payment-panel">
      <h2>Booking {row.bookingCode}</h2>
      <dl className="refund-facts">
        <div><dt>Thanh toán gốc</dt><dd>{refundMoney(row.amount)} · {statusLabels[row.paymentStatus]}</dd></div>
        <div><dt>Booking</dt><dd>{row.bookingStatus === "CANCELLED" ? "Đã hủy" : "Đã xác nhận"}</dd></div>
        <div><dt>Mã giao dịch</dt><dd>{row.providerTransactionId ?? row.paymentId}</dd></div>
        <div><dt>Thời gian ghi nhận</dt><dd>{refundDate(row.paidAt ?? row.createdAt)}</dd></div>
      </dl>
      {row.refund ? <section className="refund-facts" aria-label="Lịch sử hoàn tiền">
        <p><strong>Đã hoàn tiền MOCK</strong> · {refundMoney(row.refund.amount)} · {refundDate(row.refund.completedAt)}</p>
        {row.refund.reason && <p>Lý do {row.refund.reason}</p>}
        {row.refund.actorId && <p>Người thực hiện {row.refund.actorId}</p>}
        <p>Mã hoàn tiền {row.refund.id}</p>
      </section> : <p>{row.eligibility.eligible ? "Đủ điều kiện hoàn tiền toàn phần." : blockers[row.eligibility.blocker]}</p>}
      {manage && row.eligibility.eligible && <button className="button button--copper" type="button"
        disabled={Boolean(pending) || busy} onClick={() => setSelected(row)}>Hoàn tiền</button>}
      {api.invoices && <Link className="text-link" to={`/invoices/staff?q=${encodeURIComponent(row.paymentId)}`}>Tra cứu chứng từ</Link>}
      <Link className="text-link" to={`/services/manage/billing/${row.bookingId}`}>Xem tổng kết chi phí</Link>
    </article>)}
    {result.list && (page > 1 || result.list.meta.hasMore) && <nav aria-label="Phân trang giao dịch" className="pagination">
      <button className="button button--outline" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page}</span>
      <button className="button button--outline" type="button" disabled={!result.list.meta.hasMore} onClick={() => setPage(page + 1)}>Trang sau</button>
    </nav>}
    {selected && <ConfirmRefund payment={selected} onClose={() => setSelected(null)} onConfirm={confirm} />}
  </div></section>;
}

export default function RefundsPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const bookingId = params.get("booking_id") ?? undefined;
  const role = String(user?.role ?? "").trim().toUpperCase();
  if (!roles.includes(role)) return <ErrorState title="Không có quyền xem giao dịch hoàn tiền" />;
  if (!api.refunds) return <ErrorState message="Cần kết nối Booking Service để xem giao dịch hoàn tiền." />;
  return <RefundWorkspace key={JSON.stringify([user.id, bookingId])} user={user} role={role} bookingId={bookingId} />;
}

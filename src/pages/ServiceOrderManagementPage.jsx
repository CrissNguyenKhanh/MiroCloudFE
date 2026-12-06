import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import { canManageOrders, orderStatusLabels } from "../components/services/orderManagement";
import ServiceOrderList from "../components/services/ServiceOrderList";
import ServiceOrderStatus from "../components/services/ServiceOrderStatus";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { createIdempotencyKey } from "../utils/booking";
import { formatCurrency, formatDateVN } from "../utils/date";
import "./serviceOrderManagement.css";

const actionLabels = { CONFIRMED: "Tiếp nhận", IN_PROGRESS: "Bắt đầu xử lý", COMPLETED: "Hoàn thành", CANCELLED: "Hủy đơn" };

function ActionDialog({ order, status, close, reload }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const saved = useRef(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const [pending, setPending] = useState(false);
  const dialog = useDialogAccessibility({ onClose: close, closeDisabled: saving || pending });

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy.current || (status === "CANCELLED" && reason.trim().length < 3) || error?.status === 409) return;
    const intent = saved.current ?? {
      key: createIdempotencyKey(), status, version: order.version,
      ...(status === "CANCELLED" ? { reason: reason.trim() } : {}),
    };
    saved.current = intent;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      await api.serviceOrders.transition(order.id, intent);
      if (mounted.current) reload();
    } catch (failure) {
      if (mounted.current) {
        setError(failure);
        setPending(!failure?.status || failure.status >= 500 || failure.status === 408 || failure.status === 429);
      }
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal admin-modal--small" role="dialog" aria-modal="true" aria-labelledby="service-action-title">
      <div className="admin-modal__header"><h2 id="service-action-title">Xác nhận {actionLabels[status].toLowerCase()}</h2></div>
      <form className="stack-form" onSubmit={submit}>
        <p>{order.serviceName} · {order.bookingCode}</p>
        {status === "CANCELLED" && <label>Lý do hủy<textarea required minLength={3} maxLength={300}
          value={reason} disabled={saving || pending || Boolean(saved.current)} onChange={(event) => setReason(event.target.value)} /></label>}
        {error && <p role="alert">{getErrorMessage(error)}</p>}
        <div className="admin-modal__actions">
          {error?.status === 409 ? <button type="button" className="button button--outline" onClick={reload}>Tải lại đơn</button>
            : <>
              <button type="button" className="button button--ghost" disabled={saving || pending} onClick={close}>Quay lại</button>
              <button type="submit" className="button button--navy" disabled={saving}>
                {saving ? "Đang gửi…" : pending ? "Gửi lại cùng yêu cầu" : "Xác nhận"}
              </button>
            </>}
        </div>
      </form>
    </section>
  </div>;
}

function StaffDetail({ id }) {
  const [attempt, setAttempt] = useState(0);
  const [action, setAction] = useState(null);
  const [result, setResult] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    api.serviceOrders.getStaff(id).then(
      (order) => { if (active) setResult({ order }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [id, attempt]);
  function reload() {
    setAction(null);
    setResult({ loading: true });
    setAttempt((value) => value + 1);
  }

  if (result.loading) return <LoadingState label="Đang tải đơn dịch vụ…" />;
  if (result.error) return <ErrorState message={result.error} onRetry={reload} />;
  const { order } = result;

  return <div className="admin-page service-management__detail">
    <Link className="text-link" to="/services/manage">Về danh sách đơn</Link>
    <h1>{order.serviceName}</h1>
    <ServiceOrderStatus status={order.status} />
    <dl className="service-order__receipt">
      <div><dt>Mã đơn</dt><dd>{order.id}</dd></div>
      <div><dt>Booking</dt><dd>{order.bookingCode} · {order.bookingStatus}</dd></div>
      <div><dt>Ngày lưu trú</dt><dd>{formatDateVN(order.checkInDate)} – {formatDateVN(order.checkOutDate)}</dd></div>
      <div><dt>Mã khách</dt><dd>{order.userId}</dd></div>
      <div><dt>Số lượng</dt><dd>{order.quantity}</dd></div>
      <div><dt>Đơn giá</dt><dd>{formatCurrency(order.unitPrice)}</dd></div>
      <div><dt>Tổng</dt><dd>{formatCurrency(order.totalAmount)}</dd></div>
    </dl>
    <div className="service-management__actions">{order.allowedTransitions.map((next) =>
      <button key={next} type="button" className="button button--outline" onClick={() => setAction(next)}>
        {actionLabels[next]}
      </button>)}</div>
    {api.bookingBilling && <p><Link className="text-link" to={`/services/manage/billing/${order.bookingId}`}>Xem tổng kết chi phí</Link></p>}
    <h2>Lịch sử xử lý</h2>
    {order.history.length ? <ol className="service-management__history">{order.history.map((event) => <li key={event.fromVersion}>
      <ServiceOrderStatus status={event.fromStatus} /> → <ServiceOrderStatus status={event.toStatus} />
      <time dateTime={event.changedAt}>{new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
      }).format(new Date(event.changedAt))}</time>
      <span>Người xử lý {event.actorUserId}</span>{event.reason && <span>Lý do {event.reason}</span>}
    </li>)}</ol> : <p>Chưa có thay đổi trạng thái.</p>}
    {action && <ActionDialog order={order} status={action} close={() => setAction(null)} reload={reload} />}
  </div>;
}

export default function ServiceOrderManagementPage() {
  const { id } = useParams();
  const { user } = useAuth();
  return <section className="section"><div className="container service-management">
    {!canManageOrders(user?.role)
      ? <ErrorState title="Không có quyền" message="Tài khoản này không có quyền xử lý đơn dịch vụ." />
      : !api.serviceOrders
        ? <ErrorState message="Cần kết nối Booking Service để quản lý đơn." />
        : id ? <StaffDetail key={JSON.stringify([user.id, id])} id={id} /> : <ServiceOrderList key={user.id} staff />}
  </div></section>;
}

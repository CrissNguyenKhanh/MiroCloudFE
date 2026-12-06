import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import { useAuth } from "../contexts/AuthContext";
import ServiceOrderStatus from "../components/services/ServiceOrderStatus";
import { formatCurrency } from "../utils/date";
import "./serviceOrdering.css";

function Receipt({ orderId, userId }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading: true });
  const { state } = useLocation();

  useEffect(() => {
    let active = true;
    api.serviceOrders.getOwn(orderId).then(
      (order) => { if (active) setResult({ order }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [orderId, attempt]);

  if (result.loading) return <LoadingState label="Đang tải xác nhận dịch vụ…" />;
  if (result.error) return (
    <ErrorState message={result.error} onRetry={() => {
      setResult({ loading: true });
      setAttempt((value) => value + 1);
    }} />
  );
  const { order } = result;
  return (
    <div className="service-order__form">
      <h1>Đã đặt dịch vụ</h1>
      {order.status && <ServiceOrderStatus status={order.status} />}
      {state?.priceChanged && state.userId === userId && state.orderId === order.id &&
        <p role="status" className="inline-notice">Giá đã cập nhật lúc đặt. Tổng thực tế hiển thị bên dưới.</p>}
      <dl className="service-order__receipt">
        <div><dt>Dịch vụ</dt><dd>{order.serviceName}</dd></div>
        <div><dt>Mã đơn</dt><dd>{order.id}</dd></div>
        <div><dt>Mã định danh booking</dt><dd>{order.bookingId}</dd></div>
        <div><dt>Số lượng</dt><dd>{order.quantity}</dd></div>
        <div><dt>Đơn giá</dt><dd>{formatCurrency(order.unitPrice)}</dd></div>
        <div><dt>Tổng</dt><dd>{formatCurrency(order.totalAmount)}</dd></div>
      </dl>
    </div>
  );
}

export default function ServiceOrderResultPage() {
  const { orderId } = useParams();
  const { user } = useAuth();
  return (
    <section className="section service-order">
      <div className="container">
        <Link className="text-link" to="/services">Về danh mục dịch vụ</Link>
        {api.serviceOrders && user?.id
          ? <Receipt key={JSON.stringify([user.id, orderId])} orderId={orderId} userId={user.id} />
          : <ErrorState message="Kết nối Booking Service để xem xác nhận." />}
      </div>
    </section>
  );
}

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { orderIntentSlot, readOrderIntent, writeOrderIntent } from "../components/services/serviceOrderIntent";
import { useAuth } from "../contexts/AuthContext";
import { createIdempotencyKey } from "../utils/booking";
import { formatCurrency, formatDateVN } from "../utils/date";
import { eligibleBookings } from "./orderEligibility";
import "./serviceOrdering.css";

const pageSize = 20;
const afterOrderLookupErrors = new Set([
  "BOOKING_NOT_FOUND", "BOOKING_NOT_ELIGIBLE", "SERVICE_NOT_FOUND", "SERVICE_UNAVAILABLE", "IDEMPOTENCY_KEY_REUSED",
]);
const preOrderErrors = new Set(["VALIDATION_ERROR", "FORBIDDEN", "ACCOUNT_LOCKED"]);
const storageError = "Không thể lưu yêu cầu trong phiên trình duyệt này.";

function loadSavedIntent(slot, serviceId) {
  try {
    return { intent: readOrderIntent(slot, serviceId) };
  } catch {
    return { error: storageError };
  }
}

function OrderRequest({ serviceId, userId }) {
  const slot = orderIntentSlot(userId, serviceId);
  const [saved, setSaved] = useState(() => loadSavedIntent(slot, serviceId));
  const [catalog, setCatalog] = useState(null);
  const [choices, setChoices] = useState([]);
  const [bookingId, setBookingId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [review, setReview] = useState(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const current = useRef(true);
  const navigate = useNavigate();

  useLayoutEffect(() => {
    current.current = true;
    return () => { current.current = false; };
  }, []);

  const hasIntent = Boolean(saved.intent);
  useEffect(() => {
    if (hasIntent) return undefined;
    let active = true;
    const browseBookings = api.bookings.mine({ status: "CONFIRMED", when: "upcoming", page, limit: pageSize });
    const lookupCatalog = page === 1 ? api.serviceCatalog.list() : Promise.resolve(null);
    Promise.all([lookupCatalog, browseBookings]).then(([items, result]) => {
      if (!active) return;
      if (items) setCatalog(items.find((item) => item.id.toLowerCase() === serviceId) ?? false);
      setChoices((previous) => {
        const next = eligibleBookings(result.data);
        return page === 1 ? next : [...previous, ...next.filter((option) => !previous.some(({ id }) => id === option.id))];
      });
      setMore(Number.isFinite(result.meta?.total) && page * pageSize < result.meta.total);
    }).catch(() => {
      if (active) setLoadError("Không thể tải thông tin dịch vụ hoặc booking.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [hasIntent, loadVersion, page, serviceId]);

  function prepareReview(event) {
    event.preventDefault();
    const count = Number(quantity);
    if (catalog?.availabilityStatus !== "AVAILABLE" || !choices.some(({ id }) => id === bookingId) ||
        !Number.isInteger(count) || count < 1 || count > 10) return;
    setError("");
    setReview({ bookingId, serviceId, quantity: count, expectedTotal: catalog.priceAmount * count });
  }

  async function submitOrder() {
    if (busy.current || saved.error || (!saved.intent && !review)) return;
    const intent = saved.intent ?? { ...review, key: createIdempotencyKey() };
    try {
      writeOrderIntent(slot, intent);
    } catch {
      setError(storageError);
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError("");
    try {
      const order = await api.serviceOrders.create(intent);
      if (!current.current) return;
      try { writeOrderIntent(slot, null); } catch { /* The retained key can safely replay this order. */ }
      navigate(`/services/orders/${order.id}`, {
        replace: true, state: { priceChanged: intent.expectedTotal !== order.totalAmount, userId, orderId: order.id },
      });
    } catch (failure) {
      if (!current.current) return;
      const confirmedFailure = afterOrderLookupErrors.has(failure?.code) ||
        (!saved.intent && preOrderErrors.has(failure?.code));
      if (confirmedFailure && failure.status >= 400 && failure.status < 500) {
        try {
          writeOrderIntent(slot, null);
          setSaved({ intent: null });
        } catch {
          setSaved({ intent, error: storageError });
        }
        setReview(null);
        if (["BOOKING_NOT_FOUND", "BOOKING_NOT_ELIGIBLE", "SERVICE_NOT_FOUND", "SERVICE_UNAVAILABLE"].includes(failure.code)) {
          setPage(1);
          setBookingId("");
          setLoading(true);
          setLoadVersion((value) => value + 1);
        }
        setError(getErrorMessage(failure));
      } else {
        setSaved({ intent });
        setError(failure?.status === 401 || failure?.status === 403
          ? getErrorMessage(failure)
          : "Chưa xác nhận được đơn. Bạn có thể gửi lại cùng yêu cầu.");
      }
    } finally {
      if (current.current) {
        busy.current = false;
        setSubmitting(false);
      }
    }
  }

  function loadBookings(nextPage) {
    setLoadError("");
    setLoading(true);
    setPage(nextPage);
    setLoadVersion((value) => value + 1);
  }

  return (
    <section className="section service-order">
      <div className="container">
        <Link className="text-link" to="/services">Về danh mục dịch vụ</Link>
        <h1>{catalog ? `Đặt ${catalog.name}` : "Đặt dịch vụ"}</h1>
        {saved.error && <ErrorState message={saved.error} />}
        {error && <p role="alert" className="inline-notice inline-notice--warning">{error}</p>}
        {saved.intent && !saved.error && (
          <div className="service-order__form">
            <p>Một yêu cầu chưa được xác nhận. Có thể kiểm tra bằng cách gửi lại yêu cầu đã lưu.</p>
            <button className="button button--copper" type="button" onClick={submitOrder} disabled={submitting}>
              {submitting ? "Đang gửi…" : "Gửi lại cùng yêu cầu"}
            </button>
          </div>
        )}
        {!saved.intent && !saved.error && (
          <>
            {loading && <LoadingState label="Đang tải thông tin đặt dịch vụ…" />}
            {loadError && <ErrorState message={loadError} onRetry={() => loadBookings(page)} />}
            {!loading && !loadError && catalog && catalog.availabilityStatus === "AVAILABLE" && (
              choices.length ? (
                review ? (
                  <div className="service-order__form">
                    <h2>Xác nhận đặt dịch vụ</h2>
                    <p>Booking {choices.find(({ id }) => id === review.bookingId)?.code} · Số lượng {review.quantity}</p>
                    <p>Tổng dự kiến <strong>{formatCurrency(review.expectedTotal)}</strong></p>
                    <p>Đơn ghi nhận giá hiện hành khi xác nhận.</p>
                    <div className="service-order__actions">
                      <button className="button button--outline" type="button" onClick={() => setReview(null)} disabled={submitting}>Chỉnh lựa chọn</button>
                      <button className="button button--copper" type="button" onClick={submitOrder} disabled={submitting}>
                        {submitting ? "Đang gửi…" : "Xác nhận đặt"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form className="service-order__form" onSubmit={prepareReview}>
                    <label>Booking
                      <select value={bookingId} onChange={(event) => setBookingId(event.target.value)} required>
                        <option value="">Chọn booking</option>
                        {choices.map((booking) => (
                          <option value={booking.id} key={booking.id}>{booking.code} · Trả phòng {formatDateVN(booking.checkOutDate)}</option>
                        ))}
                      </select>
                    </label>
                    <label>Số lượng
                      <input type="number" min="1" max="10" step="1" required value={quantity}
                        onChange={(event) => setQuantity(event.target.value)} />
                    </label>
                    <p>Đơn giá {formatCurrency(catalog.priceAmount)}</p>
                    {Number.isInteger(Number(quantity)) && Number(quantity) >= 1 && Number(quantity) <= 10 &&
                      <p>Tổng dự kiến <strong>{formatCurrency(catalog.priceAmount * Number(quantity))}</strong></p>}
                    <button className="button button--navy" type="submit">Tiếp tục xác nhận</button>
                  </form>
                )
              ) : <EmptyState title="Chưa có booking đủ điều kiện trên trang đã tải" />
            )}
            {!loading && !loadError && (catalog === false || catalog?.availabilityStatus === "UNAVAILABLE") &&
              <EmptyState title="Dịch vụ hiện không khả dụng" />}
            {more && !review && !loading && !loadError && catalog?.availabilityStatus === "AVAILABLE" &&
              <button className="button button--outline" type="button" onClick={() => loadBookings(page + 1)}>Tải thêm booking</button>}
          </>
        )}
      </div>
    </section>
  );
}

export default function ServiceOrderPage() {
  const { serviceId } = useParams();
  const { user } = useAuth();
  if (!api.serviceOrders || !api.serviceCatalog || !user?.id) return (
    <div className="page-state-wrap"><ErrorState message="Kết nối Booking Service để đặt dịch vụ." /></div>
  );
  return <OrderRequest key={JSON.stringify([user.id, serviceId])} userId={user.id} serviceId={serviceId.toLowerCase()} />;
}

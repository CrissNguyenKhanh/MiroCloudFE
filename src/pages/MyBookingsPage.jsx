import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleX,
  Hotel,
  Search,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { getErrorMessage } from "../api/errors";
import { getApiSession } from "../api/session";
import StatusBadge from "../components/common/StatusBadge";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/common/States";
import BookingReviewPanel from "../components/reviews/BookingReviewPanel";
import ReviewFormModal from "../components/reviews/ReviewFormModal";
import PaymentStatusBadge from "../components/payments/PaymentStatusBadge";
import RoomVisual from "../components/rooms/RoomVisual";
import { useToast } from "../contexts/ToastContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { formatCurrency, formatDateVN, todayISO } from "../utils/date";
import { isReviewableBooking } from "../utils/review";

const PAGE_SIZE = 10;
const tabs = [
  { value: "all", label: "Tất cả", filters: {} },
  {
    value: "upcoming",
    label: "Sắp tới",
    filters: { status: "confirmed", when: "upcoming" },
  },
  { value: "past", label: "Đã qua (mọi trạng thái)", filters: { when: "past" } },
  { value: "cancelled", label: "Đã hủy", filters: { status: "cancelled" } },
];

export default function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawFilter = searchParams.get("filter") ?? "all";
  const activeTab = tabs.some((tab) => tab.value === rawFilter) ? rawFilter : "all";
  const rawPage = Number(searchParams.get("page") ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [cancelId, setCancelId] = useState(null);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reviewsByBooking, setReviewsByBooking] = useState({});
  const [reviewsAvailable, setReviewsAvailable] = useState(true);
  const [reviewModal, setReviewModal] = useState(null);
  const [deleteReviewId, setDeleteReviewId] = useState(null);
  const [deletingReview, setDeletingReview] = useState(false);
  const [stayRequestBooking, setStayRequestBooking] = useState(null);
  const [stayRequestForm, setStayRequestForm] = useState({ category: "OTHER", title: "", notes: "" });
  const [stayRequests, setStayRequests] = useState([]);
  const [stayRequestBusy, setStayRequestBusy] = useState(false);
  const stayRequestGenerationRef = useRef(0);
  const closeStayRequest = () => { stayRequestGenerationRef.current += 1; setStayRequestBooking(null); setStayRequests([]); };
  const stayRequestDialogRef = useDialogAccessibility({ open: Boolean(stayRequestBooking), onClose: closeStayRequest, closeDisabled: stayRequestBusy });
  const requestIdRef = useRef(0);
  const { showToast } = useToast();

  useEffect(() => {
    if (rawFilter !== activeTab || String(page) !== (searchParams.get("page") ?? "1")) {
      const next = new URLSearchParams(searchParams);
      if (activeTab === "all") next.delete("filter");
      else next.set("filter", activeTab);
      if (page === 1) next.delete("page");
      else next.set("page", String(page));
      setSearchParams(next, { replace: true });
    }
  }, [activeTab, page, rawFilter, searchParams, setSearchParams]);

  const updateListUrl = (nextFilter = activeTab, nextPage = page) => {
    const next = new URLSearchParams(searchParams);
    if (nextFilter === "all") next.delete("filter");
    else next.set("filter", nextFilter);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setSearchParams(next);
  };

  const loadBookings = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const tab = tabs.find((item) => item.value === activeTab) ?? tabs[0];
    setStatus("loading");
    setError("");
    try {
      const result = await api.bookings.mine({
        ...tab.filters,
        page,
        limit: PAGE_SIZE,
      });
      if (requestId !== requestIdRef.current) return;
      let reviewMap = {};
      let reviewLookupFailed = false;
      if (result.data.some((booking) => isReviewableBooking(booking))) {
        const candidates = result.data.filter((booking) =>
          isReviewableBooking(booking),
        );
        const settled = await Promise.allSettled(
          candidates.map((booking) => api.reviews.getForBooking(booking.id)),
        );
        settled.forEach((lookup, index) => {
          if (lookup.status === "fulfilled") {
            reviewMap[candidates[index].id] = lookup.value;
          } else if (lookup.reason?.code !== "REVIEW_NOT_FOUND") {
            reviewLookupFailed = true;
          }
        });
        if (requestId !== requestIdRef.current) return;
      }
      setBookings(result.data);
      setMeta(result.meta);
      setReviewsByBooking(reviewMap);
      setReviewsAvailable(!reviewLookupFailed);
      setStatus("success");
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      setError(getErrorMessage(loadError));
      setStatus("error");
    }
  }, [activeTab, page]);

  useEffect(() => {
    loadBookings();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadBookings]);

  const chooseTab = (value) => {
    updateListUrl(value, 1);
    setCancelId(null);
    setReason("");
    setDeleteReviewId(null);
  };

  const openStayRequest = async (booking) => {
    const generation = ++stayRequestGenerationRef.current;
    setStayRequestBooking(booking);
    setStayRequests([]);
    setStayRequestForm({ category: "OTHER", title: "", notes: "" });
    try { const result = await api.bookings.getStayRequests(booking.id); if (generation === stayRequestGenerationRef.current) setStayRequests(result); }
    catch (requestError) { if (generation === stayRequestGenerationRef.current) showToast(getErrorMessage(requestError), "error"); }
  };

  const submitStayRequest = async (event) => {
    event.preventDefault();
    if (!stayRequestBooking || stayRequestBusy) return;
    setStayRequestBusy(true);
    try {
      const created = await api.bookings.createStayRequest(stayRequestBooking.id, stayRequestForm);
      setStayRequests((current) => [created, ...current]);
      setStayRequestForm({ category: "OTHER", title: "", notes: "" });
      showToast("Đã gửi yêu cầu đến bộ phận vận hành.");
    } catch (requestError) { showToast(getErrorMessage(requestError), "error"); }
    finally { setStayRequestBusy(false); }
  };

  const submitReview = async (values) => {
    const { booking, review } = reviewModal;
    try {
      const saved = review
        ? await api.reviews.update(review.id, values)
        : await api.reviews.create(booking.id, values);
      setReviewsByBooking((current) => ({ ...current, [booking.id]: saved }));
      setReviewModal(null);
      showToast(
        review
          ? "Đã cập nhật đánh giá của bạn."
          : "Cảm ơn bạn đã chia sẻ đánh giá!",
      );
    } catch (reviewError) {
      if (
        reviewError?.code === "REVIEW_ALREADY_EXISTS" ||
        reviewError?.code === "REVIEW_NOT_FOUND"
      ) {
        setReviewModal(null);
        showToast(getErrorMessage(reviewError), "error");
        await loadBookings();
        return;
      }
      throw reviewError;
    }
  };

  const deleteReview = async (review) => {
    if (deletingReview) return;
    setDeletingReview(true);
    try {
      await api.reviews.remove(review.id);
    } catch (deleteError) {
      if (deleteError?.code !== "REVIEW_NOT_FOUND") {
        showToast(getErrorMessage(deleteError), "error");
        setDeletingReview(false);
        return;
      }
    }
    setReviewsByBooking((current) => {
      const next = { ...current };
      delete next[review.bookingId];
      return next;
    });
    setDeleteReviewId(null);
    setDeletingReview(false);
    showToast("Đã xóa đánh giá.");
  };

  const cancelBooking = async (bookingId) => {
    if (cancelling) return;
    setCancelling(true);
    try {
      const trimmedReason = reason.trim();
      await api.bookings.cancelMine(
        bookingId,
        trimmedReason ? { reason: trimmedReason } : undefined,
      );
      setCancelId(null);
      setReason("");
      showToast("Đơn đặt phòng đã được hủy.");
      await loadBookings();
    } catch (cancelError) {
      const message =
        cancelError?.code === "CANCELLATION_WINDOW_PASSED"
          ? "Đã qua hạn hủy: muộn hơn 14:00 ngày trước ngày nhận phòng."
          : getErrorMessage(cancelError);
      showToast(message, "error");
      if (cancelError?.code === "CANCELLATION_WINDOW_PASSED")
        await loadBookings();
    } finally {
      setCancelling(false);
    }
  };

  const total = Number(meta?.total);
  const hasKnownTotal = Number.isFinite(total) && total >= 0;
  const totalPages = hasKnownTotal ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;
  const hasPrevious = page > 1;
  const hasNext = hasKnownTotal
    ? page * PAGE_SIZE < total
    : bookings.length === PAGE_SIZE;

  return (
    <div className="page page--soft account-page">
      <section className="account-page__hero">
        <div className="container">
          <span className="eyebrow">Kỳ nghỉ của bạn</span>
          <h1>Đơn đặt phòng</h1>
          <p>Theo dõi, xem lại hoặc hủy những kỳ nghỉ đủ điều kiện.</p>
        </div>
      </section>
      <section className="section account-page__content">
        <div className="container">
          <div className="tabs" role="tablist" aria-label="Lọc đơn đặt phòng">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.value}
                className={activeTab === tab.value ? "tab tab--active" : "tab"}
                onClick={() => chooseTab(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {status === "loading" && (
            <LoadingState label="Đang tải các kỳ nghỉ…" />
          )}
          {status === "error" && (
            <ErrorState message={error} onRetry={loadBookings} />
          )}
          {status === "success" && bookings.length === 0 && (
            <EmptyState
              title={
                hasPrevious
                  ? "Trang này không còn đơn"
                  : activeTab === "all"
                    ? "Bạn chưa có đơn đặt phòng"
                    : "Không có đơn trong mục này"
              }
              message={
                hasPrevious
                  ? "Dữ liệu có thể đã thay đổi. Hãy quay lại trang trước."
                  : "Một căn phòng ấm áp vẫn đang chờ bạn khám phá."
              }
              action={
                hasPrevious ? (
                  <button
                    className="button button--navy"
                    type="button"
                    onClick={() => updateListUrl(activeTab, page - 1)}
                  >
                    Trang trước
                  </button>
                ) : (
                  <Link className="button button--navy" to="/rooms">
                    <Search size={17} /> Tìm phòng
                  </Link>
                )
              }
            />
          )}
          {status === "success" && bookings.length > 0 && (
            <>
              {hasKnownTotal && (
                <p className="collection-scope">
                  {total} đơn phù hợp · Trang {page} / {totalPages}
                </p>
              )}
              <div className="booking-list">
                {bookings.map((booking) => {
                  const roomName =
                    booking.room?.name ||
                    booking.roomName ||
                    `Phòng ${booking.roomId}`;
                  const roomNumber =
                    booking.room?.roomNumber || booking.roomNumber;
                  const cancellationExpired =
                    booking.status === "confirmed" && !booking.canCancel;
                  const review = reviewsByBooking[booking.id];
                  const showReviewPanel =
                    reviewsAvailable &&
                    (Boolean(review) || isReviewableBooking(booking));
                  return (
                    <article className="booking-card" key={booking.id}>
                      <RoomVisual
                        room={
                          booking.room || {
                            name: roomName,
                            type: booking.roomType,
                          }
                        }
                      />
                      <div className="booking-card__content">
                        <div className="booking-card__topline">
                          <span className="booking-card__code">
                            {booking.code}
                          </span>
                          <StatusBadge status={booking.status === "confirmed" && booking.stayStatus !== "CHECKED_IN" && booking.checkOutDate < todayISO() ? "completed" : booking.status} />
                          <PaymentStatusBadge status={booking.paymentStatus} />
                          {booking.stayStatus === "CHECKED_IN" && (
                            <span className="status-badge status-badge--confirmed">Đang lưu trú</span>
                          )}
                          {booking.stayStatus === "CHECKED_OUT" && (
                            <span className="status-badge">Đã trả phòng</span>
                          )}
                        </div>
                        <div>
                          <span className="eyebrow">
                            {roomNumber
                              ? `Phòng ${roomNumber}`
                              : `ID ${booking.roomId}`}
                          </span>
                          <h2>{roomName}</h2>
                        </div>
                        <div className="booking-card__facts">
                          <span>
                            <CalendarDays />
                            <small>Nhận — Trả</small>
                            <strong>
                              {formatDateVN(booking.checkInDate)} —{" "}
                              {formatDateVN(booking.checkOutDate)}
                            </strong>
                          </span>
                          <span>
                            <Hotel />
                            <small>Kỳ nghỉ</small>
                            <strong>
                              {booking.nights} đêm · {booking.guests} khách
                            </strong>
                          </span>
                          <span>
                            <small>Tổng đã xác nhận</small>
                            <strong>
                              {formatCurrency(booking.totalPrice)}
                            </strong>
                          </span>
                        </div>
                        {booking.cancellationReason && (
                          <p className="booking-card__cancel-note">
                            <CircleX size={16} /> Lý do hủy:{" "}
                            {booking.cancellationReason}
                          </p>
                        )}
                        {cancellationExpired && (
                          <p className="inline-notice inline-notice--warning">
                            <strong>Đã quá hạn hủy đặt phòng.</strong> Chỉ được
                            hủy trước 14:00 ngày trước ngày nhận phòng.
                          </p>
                        )}
                        {showReviewPanel && (
                          <BookingReviewPanel
                            review={review}
                            confirmingDelete={
                              Boolean(review) && deleteReviewId === review.id
                            }
                            busy={deletingReview}
                            onWrite={() =>
                              setReviewModal({ booking, review: null })
                            }
                            onEdit={() => setReviewModal({ booking, review })}
                            onAskDelete={() => setDeleteReviewId(review.id)}
                            onCancelDelete={() => setDeleteReviewId(null)}
                            onDelete={() => deleteReview(review)}
                          />
                        )}
                        <div className="booking-card__actions">
                          <Link
                            className="text-link"
                            to={`/bookings/${booking.id}`}
                          >
                            Xem chi tiết
                          </Link>
                          {booking.stayStatus === "CHECKED_IN" && (
                            <button type="button" className="text-link" onClick={() => openStayRequest(booking)}>
                              Gửi yêu cầu lưu trú
                            </button>
                          )}
                          {booking.canCancel && booking.paymentStatus !== "succeeded" && (
                            <button
                              type="button"
                              className="text-button text-button--danger"
                              onClick={() => {
                                setCancelId(
                                  cancelId === booking.id ? null : booking.id,
                                );
                                setReason("");
                              }}
                            >
                              Hủy đơn <ChevronDown size={16} />
                            </button>
                          )}
                        </div>
                        {cancelId === booking.id && (
                          <div className="cancel-box">
                            <label htmlFor={`cancel-reason-${booking.id}`}>
                              Lý do hủy <span>(không bắt buộc)</span>
                            </label>
                            <textarea
                              id={`cancel-reason-${booking.id}`}
                              rows="2"
                              maxLength="300"
                              value={reason}
                              onChange={(event) =>
                                setReason(event.target.value)
                              }
                              placeholder="Cho CloudStay biết lý do của bạn…"
                            />
                            <div>
                              <button
                                type="button"
                                className="button button--ghost"
                                onClick={() => {
                                  setCancelId(null);
                                  setReason("");
                                }}
                              >
                                Giữ đơn
                              </button>
                              <button
                                type="button"
                                className="button button--danger"
                                onClick={() => cancelBooking(booking.id)}
                                disabled={cancelling}
                              >
                                {cancelling ? "Đang hủy…" : "Xác nhận hủy"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              <nav
                  className="pagination"
                  aria-label="Phân trang đơn đặt phòng"
                >
                  <button
                    className="button button--outline"
                    type="button"
                    disabled={!hasPrevious}
                    onClick={() => updateListUrl(activeTab, page - 1)}
                  >
                    <ChevronLeft size={17} /> Trang trước
                  </button>
                  <span>Trang {page} / {totalPages ?? "—"}</span>
                  <button
                    className="button button--outline"
                    type="button"
                    disabled={!hasNext}
                    onClick={() => updateListUrl(activeTab, page + 1)}
                  >
                    Trang sau <ChevronRight size={17} />
                  </button>
                </nav>
            </>
          )}
        </div>
      </section>
      {stayRequestBooking && (
        <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !stayRequestBusy) closeStayRequest(); }}>
          <form ref={stayRequestDialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-request-title" onSubmit={submitStayRequest}>
            <button className="operations-detail__close" type="button" disabled={stayRequestBusy} onClick={closeStayRequest} aria-label="Đóng yêu cầu">×</button>
            <h2 id="stay-request-title">Yêu cầu trong kỳ lưu trú</h2>
            <p>{stayRequestBooking.room?.name ?? stayRequestBooking.roomName ?? "Phòng lưu trú"}</p>
            {stayRequests.length > 0 && <section aria-label="Yêu cầu đã gửi"><h3>Yêu cầu đã gửi</h3><ul>{stayRequests.map((request) => <li key={request.id}>{request.title} · {request.status}</li>)}</ul></section>}
            <label>Danh mục<select value={stayRequestForm.category} onChange={(event) => setStayRequestForm((current) => ({ ...current, category: event.target.value }))}><option value="AMENITIES">Vật dụng</option><option value="CLEANING">Dọn phòng</option><option value="MAINTENANCE">Bảo trì</option><option value="LATE_CHECKOUT">Trả phòng muộn</option><option value="OTHER">Khác</option></select></label>
            <label>Tiêu đề<input required minLength={2} maxLength={160} value={stayRequestForm.title} onChange={(event) => setStayRequestForm((current) => ({ ...current, title: event.target.value }))} /></label>
            <label>Ghi chú<textarea maxLength={2000} value={stayRequestForm.notes} onChange={(event) => setStayRequestForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={stayRequestBusy} onClick={closeStayRequest}>Đóng</button><button type="submit" className="button button--primary" disabled={stayRequestBusy}>{stayRequestBusy ? "Đang gửi…" : "Gửi yêu cầu"}</button></div>
          </form>
        </div>
      )}
      {reviewModal && (
        <ReviewFormModal
          roomName={
            reviewModal.booking.room?.name || reviewModal.booking.roomName
          }
          review={reviewModal.review}
          defaultDisplayName={getApiSession().user?.fullName ?? ""}
          onSubmit={submitReview}
          onClose={() => setReviewModal(null)}
        />
      )}
    </div>
  );
}

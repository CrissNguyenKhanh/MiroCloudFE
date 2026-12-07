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
import { Link } from "react-router-dom";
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
import { formatCurrency, formatDateVN } from "../utils/date";
import { isReviewableBooking } from "../utils/review";

const PAGE_SIZE = 10;
const tabs = [
  { value: "all", label: "Táº¥t cáº£", filters: {} },
  {
    value: "upcoming",
    label: "Sáº¯p tá»›i",
    filters: { status: "confirmed", when: "upcoming" },
  },
  { value: "cancelled", label: "ÄÃ£ há»§y", filters: { status: "cancelled" } },
];

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);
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
  const stayRequestDialogRef = useDialogAccessibility({ open: Boolean(stayRequestBooking), onClose: () => setStayRequestBooking(null), closeDisabled: stayRequestBusy });
  const requestIdRef = useRef(0);
  const { showToast } = useToast();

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
    setActiveTab(value);
    setPage(1);
    setCancelId(null);
    setReason("");
    setDeleteReviewId(null);
  };

  const openStayRequest = async (booking) => {
    setStayRequestBooking(booking);
    setStayRequestForm({ category: "OTHER", title: "", notes: "" });
    try { setStayRequests(await api.bookings.getStayRequests(booking.id)); }
    catch (requestError) { setStayRequests([]); showToast(getErrorMessage(requestError), "error"); }
  };

  const submitStayRequest = async (event) => {
    event.preventDefault();
    if (!stayRequestBooking || stayRequestBusy) return;
    setStayRequestBusy(true);
    try {
      const created = await api.bookings.createStayRequest(stayRequestBooking.id, stayRequestForm);
      setStayRequests((current) => [created, ...current]);
      setStayRequestForm({ category: "OTHER", title: "", notes: "" });
      showToast("ÄÃ£ gá»­i yÃªu cáº§u Ä‘áº¿n bá»™ pháº­n váº­n hÃ nh.");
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
          ? "ÄÃ£ cáº­p nháº­t Ä‘Ã¡nh giÃ¡ cá»§a báº¡n."
          : "Cáº£m Æ¡n báº¡n Ä‘Ã£ chia sáº» Ä‘Ã¡nh giÃ¡!",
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
    showToast("ÄÃ£ xÃ³a Ä‘Ã¡nh giÃ¡.");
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
      showToast("ÄÆ¡n Ä‘áº·t phÃ²ng Ä‘Ã£ Ä‘Æ°á»£c há»§y.");
      await loadBookings();
    } catch (cancelError) {
      const message =
        cancelError?.code === "CANCELLATION_WINDOW_PASSED"
          ? "ÄÃ£ qua háº¡n há»§y: muá»™n hÆ¡n 14:00 ngÃ y trÆ°á»›c ngÃ y nháº­n phÃ²ng."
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
  const hasPrevious = page > 1;
  const hasNext = hasKnownTotal
    ? page * PAGE_SIZE < total
    : bookings.length === PAGE_SIZE;

  return (
    <div className="page page--soft account-page">
      <section className="account-page__hero">
        <div className="container">
          <span className="eyebrow">Ká»³ nghá»‰ cá»§a báº¡n</span>
          <h1>ÄÆ¡n Ä‘áº·t phÃ²ng</h1>
          <p>Theo dÃµi, xem láº¡i hoáº·c há»§y nhá»¯ng ká»³ nghá»‰ Ä‘á»§ Ä‘iá»u kiá»‡n.</p>
        </div>
      </section>
      <section className="section account-page__content">
        <div className="container">
          <div className="tabs" role="tablist" aria-label="Lá»c Ä‘Æ¡n Ä‘áº·t phÃ²ng">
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
            <LoadingState label="Äang táº£i cÃ¡c ká»³ nghá»‰â€¦" />
          )}
          {status === "error" && (
            <ErrorState message={error} onRetry={loadBookings} />
          )}
          {status === "success" && bookings.length === 0 && (
            <EmptyState
              title={
                hasPrevious
                  ? "Trang nÃ y khÃ´ng cÃ²n Ä‘Æ¡n"
                  : activeTab === "all"
                    ? "Báº¡n chÆ°a cÃ³ Ä‘Æ¡n Ä‘áº·t phÃ²ng"
                    : "KhÃ´ng cÃ³ Ä‘Æ¡n trong má»¥c nÃ y"
              }
              message={
                hasPrevious
                  ? "Dá»¯ liá»‡u cÃ³ thá»ƒ Ä‘Ã£ thay Ä‘á»•i. HÃ£y quay láº¡i trang trÆ°á»›c."
                  : "Má»™t cÄƒn phÃ²ng áº¥m Ã¡p váº«n Ä‘ang chá» báº¡n khÃ¡m phÃ¡."
              }
              action={
                hasPrevious ? (
                  <button
                    className="button button--navy"
                    type="button"
                    onClick={() => setPage((current) => current - 1)}
                  >
                    Trang trÆ°á»›c
                  </button>
                ) : (
                  <Link className="button button--navy" to="/rooms">
                    <Search size={17} /> TÃ¬m phÃ²ng
                  </Link>
                )
              }
            />
          )}
          {status === "success" && bookings.length > 0 && (
            <>
              {hasKnownTotal && (
                <p className="collection-scope">
                  {total} Ä‘Æ¡n phÃ¹ há»£p Â· trang {page}
                </p>
              )}
              <div className="booking-list">
                {bookings.map((booking) => {
                  const roomName =
                    booking.room?.name ||
                    booking.roomName ||
                    `PhÃ²ng ${booking.roomId}`;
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
                          <StatusBadge status={booking.status} />
                          <PaymentStatusBadge status={booking.paymentStatus} />
                        </div>
                        <div>
                          <span className="eyebrow">
                            {roomNumber
                              ? `PhÃ²ng ${roomNumber}`
                              : `ID ${booking.roomId}`}
                          </span>
                          <h2>{roomName}</h2>
                        </div>
                        <div className="booking-card__facts">
                          <span>
                            <CalendarDays />
                            <small>Nháº­n â€” Tráº£</small>
                            <strong>
                              {formatDateVN(booking.checkInDate)} â€”{" "}
                              {formatDateVN(booking.checkOutDate)}
                            </strong>
                          </span>
                          <span>
                            <Hotel />
                            <small>Ká»³ nghá»‰</small>
                            <strong>
                              {booking.nights} Ä‘Ãªm Â· {booking.guests} khÃ¡ch
                            </strong>
                          </span>
                          <span>
                            <small>Tá»•ng Ä‘Ã£ xÃ¡c nháº­n</small>
                            <strong>
                              {formatCurrency(booking.totalPrice)}
                            </strong>
                          </span>
                        </div>
                        {booking.cancellationReason && (
                          <p className="booking-card__cancel-note">
                            <CircleX size={16} /> LÃ½ do há»§y:{" "}
                            {booking.cancellationReason}
                          </p>
                        )}
                        {cancellationExpired && (
                          <p className="inline-notice inline-notice--warning">
                            <strong>ÄÃ£ quÃ¡ háº¡n há»§y Ä‘áº·t phÃ²ng.</strong> Chá»‰ Ä‘Æ°á»£c
                            há»§y trÆ°á»›c 14:00 ngÃ y trÆ°á»›c ngÃ y nháº­n phÃ²ng.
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
                            to={`/booking/success/${booking.id}`}
                          >
                            Xem chi tiáº¿t & thanh toÃ¡n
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
                              Há»§y Ä‘Æ¡n <ChevronDown size={16} />
                            </button>
                          )}
                        </div>
                        {cancelId === booking.id && (
                          <div className="cancel-box">
                            <label htmlFor={`cancel-reason-${booking.id}`}>
                              LÃ½ do há»§y <span>(khÃ´ng báº¯t buá»™c)</span>
                            </label>
                            <textarea
                              id={`cancel-reason-${booking.id}`}
                              rows="2"
                              maxLength="300"
                              value={reason}
                              onChange={(event) =>
                                setReason(event.target.value)
                              }
                              placeholder="Cho CloudStay biáº¿t lÃ½ do cá»§a báº¡nâ€¦"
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
                                Giá»¯ Ä‘Æ¡n
                              </button>
                              <button
                                type="button"
                                className="button button--danger"
                                onClick={() => cancelBooking(booking.id)}
                                disabled={cancelling}
                              >
                                {cancelling ? "Äang há»§yâ€¦" : "XÃ¡c nháº­n há»§y"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              {(hasPrevious || hasNext) && (
                <nav
                  className="pagination"
                  aria-label="PhÃ¢n trang Ä‘Æ¡n Ä‘áº·t phÃ²ng"
                >
                  <button
                    className="button button--outline"
                    type="button"
                    disabled={!hasPrevious}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    <ChevronLeft size={17} /> Trang trÆ°á»›c
                  </button>
                  <span>Trang {page}</span>
                  <button
                    className="button button--outline"
                    type="button"
                    disabled={!hasNext}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Trang sau <ChevronRight size={17} />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
      {stayRequestBooking && (
        <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !stayRequestBusy) setStayRequestBooking(null); }}>
          <form ref={stayRequestDialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-request-title" onSubmit={submitStayRequest}>
            <button className="operations-detail__close" type="button" disabled={stayRequestBusy} onClick={() => setStayRequestBooking(null)} aria-label="Đóng yêu cầu">×</button>
            <h2 id="stay-request-title">Yêu cầu trong kỳ lưu trú</h2>
            <p>{stayRequestBooking.room?.name ?? stayRequestBooking.roomName ?? "Phòng lưu trú"}</p>
            {stayRequests.length > 0 && <section aria-label="Yêu cầu đã gửi"><h3>Yêu cầu đã gửi</h3><ul>{stayRequests.map((request) => <li key={request.id}>{request.title} · {request.status}</li>)}</ul></section>}
            <label>Danh mục<select value={stayRequestForm.category} onChange={(event) => setStayRequestForm((current) => ({ ...current, category: event.target.value }))}><option value="AMENITIES">Vật dụng</option><option value="CLEANING">Dọn phòng</option><option value="MAINTENANCE">Bảo trì</option><option value="LATE_CHECKOUT">Trả phòng muộn</option><option value="OTHER">Khác</option></select></label>
            <label>Tiêu đề<input required minLength={2} maxLength={160} value={stayRequestForm.title} onChange={(event) => setStayRequestForm((current) => ({ ...current, title: event.target.value }))} /></label>
            <label>Ghi chú<textarea maxLength={2000} value={stayRequestForm.notes} onChange={(event) => setStayRequestForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={stayRequestBusy} onClick={() => setStayRequestBooking(null)}>Đóng</button><button type="submit" className="button button--primary" disabled={stayRequestBusy}>{stayRequestBusy ? "Đang gửi…" : "Gửi yêu cầu"}</button></div>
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

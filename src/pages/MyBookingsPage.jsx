import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleX, Hotel, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { getErrorMessage } from "../api/errors";
import { getApiSession } from "../api/session";
import StatusBadge from "../components/common/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import BookingReviewPanel from "../components/reviews/BookingReviewPanel";
import ReviewFormModal from "../components/reviews/ReviewFormModal";
import PaymentStatusBadge from "../components/payments/PaymentStatusBadge";
import RoomVisual from "../components/rooms/RoomVisual";
import { useToast } from "../contexts/ToastContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { formatCurrency, formatDateVN, todayISO } from "../utils/date";
import { isReviewableBooking } from "../utils/review";
const PAGE_SIZE = 10;
const tabs = [{
  value: "all",
  get label() {
    return commerceI18n.t("commerce:mf7a578dcbd");
  },
  filters: {}
}, {
  value: "upcoming",
  get label() {
    return commerceI18n.t("commerce:mb7f8fd3393");
  },
  filters: {
    status: "confirmed",
    when: "upcoming"
  }
}, {
  value: "past",
  labelKey: "commerce:thach.pastTab",
  filters: {
    when: "past"
  }
}, {
  value: "cancelled",
  get label() {
    return commerceI18n.t("commerce:mfe90dc3bca");
  },
  filters: {
    status: "cancelled"
  }
}];
export default function MyBookingsPage() {
  useCommerceTranslation("commerce");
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
  const [stayRequestForm, setStayRequestForm] = useState({
    category: "OTHER",
    title: "",
    notes: ""
  });
  const [stayRequests, setStayRequests] = useState([]);
  const [stayRequestBusy, setStayRequestBusy] = useState(false);
  const stayRequestGenerationRef = useRef(0);
  const closeStayRequest = () => {
    stayRequestGenerationRef.current += 1;
    setStayRequestBooking(null);
    setStayRequests([]);
  };
  const stayRequestDialogRef = useDialogAccessibility({
    open: Boolean(stayRequestBooking),
    onClose: closeStayRequest,
    closeDisabled: stayRequestBusy
  });
  const requestIdRef = useRef(0);
  const {
    showToast
  } = useToast();

  useEffect(() => {
    if (rawFilter !== activeTab || String(page) !== (searchParams.get("page") ?? "1")) {
      const next = new URLSearchParams(searchParams);
      if (activeTab === "all") next.delete("filter");else
      next.set("filter", activeTab);
      if (page === 1) next.delete("page");else
      next.set("page", String(page));
      setSearchParams(next, { replace: true });
    }
  }, [activeTab, page, rawFilter, searchParams, setSearchParams]);

  const updateListUrl = (nextFilter = activeTab, nextPage = page) => {
    const next = new URLSearchParams(searchParams);
    if (nextFilter === "all") next.delete("filter");else
    next.set("filter", nextFilter);
    if (nextPage === 1) next.delete("page");else
    next.set("page", String(nextPage));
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
        limit: PAGE_SIZE
      });
      if (requestId !== requestIdRef.current) return;
      let reviewMap = {};
      let reviewLookupFailed = false;
      if (result.data.some((booking) => isReviewableBooking(booking))) {
        const candidates = result.data.filter((booking) => isReviewableBooking(booking));
        const settled = await Promise.allSettled(candidates.map((booking) => api.reviews.getForBooking(booking.id)));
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
    setStayRequestForm({
      category: "OTHER",
      title: "",
      notes: ""
    });
    try {
      const result = await api.bookings.getStayRequests(booking.id);
      if (generation === stayRequestGenerationRef.current) setStayRequests(result);
    } catch (requestError) {
      if (generation === stayRequestGenerationRef.current) showToast(getErrorMessage(requestError), "error");
    }
  };
  const submitStayRequest = async (event) => {
    event.preventDefault();
    if (!stayRequestBooking || stayRequestBusy) return;
    setStayRequestBusy(true);
    try {
      const created = await api.bookings.createStayRequest(stayRequestBooking.id, stayRequestForm);
      setStayRequests((current) => [created, ...current]);
      setStayRequestForm({
        category: "OTHER",
        title: "",
        notes: ""
      });
      showToast(commerceI18n.t("commerce:m02535a1b48"));
    } catch (requestError) {
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setStayRequestBusy(false);
    }
  };
  const submitReview = async (values) => {
    const {
      booking,
      review
    } = reviewModal;
    try {
      const saved = review ? await api.reviews.update(review.id, values) : await api.reviews.create(booking.id, values);
      setReviewsByBooking((current) => ({
        ...current,
        [booking.id]: saved
      }));
      setReviewModal(null);
      showToast(review ? commerceI18n.t("commerce:m2964b7b27c") : commerceI18n.t("commerce:m3bf6884934"));
    } catch (reviewError) {
      if (reviewError?.code === "REVIEW_ALREADY_EXISTS" || reviewError?.code === "REVIEW_NOT_FOUND") {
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
      const next = {
        ...current
      };
      delete next[review.bookingId];
      return next;
    });
    setDeleteReviewId(null);
    setDeletingReview(false);
    showToast(commerceI18n.t("commerce:me0a4640a50"));
  };
  const cancelBooking = async (bookingId) => {
    if (cancelling) return;
    setCancelling(true);
    try {
      const trimmedReason = reason.trim();
      await api.bookings.cancelMine(bookingId, trimmedReason ? {
        reason: trimmedReason
      } : undefined);
      setCancelId(null);
      setReason("");
      showToast(commerceI18n.t("commerce:m1a77f939ff"));
      await loadBookings();
    } catch (cancelError) {
      const message = cancelError?.code === "CANCELLATION_WINDOW_PASSED" ? commerceI18n.t("commerce:ma1438ed86c") : getErrorMessage(cancelError);
      showToast(message, "error");
      if (cancelError?.code === "CANCELLATION_WINDOW_PASSED") await loadBookings();
    } finally {
      setCancelling(false);
    }
  };
  const total = Number(meta?.total);
  const hasKnownTotal = Number.isFinite(total) && total >= 0;
  const totalPages = hasKnownTotal ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;
  const hasPrevious = page > 1;
  const hasNext = hasKnownTotal ? page * PAGE_SIZE < total : bookings.length === PAGE_SIZE;
  return <div className="page page--soft account-page">
      <section className="account-page__hero">
        <div className="container">
          <span className="eyebrow">{commerceI18n.t("commerce:m277e4aa341")}</span>
          <h1>{commerceI18n.t("commerce:mc310c92d32")}</h1>
          <p>{commerceI18n.t("commerce:m550b16c6f2")}</p>
        </div>
      </section>
      <section className="section account-page__content">
        <div className="container">
          <div className="tabs" role="tablist" aria-label={commerceI18n.t("commerce:mb42207a4b0")}>
            {tabs.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={activeTab === tab.value} className={activeTab === tab.value ? "tab tab--active" : "tab"} onClick={() => chooseTab(tab.value)}>
                {tab.labelKey ? commerceI18n.t(tab.labelKey) : tab.label}
              </button>)}
          </div>

          {status === "loading" && <LoadingState label={commerceI18n.t("commerce:m7dada006be")} />}
          {status === "error" && <ErrorState message={error} onRetry={loadBookings} />}
          {status === "success" && bookings.length === 0 && <EmptyState title={hasPrevious ? commerceI18n.t("commerce:m8102a3644b") : activeTab === "all" ? commerceI18n.t("commerce:m9eeab6e2b7") : commerceI18n.t("commerce:mabfec96abd")} message={hasPrevious ? commerceI18n.t("commerce:m9e16b1160f") : commerceI18n.t("commerce:mc76232b98e")} action={hasPrevious ? <button className="button button--navy" type="button" onClick={() => updateListUrl(activeTab, page - 1)}>{commerceI18n.t("commerce:md676ae2541")}{" "}</button> : <Link className="button button--navy" to="/rooms">
                    <Search size={17} />{" "}{commerceI18n.t("commerce:m731717b0e5")}{" "}</Link>} />}
          {status === "success" && bookings.length > 0 && <>
              {hasKnownTotal && <p className="collection-scope">
                  {total}{" "}{commerceI18n.t("commerce:m11639da210")}{" "}{page} / {totalPages}
                </p>}
              <div className="booking-list">
                {bookings.map((booking) => {
              const roomName = booking.room?.name || booking.roomName || commerceI18n.t("commerce:m143c3e42a9", {
                value0: booking.roomId
              });
              const roomNumber = booking.room?.roomNumber || booking.roomNumber;
              const cancellationExpired = booking.status === "confirmed" && !booking.canCancel;
              const review = reviewsByBooking[booking.id];
              const showReviewPanel = reviewsAvailable && (Boolean(review) || isReviewableBooking(booking));
              return <article className="booking-card" key={booking.id}>
                      <RoomVisual room={booking.room || {
                  name: roomName,
                  type: booking.roomType
                }} />
                      <div className="booking-card__content">
                        <div className="booking-card__topline">
                          <span className="booking-card__code">
                            {booking.code}
                          </span>
                          <StatusBadge status={booking.status === "confirmed" && booking.stayStatus !== "CHECKED_IN" && booking.checkOutDate < todayISO() ? "completed" : booking.status} />
                          <PaymentStatusBadge status={booking.paymentStatus} />
                          {booking.stayStatus === "CHECKED_IN" && <span className="status-badge status-badge--confirmed">{commerceI18n.t("commerce:mf9a8e02085")}</span>}
                          {booking.stayStatus === "CHECKED_OUT" && <span className="status-badge">{commerceI18n.t("commerce:m2d5b549bb6")}</span>}
                          {booking.pricing && <small>{commerceI18n.t("commerce:mffcea2139e")}{" "}{formatCurrency(Number(booking.pricing.discountAmount))}{" "}{commerceI18n.t("commerce:mc7778cf8ea")}</small>}
                        </div>
                        <div>
                          <span className="eyebrow">
                            {roomNumber ? commerceI18n.t("commerce:m143c3e42a9", {
                        value0: roomNumber
                      }) : `ID ${booking.roomId}`}
                          </span>
                          <h2>{roomName}</h2>
                        </div>
                        <div className="booking-card__facts">
                          <span>
                            <CalendarDays />
                            <small>{commerceI18n.t("commerce:m2849b208ea")}</small>
                            <strong>
                              {formatDateVN(booking.checkInDate)} —{" "}
                              {formatDateVN(booking.checkOutDate)}
                            </strong>
                          </span>
                          <span>
                            <Hotel />
                            <small>{commerceI18n.t("commerce:maf8deb2553")}</small>
                            <strong>
                              {booking.nights}{" "}{commerceI18n.t("commerce:mc600f27aa7")}{" "}{booking.guests}{" "}{commerceI18n.t("commerce:m5682784510")}{" "}</strong>
                          </span>
                          <span>
                            <small>{commerceI18n.t("commerce:m7bddf756c5")}</small>
                            <strong>
                              {formatCurrency(booking.totalPrice)}
                            </strong>
                          </span>
                        </div>
                        {booking.cancellationReason && <p className="booking-card__cancel-note">
                            <CircleX size={16} />{" "}{commerceI18n.t("commerce:m525ac06be4")}{" "}
                            {booking.cancellationReason}
                          </p>}
                        {cancellationExpired && <p className="inline-notice inline-notice--warning">
                            <strong>{commerceI18n.t("commerce:m68d655bd8e")}</strong>{" "}{commerceI18n.t("commerce:me6f2abfd7f")}{" "}</p>}
                        {showReviewPanel && <BookingReviewPanel review={review} confirmingDelete={Boolean(review) && deleteReviewId === review.id} busy={deletingReview} onWrite={() => setReviewModal({
                    booking,
                    review: null
                  })} onEdit={() => setReviewModal({
                    booking,
                    review
                  })} onAskDelete={() => setDeleteReviewId(review.id)} onCancelDelete={() => setDeleteReviewId(null)} onDelete={() => deleteReview(review)} />}
                        <div className="booking-card__actions">
                          <Link className="text-link" to={`/bookings/${booking.id}`}>{commerceI18n.t("commerce:thach.viewDetails")}</Link>
                          <Link className="text-link" to={`/booking/success/${booking.id}`}>{commerceI18n.t("commerce:m071616ffb3")}{" "}</Link>
                          {booking.stayStatus === "CHECKED_IN" && <button type="button" className="text-link" onClick={() => openStayRequest(booking)}>{commerceI18n.t("commerce:m0a8ae2e807")}{" "}</button>}
                          {api.invoices && booking.paymentStatus === "succeeded" && <Link className="text-link" to={`/invoices?booking_id=${encodeURIComponent(booking.id)}`}>{commerceI18n.t("commerce:mee8dd265f0")}{" "}</Link>}
                          {booking.canCancel && booking.paymentStatus !== "succeeded" && <button type="button" className="text-button text-button--danger" onClick={() => {
                      setCancelId(cancelId === booking.id ? null : booking.id);
                      setReason("");
                    }}>{commerceI18n.t("commerce:m1aab7d6ee5")}{" "}<ChevronDown size={16} />
                            </button>}
                        </div>
                        {cancelId === booking.id && <div className="cancel-box">
                            <label htmlFor={`cancel-reason-${booking.id}`}>{commerceI18n.t("commerce:m18ca2b976c")}{" "}<span>{commerceI18n.t("commerce:m556b043399")}</span>
                            </label>
                            <textarea id={`cancel-reason-${booking.id}`} rows="2" maxLength="300" value={reason} onChange={(event) => setReason(event.target.value)} placeholder={commerceI18n.t("commerce:m687afa9eb4")} />
                            <div>
                              <button type="button" className="button button--ghost" onClick={() => {
                        setCancelId(null);
                        setReason("");
                      }}>{commerceI18n.t("commerce:mc21443eff2")}{" "}</button>
                              <button type="button" className="button button--danger" onClick={() => cancelBooking(booking.id)} disabled={cancelling}>
                                {cancelling ? commerceI18n.t("commerce:m688b5f59e2") : commerceI18n.t("commerce:m1939df0c7e")}
                              </button>
                            </div>
                          </div>}
                      </div>
                    </article>;
            })}
              </div>
              <nav className="pagination" aria-label={commerceI18n.t("commerce:m982363b8d8")}>
                  <button className="button button--outline" type="button" disabled={!hasPrevious} onClick={() => updateListUrl(activeTab, page - 1)}>
                    <ChevronLeft size={17} />{" "}{commerceI18n.t("commerce:md676ae2541")}{" "}</button>
                  <span>{commerceI18n.t("commerce:maec1223afa")}{" "}{page} / {totalPages ?? "—"}</span>
                  <button className="button button--outline" type="button" disabled={!hasNext} onClick={() => updateListUrl(activeTab, page + 1)}>
                    {commerceI18n.t("commerce:pagination.next")} <ChevronRight size={17} />
                  </button>
                </nav>
            </>}
        </div>
      </section>
      {stayRequestBooking && <div className="operations-detail-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !stayRequestBusy) closeStayRequest();
    }}>
          <form ref={stayRequestDialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-request-title" onSubmit={submitStayRequest}>
            <button className="operations-detail__close" type="button" disabled={stayRequestBusy} onClick={closeStayRequest} aria-label={commerceI18n.t("commerce:m1f6c580851")}>{commerceI18n.t("commerce:m67fba2f357")}</button>
            <h2 id="stay-request-title">{commerceI18n.t("commerce:m143752b2f8")}</h2>
            <p>{stayRequestBooking.room?.name ?? stayRequestBooking.roomName ?? commerceI18n.t("commerce:m81a6a3ec31")}</p>
            {stayRequests.length > 0 && <section aria-label={commerceI18n.t("commerce:m1ecada894f")}><h3>{commerceI18n.t("commerce:m1ecada894f")}</h3><ul>{stayRequests.map((request) => <li key={request.id}>{request.title} · {request.status}</li>)}</ul></section>}
            <label>{commerceI18n.t("commerce:mfc7b5ce028")}<select value={stayRequestForm.category} onChange={(event) => setStayRequestForm((current) => ({
            ...current,
            category: event.target.value
          }))}><option value="AMENITIES">{commerceI18n.t("commerce:m7797fe4d11")}</option><option value="CLEANING">{commerceI18n.t("commerce:m6c33c17f16")}</option><option value="MAINTENANCE">{commerceI18n.t("commerce:m71df3f4c4b")}</option><option value="LATE_CHECKOUT">{commerceI18n.t("commerce:mcc4411dd0c")}</option><option value="OTHER">{commerceI18n.t("commerce:m5b8a28abf8")}</option></select></label>
            <label>{commerceI18n.t("commerce:m6bf2f1a186")}<input required minLength={2} maxLength={160} value={stayRequestForm.title} onChange={(event) => setStayRequestForm((current) => ({
            ...current,
            title: event.target.value
          }))} /></label>
            <label>{commerceI18n.t("commerce:m02f03f68e7")}<textarea maxLength={2000} value={stayRequestForm.notes} onChange={(event) => setStayRequestForm((current) => ({
            ...current,
            notes: event.target.value
          }))} /></label>
            <div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={stayRequestBusy} onClick={closeStayRequest}>{commerceI18n.t("commerce:md2b73ab2ad")}</button><button type="submit" className="button button--primary" disabled={stayRequestBusy}>{stayRequestBusy ? commerceI18n.t("commerce:mf04c8be337") : commerceI18n.t("commerce:m4bfb3901fb")}</button></div>
          </form>
        </div>}
      {reviewModal && <ReviewFormModal roomName={reviewModal.booking.room?.name || reviewModal.booking.roomName} review={reviewModal.review} defaultDisplayName={getApiSession().user?.fullName ?? ""} onSubmit={submitReview} onClose={() => setReviewModal(null)} />}
    </div>;
}

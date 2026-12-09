import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CircleX, X } from 'lucide-react';
import { api } from '../../api';
import { getErrorMessage } from '../../api/errors';
import StatusBadge from '../../components/common/StatusBadge';
import PaymentStatusBadge from '../../components/payments/PaymentStatusBadge';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States';
import { useToast } from '../../contexts/ToastContext';
import useDialogAccessibility from '../../hooks/useDialogAccessibility';
import { formatCurrency, formatDateVN } from '../../utils/date';
const PAGE_SIZE = 20;
export default function AdminBookingsPage() {
  useCommerceTranslation("commerce");
  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [roomId, setRoomId] = useState('');
  const [userId, setUserId] = useState('');
  const [filterDraft, setFilterDraft] = useState({
    roomId: '',
    userId: ''
  });
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const requestIdRef = useRef(0);
  const {
    showToast
  } = useToast();
  const cancelDialogRef = useDialogAccessibility({
    open: Boolean(cancelTarget),
    onClose: () => setCancelTarget(null),
    closeDisabled: cancelling
  });
  const loadBookings = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    setError('');
    try {
      const result = await api.bookings.adminList({
        ...(filter === 'all' ? {} : {
          status: filter
        }),
        ...(roomId ? {
          roomId
        } : {}),
        ...(userId ? {
          userId
        } : {}),
        page,
        limit: PAGE_SIZE
      });
      if (requestId !== requestIdRef.current) return;
      setBookings(result.data);
      setMeta(result.meta);
      setStatus('success');
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return;
      setError(getErrorMessage(loadError));
      setStatus('error');
    }
  }, [filter, page, roomId, userId]);
  useEffect(() => {
    loadBookings();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadBookings]);
  const changeFilter = value => {
    setFilter(value);
    setPage(1);
  };
  const applyEntityFilters = event => {
    event.preventDefault();
    setRoomId(filterDraft.roomId.trim());
    setUserId(filterDraft.userId.trim());
    setPage(1);
  };
  const clearEntityFilters = () => {
    setFilterDraft({
      roomId: '',
      userId: ''
    });
    setRoomId('');
    setUserId('');
    setPage(1);
  };
  const cancelBooking = async event => {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 2) return;
    setCancelling(true);
    try {
      await api.bookings.cancelAdmin(cancelTarget.id, {
        reason: trimmedReason
      });
      showToast(commerceI18n.t("commerce:m6fe4ce9ddb"));
      setCancelTarget(null);
      setReason('');
      await loadBookings();
    } catch (cancelError) {
      showToast(getErrorMessage(cancelError), 'error');
    } finally {
      setCancelling(false);
    }
  };
  const total = Number(meta?.total);
  const hasKnownTotal = Number.isFinite(total) && total >= 0;
  const hasPrevious = page > 1;
  const hasNext = hasKnownTotal ? page * PAGE_SIZE < total : bookings.length === PAGE_SIZE;
  return <div className="admin-page">
      <header className="admin-page__header">
        <div><span className="eyebrow">Booking operations</span><h1>{commerceI18n.t("commerce:mf53c906de9")}</h1><p>{commerceI18n.t("commerce:m0e70ad64c5")}</p></div>
      </header>
      <div className="admin-toolbar admin-toolbar--bookings">
        <span>{hasKnownTotal ? commerceI18n.t("commerce:m01829ecfaf", {
          value0: total
        }) : commerceI18n.t("commerce:pagination.page", { page })}</span>
        <select value={filter} onChange={event => changeFilter(event.target.value)} aria-label={commerceI18n.t("commerce:mfa369313d3")}>
          <option value="all">{commerceI18n.t("commerce:m4404940fdb")}</option>
          <option value="confirmed">{commerceI18n.t("commerce:m674870f600")}</option>
          <option value="cancelled">{commerceI18n.t("commerce:mfe90dc3bca")}</option>
        </select>
      </div>
      <form className="admin-toolbar admin-toolbar--bookings" onSubmit={applyEntityFilters}>
        <label>
          <span className="sr-only">{commerceI18n.t("commerce:mb89a449756")}</span>
          <input value={filterDraft.roomId} onChange={event => setFilterDraft(current => ({
          ...current,
          roomId: event.target.value
        }))} placeholder="Room UUID" aria-label={commerceI18n.t("commerce:mb89a449756")} />
        </label>
        <label>
          <span className="sr-only">{commerceI18n.t("commerce:m5691a4fdb1")}</span>
          <input value={filterDraft.userId} onChange={event => setFilterDraft(current => ({
          ...current,
          userId: event.target.value
        }))} placeholder="User UUID" aria-label={commerceI18n.t("commerce:m5691a4fdb1")} />
        </label>
        <button className="button button--outline" type="submit">{commerceI18n.t("commerce:m1e948c5913")}</button>
        {(roomId || userId) && <button className="text-button" type="button" onClick={clearEntityFilters}>{commerceI18n.t("commerce:mb053d29126")}</button>}
      </form>

      {status === 'loading' && <LoadingState label={commerceI18n.t("commerce:mba6e46a019")} />}
      {status === 'error' && <ErrorState message={error} onRetry={loadBookings} />}
      {status === 'success' && bookings.length === 0 && <EmptyState title={hasPrevious ? commerceI18n.t("commerce:m725549042a") : commerceI18n.t("commerce:md6fb2b34b4")} message={hasPrevious ? commerceI18n.t("commerce:m9e16b1160f") : commerceI18n.t("commerce:m0358ec3b46")} />}
      {status === 'success' && bookings.length > 0 && <>
          <div className="admin-panel admin-panel--flush">
            <div className="admin-table-wrap">
              <table className="admin-table admin-table--bookings">
                <thead><tr><th>{commerceI18n.t("commerce:me67a0987de")}</th><th>{commerceI18n.t("commerce:m8c19417f7b")}</th><th>{commerceI18n.t("commerce:m736517a901")}</th><th>{commerceI18n.t("commerce:m0d3967bec1")}</th><th>{commerceI18n.t("commerce:mde995d8367")}</th><th>{commerceI18n.t("commerce:m9d5a6614ca")}</th><th>{commerceI18n.t("commerce:me03c1401e3")}</th><th><span className="sr-only">{commerceI18n.t("commerce:mfed024b82c")}</span></th></tr></thead>
                <tbody>
                  {bookings.map(booking => {
                const userLabel = booking.user?.fullName || (booking.userId ? `ID ${booking.userId}` : commerceI18n.t("commerce:mb6d6c959bb"));
                const roomLabel = booking.room?.name || booking.roomName || (booking.roomId ? `ID ${booking.roomId}` : commerceI18n.t("commerce:m107451b100"));
                const roomNumber = booking.room?.roomNumber || booking.roomNumber;
                return <tr key={booking.id}>
                        <td><strong>{booking.code}</strong><small>{booking.guests}{" "}{commerceI18n.t("commerce:m5682784510")}</small></td>
                        <td><strong>{userLabel}</strong><small>{booking.user?.email || commerceI18n.t("commerce:m886c96a61b")}</small></td>
                        <td>{roomLabel}<small>{roomNumber ? commerceI18n.t("commerce:m143c3e42a9", {
                        value0: roomNumber
                      }) : `ID ${booking.roomId}`}</small></td>
                        <td>{formatDateVN(booking.checkInDate)}<small>{commerceI18n.t("commerce:m3d59982c52")}{" "}{formatDateVN(booking.checkOutDate)} · {booking.nights}{" "}{commerceI18n.t("commerce:me681e5aefa")}</small></td>
                        <td>{formatCurrency(booking.totalPrice)}</td>
                        <td><PaymentStatusBadge status={booking.paymentStatus} /></td>
                        <td><StatusBadge status={booking.status} /></td>
                        <td>
                          {api.bookingBilling && <Link className="text-link" to={`/services/manage/billing/${booking.id}`}>{commerceI18n.t("commerce:m9322b8d225")}</Link>}
                          {booking.status === 'confirmed' && booking.paymentStatus !== 'succeeded' && <button className="table-danger-action" type="button" onClick={() => {
                      setCancelTarget(booking);
                      setReason('');
                    }}><CircleX />{" "}{commerceI18n.t("commerce:m34ca764caf")}</button>}
                        </td>
                      </tr>;
              })}
                </tbody>
              </table>
            </div>
          </div>
          {(hasPrevious || hasNext) && <nav className="pagination" aria-label={commerceI18n.t("commerce:maee8f353a9")}>
              <button className="button button--outline" type="button" disabled={!hasPrevious} onClick={() => setPage(current => current - 1)}><ChevronLeft size={17} />{" "}{commerceI18n.t("commerce:md676ae2541")}</button>
              <span>{commerceI18n.t("commerce:pagination.page", { page: page })}</span>
              <button className="button button--outline" type="button" disabled={!hasNext} onClick={() => setPage(current => current + 1)}>{commerceI18n.t("commerce:pagination.next")} <ChevronRight size={17} /></button>
            </nav>}
        </>}

      {cancelTarget && <div className="modal-backdrop" role="presentation" onMouseDown={event => event.target === event.currentTarget && !cancelling && setCancelTarget(null)}>
          <section ref={cancelDialogRef} tabIndex={-1} className="admin-modal admin-modal--small" role="dialog" aria-modal="true" aria-labelledby="cancel-title">
            <div className="admin-modal__header"><div><span className="eyebrow">{commerceI18n.t("commerce:mee189f6e2e")}</span><h2 id="cancel-title">{commerceI18n.t("commerce:mb5c44a0940")}{" "}{cancelTarget.code}</h2></div><button className="icon-button" type="button" onClick={() => setCancelTarget(null)} aria-label={commerceI18n.t("commerce:md2b73ab2ad")} disabled={cancelling}><X /></button></div>
            <p>{commerceI18n.t("commerce:m22be1a8ee1")}{" "}<strong>{cancelTarget.user?.fullName || `ID ${cancelTarget.userId}`}</strong>{" "}{commerceI18n.t("commerce:m7226702454")}{" "}<strong>{cancelTarget.room?.name || cancelTarget.roomName || `ID ${cancelTarget.roomId}`}</strong>{" "}{commerceI18n.t("commerce:md19a269e8c")}</p>
            <form className="stack-form" onSubmit={cancelBooking}>
              <label htmlFor="admin-cancel-reason">{commerceI18n.t("commerce:m18ca2b976c")}{" "}<span>{commerceI18n.t("commerce:ma76199dfa4")}</span><textarea id="admin-cancel-reason" rows="3" minLength="2" maxLength="300" required value={reason} onChange={event => setReason(event.target.value)} placeholder={commerceI18n.t("commerce:m35bacd630d")} /></label>
              <div className="admin-modal__actions"><button type="button" className="button button--ghost" onClick={() => setCancelTarget(null)} disabled={cancelling}>{commerceI18n.t("commerce:m8a09e03d20")}</button><button className="button button--danger" type="submit" disabled={cancelling || reason.trim().length < 2}>{cancelling ? commerceI18n.t("commerce:m688b5f59e2") : commerceI18n.t("commerce:m1939df0c7e")}</button></div>
            </form>
          </section>
        </div>}
    </div>;
}

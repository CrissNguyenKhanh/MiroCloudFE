import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Copy, Home, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { getErrorMessage } from '../api/errors';
import { ErrorState, LoadingState } from '../components/common/States';
import StatusBadge from '../components/common/StatusBadge';
import PaymentStatusBadge from '../components/payments/PaymentStatusBadge';
import PaymentPanel from '../components/payments/PaymentPanel';
import { useOptionalAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { addDays, calculateNights, formatCurrency, formatDateVN, todayISO, validateStay } from '../utils/date';
import AvailabilityCalendar from '../components/rooms/AvailabilityCalendar';
import '../styles/booking-detail.css';
import '../styles/booking-actions.css';

export default function BookingDetailPage() {
  useCommerceTranslation("commerce");
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [reason, setReason] = useState('');
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' });
  const [calendar, setCalendar] = useState({ status: 'idle', dates: [] });
  const auth = useOptionalAuth();
  const { showToast } = useToast();

  const loadBooking = useCallback(async () => {
    setStatus('loading');
    setError('');
    try {
      const result = await api.bookings.getById(bookingId);
      setBooking(result);
      setStatus('success');
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus(loadError?.status === 404 || loadError?.code === 'BOOKING_NOT_FOUND' ? 'not-found' : 'error');
    }
  }, [bookingId]);

  useEffect(() => {loadBooking();}, [loadBooking]);

  const copyCode = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(booking.code);
      showToast(commerceI18n.t("commerce:m67d15571a2"));
    } catch {
      showToast(commerceI18n.t("commerce:m8aca582c15"), 'error');
    }
  };

  if (status === 'loading') return <div className="page-state-wrap"><LoadingState label={commerceI18n.t("commerce:mf027e0f685")} /></div>;
  if (status === 'not-found') return <div className="page-state-wrap"><section className="state-card"><h1>{commerceI18n.t("commerce:me9ccd2f54d")}</h1><p>{commerceI18n.t("commerce:mf8c7beef28")}</p><Link className="button button--navy" to="/bookings">{commerceI18n.t("commerce:m5db752258c")}</Link></section></div>;
  if (status === 'error') return <div className="page-state-wrap"><ErrorState message={error} onRetry={loadBooking} /><p><Link className="text-link" to="/bookings">{commerceI18n.t("commerce:m5db752258c")}</Link></p></div>;

  const invoiceUrl = payment?.invoiceUrl ?? payment?.invoiceLink ?? booking.invoiceUrl ?? booking.invoiceLink;
  const paymentSucceeded = (payment?.status ?? booking.paymentStatus) === 'succeeded';
  const method = payment?.method ?? payment?.paymentMethod ?? payment?.provider;
  const nights = calculateNights(dates.checkIn, dates.checkOut);
  const nextTotal = nights * Number(booking.nightlyRate ?? Number(booking.totalPrice) / Math.max(1, Number(booking.nights)));
  const dateErrors = validateStay({ ...dates, guests: booking.guests });
  const sameDates = dates.checkIn === booking.checkInDate && dates.checkOut === booking.checkOutDate;
  const paidNightChange = paymentSucceeded && nights !== Number(booking.nights);
  // Public availability includes this booking; match the calendar display while the backend validates conflicts atomically.
  const otherUnavailableDates = (calendar.dates ?? []).filter((date) => date < booking.checkInDate || date >= booking.checkOutDate);
  const conflictsWithUnavailableDate = otherUnavailableDates.some((date) => date >= dates.checkIn && date < dates.checkOut);
  const canReschedule = (booking.canReschedule ?? booking.canCancel) && !booking.pricing;

  const openReschedule = async () => {
    setDates({ checkIn: booking.checkInDate, checkOut: booking.checkOutDate });
    setDialog('reschedule');setActionError('');setCalendar({ status: 'loading', dates: [] });
    try {
      const result = await api.rooms.unavailableDates(booking.room?.id ?? booking.roomId, { from: todayISO(), to: addDays(todayISO(), 90) });
      setCalendar({ status: 'success', dates: result?.unavailableDates ?? [] });
    } catch {setCalendar({ status: 'error', dates: [] });}
  };

  const submitAction = async (event) => {
    event.preventDefault();setBusy(true);setActionError('');
    try {
      const result = dialog === 'cancel' ?
      await api.bookings.cancelMine(booking.id, { reason: reason.trim() || undefined }) :
      await api.bookings.reschedule(booking.id, dates);
      setBooking((current) => ({ ...current, ...result }));
      setDialog('');setReason('');
      showToast(dialog === 'cancel' ? commerceI18n.t("commerce:m38d44c0c72") : commerceI18n.t("commerce:mcea628fa54"));
    } catch (actionFailure) {
      const code = actionFailure?.code;
      const known = {
        CANCELLATION_WINDOW_PASSED: commerceI18n.t("commerce:ma1438ed86c"),
        PAID_BOOKING_CANNOT_CANCEL: commerceI18n.t("commerce:mcc3e0ea142"),
        STAY_ALREADY_ACTIVE: commerceI18n.t("commerce:m016c5a922b"),
        BOOKING_DISCOUNT_LOCKED: commerceI18n.t("commerce:m410ed9649c"),
        RESCHEDULE_WINDOW_PASSED: commerceI18n.t("commerce:m3425563080"),
        RESCHEDULE_REQUIRES_PAYMENT_ADJUSTMENT: commerceI18n.t("commerce:m562b4421d0"),
        PAYMENT_IN_PROGRESS: commerceI18n.t("commerce:ma782031403"),
        ROOM_UNAVAILABLE: commerceI18n.t("commerce:m3edab4049a")
      };
      setActionError(known[code] || getErrorMessage(actionFailure, commerceI18n.t("commerce:mc88e85e621")));
    } finally {setBusy(false);}
  };

  return (
    <div className="page page--soft booking-detail-page">
      <div className="container">
        <Link className="text-link" to="/bookings">{commerceI18n.t("commerce:m54e700c586")}</Link>
        <section className="result-card booking-detail-card">
          <span className="eyebrow">{commerceI18n.t("commerce:m56c66f2842")}</span>
          <h1>{commerceI18n.t("commerce:m1f9032126e")}</h1>
          <div className="booking-code">
            <span>{commerceI18n.t("commerce:m521eabbdae")}</span><strong>{booking.code || booking.id}</strong>
            <button className="icon-button" type="button" onClick={copyCode} aria-label={commerceI18n.t("commerce:m3dac175244")}><Copy size={18} /></button>
          </div>
          <div className="result-details">
            <div><CalendarDays /><span><small>{commerceI18n.t("commerce:mc10b10e2e7")}</small><strong>{formatDateVN(booking.checkInDate)} — {formatDateVN(booking.checkOutDate)}</strong><small>{booking.nights}{" "}{commerceI18n.t("commerce:me681e5aefa")}</small></span></div>
            <div><Users /><span><small>{commerceI18n.t("commerce:m25d8ebb96a")}</small><strong>{booking.guests}{" "}{commerceI18n.t("commerce:m5682784510")}</strong></span></div>
            <div><Home /><span><small>{commerceI18n.t("commerce:m736517a901")}</small><strong>{booking.room?.name || booking.roomName || commerceI18n.t("commerce:m47dd337f6f")}</strong><small>{commerceI18n.t("commerce:m736517a901")}{" "}{booking.room?.roomNumber || booking.roomNumber || '—'}</small></span></div>
            <div><span><small>{commerceI18n.t("commerce:m0b909791e2")}</small><strong>{formatCurrency(booking.totalPrice)}</strong></span></div>
          </div>
          <div className="booking-detail-statuses" aria-label={commerceI18n.t("commerce:m2fede12024")}>
            <span>{commerceI18n.t("commerce:m15e6a1907c")}{" "}<StatusBadge status={booking.status} /></span>
            {booking.stayStatus && <span>{commerceI18n.t("commerce:m0d3967bec1")}{" "}<StatusBadge status={booking.stayStatus === 'CHECKED_IN' ? 'confirmed' : booking.stayStatus === 'CHECKED_OUT' ? 'completed' : booking.stayStatus} label={booking.stayStatus === 'CHECKED_IN' ? commerceI18n.t("commerce:mf9a8e02085") : booking.stayStatus === 'CHECKED_OUT' ? commerceI18n.t("commerce:m2d5b549bb6") : booking.stayStatus} /></span>}
            <span>{commerceI18n.t("commerce:m9d5a6614ca")}{" "}<PaymentStatusBadge status={payment?.status ?? booking.paymentStatus} /></span>
          </div>

          <PaymentPanel booking={booking} userId={auth?.user?.id ?? booking.userId ?? 'guest'} onPaymentRecord={setPayment} onPaymentChange={(changes) => setBooking((current) => ({ ...current, ...changes }))} />

          {booking.status === 'confirmed' && <div className="booking-detail-actions">
            {booking.canCancel && <button className="button button--outline" type="button" onClick={() => {setDialog('cancel');setActionError('');}}>{commerceI18n.t("commerce:md9e67ba08e")}</button>}
            {canReschedule && <button className="button button--outline" type="button" onClick={openReschedule}>{commerceI18n.t("commerce:m580da67074")}</button>}
            {!booking.canCancel && <p className="inline-notice">{paymentSucceeded ? commerceI18n.t("commerce:m68f03be798") : booking.stayStatus === 'CHECKED_IN' || booking.stayStatus === 'CHECKED_OUT' ? commerceI18n.t("commerce:m17583e61b9") : commerceI18n.t("commerce:m95939b63d3")}</p>}
            {!canReschedule && booking.canCancel && <p className="inline-notice">{booking.pricing ? commerceI18n.t("commerce:m410ed9649c") : commerceI18n.t("commerce:ma457212150")}</p>}
          </div>}

          {paymentSucceeded && <section className="booking-receipt" aria-labelledby="receipt-title"><h2 id="receipt-title">{commerceI18n.t("commerce:m4d58530edd")}</h2><dl><div><dt>{commerceI18n.t("commerce:md5261b2d21")}</dt><dd>{formatCurrency(payment?.amount ?? booking.totalPrice)}</dd></div><div><dt>{commerceI18n.t("commerce:me3dbec7ba0")}</dt><dd>{method || commerceI18n.t("commerce:m5bd228c8f3")}</dd></div><div><dt>{commerceI18n.t("commerce:m000f1f8e13")}</dt><dd>{payment?.paidAt ? new Date(payment.paidAt).toLocaleString(commerceI18n.resolvedLanguage === 'en' ? 'en-US' : 'vi-VN') : commerceI18n.t("commerce:m5bd228c8f3")}</dd></div><div><dt>{commerceI18n.t("commerce:m5e5204c507")}</dt><dd>{payment?.providerTransactionId || commerceI18n.t("commerce:m5bd228c8f3")}</dd></div></dl></section>}
          <section className="booking-invoice" aria-label={commerceI18n.t("commerce:md1dfd33e63")}>{invoiceUrl ? <a className="button button--outline" href={invoiceUrl} target="_blank" rel="noreferrer">{commerceI18n.t("commerce:m72c5d20e6d")}</a> : api.invoices && paymentSucceeded ? <Link className="button button--outline" to={`/invoices?booking_id=${encodeURIComponent(booking.id)}`}>{commerceI18n.t("commerce:mee8dd265f0")}</Link> : <p>{commerceI18n.t("commerce:m5520c1ccc7")}</p>}</section>
        </section>
      </div>
      {dialog && <div className="modal-backdrop" role="presentation"><section className="admin-modal booking-action-modal" role="dialog" aria-modal="true" aria-labelledby="booking-action-title">
        <form onSubmit={submitAction}>
          <h2 id="booking-action-title">{dialog === 'cancel' ? commerceI18n.t("commerce:md9e67ba08e") : commerceI18n.t("commerce:m6fb31842c2")}</h2>
          {actionError && <p role="alert" className="form-alert form-alert--error">{actionError}</p>}
          {dialog === 'cancel' ? <label>{commerceI18n.t("commerce:m2fa9c4dec5")}<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} /></label> : <>
            <label>{commerceI18n.t("commerce:m8e831182ac")}<input type="date" min={todayISO()} value={dates.checkIn} onChange={(event) => setDates((current) => ({ ...current, checkIn: event.target.value }))} /></label>
            <label>{commerceI18n.t("commerce:m716e45d4e3")}<input type="date" min={dates.checkIn || todayISO()} value={dates.checkOut} onChange={(event) => setDates((current) => ({ ...current, checkOut: event.target.value }))} /></label>
            {dateErrors.checkIn && <p role="alert">{dateErrors.checkIn}</p>}{dateErrors.checkOut && <p role="alert">{dateErrors.checkOut}</p>}
            <p>{nights}{" "}{commerceI18n.t("commerce:m9bddc80c36")}{" "}{formatCurrency(nextTotal)}{paidNightChange ? commerceI18n.t("commerce:m28bd473e71") : ''}</p>
            {sameDates && <p>{commerceI18n.t("commerce:mb4e6f8fbec")}</p>}
            {conflictsWithUnavailableDate && <p role="alert">{commerceI18n.t("commerce:m3abb53cfff")}</p>}
            <AvailabilityCalendar status={calendar.status} unavailableDates={otherUnavailableDates} from={todayISO()} to={addDays(todayISO(), 90)} today={todayISO()} checkIn={dates.checkIn} checkOut={dates.checkOut} onRetry={openReschedule} />
          </>}
          <div className="booking-detail-actions"><button className="button button--outline" type="button" disabled={busy} onClick={() => setDialog('')}>{commerceI18n.t("commerce:md2b73ab2ad")}</button><button className="button button--copper" type="submit" disabled={busy || dialog === 'reschedule' && (Object.keys(dateErrors).length > 0 || sameDates || paidNightChange || conflictsWithUnavailableDate || calendar.status === 'loading')}>{busy ? commerceI18n.t("commerce:ma2e96c580d") : commerceI18n.t("commerce:md53daf2f46")}</button></div>
        </form>
      </section></div>}
    </div>);

}

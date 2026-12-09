import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { CalendarCheck2, Check, Copy, Home, MapPin } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api';
import { getErrorMessage } from '../api/errors';
import { ErrorState, LoadingState } from '../components/common/States';
import RefundReceipt from '../components/payments/RefundReceipt';
import PaymentPanel from '../components/payments/PaymentPanel';
import { useOptionalAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatCurrency, formatDateVN } from '../utils/date';
const BillingSummary = lazy(() => import('../components/billing/BillingSummary'));
export default function BookingResultPage() {
  useCommerceTranslation("commerce");
  const {
    bookingId
  } = useParams();
  const user = useOptionalAuth()?.user;
  return <BookingResult key={JSON.stringify([user?.id, bookingId])} bookingId={bookingId} userId={user?.id} />;
}
function BookingResult({
  bookingId,
  userId
}) {
  useCommerceTranslation("commerce");
  const location = useLocation();
  const bookingFromCheckout = location.state?.booking;
  const optimisticBooking = bookingFromCheckout?.id === bookingId && bookingFromCheckout?.userId === userId ? bookingFromCheckout : null;
  const [booking, setBooking] = useState(optimisticBooking);
  const [showBilling, setShowBilling] = useState(false);
  const [status, setStatus] = useState(optimisticBooking ? 'refreshing' : 'loading');
  const [error, setError] = useState('');
  const {
    showToast
  } = useToast();
  const hasCurrentBooking = booking?.id === bookingId;
  const generation = useRef(0);
  const loadBooking = useCallback(async () => {
    const request = ++generation.current;
    setStatus(current => current === 'success' || current === 'refreshing' ? 'refreshing' : 'loading');
    setError('');
    try {
      const next = await api.bookings.getById(bookingId);
      if (request !== generation.current) return;
      setBooking(current => current?.id === next.id && current.paymentStatus === 'succeeded' ? {
        ...next,
        paymentStatus: 'succeeded',
        canCancel: false
      } : next);
      setStatus('success');
    } catch (loadError) {
      if (request !== generation.current) return;
      setError(getErrorMessage(loadError));
      setStatus(hasCurrentBooking ? 'stale' : 'error');
    }
  }, [bookingId, hasCurrentBooking]);
  useEffect(() => {
    loadBooking();
    return () => {
      generation.current += 1;
    };
  }, [bookingId]);
  const copyCode = async () => {
    await navigator.clipboard?.writeText(booking.code);
    showToast(commerceI18n.t("commerce:m67d15571a2"));
  };
  if (status === 'error') return <div className="page-state-wrap"><ErrorState message={error} onRetry={loadBooking} /></div>;
  if (status === 'loading' || !hasCurrentBooking) return <div className="page-state-wrap"><LoadingState label={commerceI18n.t("commerce:mef72b2f458")} /></div>;
  const cancelled = booking.status === 'cancelled';
  return <div className="page page--soft result-page">
      <section className="result-card">
        <div className="result-card__success"><Check /></div>
        <span className="eyebrow">{cancelled ? commerceI18n.t("commerce:mb46771f79c") : commerceI18n.t("commerce:me628c643dc")}</span>
        <h1>{cancelled ? commerceI18n.t("commerce:mccc7bca298") : commerceI18n.t("commerce:m3cbd757d4e")}</h1>
        {!cancelled && <p>{commerceI18n.t("commerce:mdeb26f9be5")}</p>}
        {status === 'stale' && <p className="inline-notice inline-notice--warning">{commerceI18n.t("commerce:md99593926e")}{" "}{error}</p>}

        <div className="booking-code">
          <span>{commerceI18n.t("commerce:m521eabbdae")}</span>
          <strong>{booking.code}</strong>
          <button className="icon-button" type="button" onClick={copyCode} aria-label={commerceI18n.t("commerce:m3dac175244")}><Copy size={18} /></button>
        </div>

        <div className="result-details">
          <div><CalendarCheck2 /><span><small>{commerceI18n.t("commerce:m83cf094454")}</small><strong>{formatDateVN(booking.checkInDate)} — {formatDateVN(booking.checkOutDate)}</strong><small>{booking.nights}{" "}{commerceI18n.t("commerce:mc600f27aa7")}{" "}{booking.guests}{" "}{commerceI18n.t("commerce:m5682784510")}</small></span></div>
          <div><Home /><span><small>{commerceI18n.t("commerce:md60e593cf7")}</small><strong>{booking.room?.name || booking.roomName || commerceI18n.t("commerce:m47dd337f6f")}</strong><small>{commerceI18n.t("commerce:m736517a901")}{" "}{booking.room?.roomNumber || booking.roomNumber || '—'}</small></span></div>
          <div><MapPin /><span><small>{cancelled ? commerceI18n.t("commerce:mdd7069ebc5") : commerceI18n.t("commerce:m7bddf756c5")}</small><strong>{formatCurrency(booking.totalPrice)}</strong><small>{commerceI18n.t("commerce:m22387e2238")}</small></span></div>
        </div>

        {booking.pricing && <section className="inline-notice" aria-label={commerceI18n.t("commerce:m6dab384c22")}>
          <strong>{booking.pricing.promotionName}</strong>
          <p>{commerceI18n.t("commerce:m70f6ecdea1")}{" "}{formatCurrency(Number(booking.pricing.originalAmount))}{" "}{commerceI18n.t("commerce:m95485c64be")}{" "}{formatCurrency(Number(booking.pricing.discountAmount))}
            {" "}{commerceI18n.t("commerce:mba9b06f5d1")}{" "}{formatCurrency(Number(booking.pricing.finalAmount))}</p>
        </section>}
        <PaymentPanel booking={booking} userId={userId} onPaymentChange={changes => setBooking(current => ({
        ...current,
        ...changes
      }))} />

        {api.refunds && (cancelled || booking.paymentStatus === 'succeeded') && <RefundReceipt bookingId={bookingId} revision={booking.status} />}
        {api.bookingBilling && <section className="booking-billing" aria-label={commerceI18n.t("commerce:mfce84cf8e4")}>
            <button className="button button--outline" type="button" aria-expanded={showBilling} onClick={() => setShowBilling(current => !current)}>
              {showBilling ? commerceI18n.t("commerce:m4903855e21") : commerceI18n.t("commerce:meaa7a09932")}
            </button>
            {showBilling && <Suspense fallback={<LoadingState compact label={commerceI18n.t("commerce:md326514343")} />}>
              <BillingSummary bookingId={bookingId} revision={JSON.stringify([booking.paymentStatus, booking.status])} />
            </Suspense>}
          </section>}

        <div className="result-card__actions">
          {api.invoices && booking.paymentStatus === "succeeded" && <Link className="button button--outline" to={`/invoices?booking_id=${encodeURIComponent(bookingId)}`}>{commerceI18n.t("commerce:mee8dd265f0")}</Link>}
          <Link className="button button--outline" to={`/bookings/${booking.id}`}>{commerceI18n.t("commerce:thach.bookingResultDetail")}</Link>
          <Link className="button button--navy" to="/bookings">{commerceI18n.t("commerce:m3812c206c3")}</Link>
          <Link className="button button--outline" to="/">{commerceI18n.t("commerce:m86376d53a0")}</Link>
        </div>
      </section>
    </div>;
}

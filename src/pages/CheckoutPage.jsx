import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, isMockMode } from '../api';
import { getErrorMessage } from '../api/errors';
import { CheckoutOffers } from '../components/bookings/PromotionOptions';
import { clearPendingBooking, pendingBookingKey, readPendingBooking, savePendingBooking } from '../utils/checkout-promotion';
import PriceSummary from '../components/bookings/PriceSummary';
import { ErrorState, FieldError, LoadingState } from '../components/common/States';
import RoomVisual from '../components/rooms/RoomVisual';
import { useAuth } from '../contexts/AuthContext';
import { bookingSubmissionState, calculateStayPrice, createIdempotencyIntent } from '../utils/booking';
import { formatCurrency, getDefaultStayRange, validateStay } from '../utils/date';
function readGuests(value) {
  if (value === null || value === '') return 2;
  return Number(value);
}
export default function CheckoutPage() {
  useCommerceTranslation("commerce");
  const {
    roomId
  } = useParams();
  const [searchParams] = useSearchParams();
  const {
    user
  } = useAuth();
  return <CheckoutForm key={JSON.stringify([user?.id, roomId, searchParams.toString()])} roomId={roomId} searchParams={searchParams} user={user} />;
}
function CheckoutForm({
  roomId,
  searchParams,
  user
}) {
  useCommerceTranslation("commerce");
  const defaults = getDefaultStayRange();
  const paramsKey = searchParams.toString();
  const stay = useMemo(() => ({
    checkIn: searchParams.get('checkIn') || defaults.checkIn,
    checkOut: searchParams.get('checkOut') || defaults.checkOut,
    guests: readGuests(searchParams.get('guests'))
  }), [paramsKey, defaults.checkIn, defaults.checkOut]);
  const [room, setRoom] = useState(null);
  const [status, setStatus] = useState('loading');
  const [requestStatus, setRequestStatus] = useState('idle');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [specialRequests, setSpecialRequests] = useState('');
  const [acceptPolicy, setAcceptPolicy] = useState(false);
  const intentRef = useRef(null);
  const inFlightRef = useRef(false);
  const loadRequestRef = useRef(0);
  const navigate = useNavigate();
  const bookingIntent = useMemo(() => ({
    roomId,
    checkInDate: stay.checkIn,
    checkOutDate: stay.checkOut,
    guests: stay.guests,
    ...(isMockMode && specialRequests.trim() ? {
      specialRequests: specialRequests.trim()
    } : {})
  }), [roomId, stay.checkIn, stay.checkOut, stay.guests, specialRequests]);
  const storageKey = pendingBookingKey(user?.id, {
    roomId,
    ...stay
  });
  const [pending, setPending] = useState(() => api.promotions ? readPendingBooking(storageKey) : null);
  const [offer, setOffer] = useState({
    selection: null,
    quote: null,
    loading: Boolean(api.promotions)
  });
  const quoteGeneration = useRef(0);
  const refreshQuote = useCallback(async (selection, replace = false) => {
    const generation = ++quoteGeneration.current;
    setOffer(current => ({
      ...current,
      loading: true,
      error: null,
      ...(replace && {
        quote: null,
        selection
      })
    }));
    try {
      const quote = await api.promotions.quote({
        ...bookingIntent,
        ...selection
      });
      if (generation === quoteGeneration.current) setOffer({
        selection,
        quote,
        loading: false
      });
    } catch (cause) {
      if (generation === quoteGeneration.current) {
        setOffer(current => ({
          ...current,
          loading: false,
          error: getErrorMessage(cause)
        }));
      }
    }
  }, [bookingIntent]);
  useEffect(() => {
    if (api.promotions && !readPendingBooking(storageKey)) void refreshQuote(null);
    return () => {
      quoteGeneration.current += 1;
    };
  }, [refreshQuote, storageKey]);
  const loadRoom = useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setStatus('loading');
    setError('');
    try {
      const result = await api.rooms.getById(roomId, {
        checkIn: stay.checkIn,
        checkOut: stay.checkOut
      });
      if (requestId !== loadRequestRef.current) return;
      setRoom(result);
      setStatus('success');
    } catch (loadError) {
      if (requestId !== loadRequestRef.current) return;
      setError(getErrorMessage(loadError));
      setStatus('error');
    }
  }, [roomId, stay.checkIn, stay.checkOut]);
  useEffect(() => {
    loadRoom();
    return () => {
      loadRequestRef.current += 1;
    };
  }, [loadRoom]);
  const submit = async event => {
    event.preventDefault();
    if (inFlightRef.current || api.promotions && !pending && (offer.loading || !offer.quote)) return;
    const nextErrors = pending ? {} : validateStay({
      ...stay,
      maxGuests: Math.min(Number(room.capacity) || 20, 20)
    });
    if (!pending && (room.stay?.available === false || room.isBookable === false)) {
      nextErrors.availability = commerceI18n.t("commerce:m3edab4049a");
    }
    if (!pending && !acceptPolicy) nextErrors.policy = commerceI18n.t("commerce:mb3f80d6090");
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    inFlightRef.current = true;
    setRequestStatus('submitting');
    setError('');
    try {
      const payload = pending?.payload ?? {
        ...bookingIntent,
        ...offer.selection,
        ...(offer.quote && {
          priceConfirmation: offer.quote.priceConfirmation
        })
      };
      intentRef.current = pending?.intent ?? createIdempotencyIntent(intentRef.current, payload);
      if (api.promotions && !pending) {
        const saved = {
          payload,
          intent: intentRef.current,
          quote: offer.quote
        };
        try {
          savePendingBooking(storageKey, saved);
        } catch {
          setRequestStatus('error');
          setError(commerceI18n.t("commerce:m3b41bbdfcc"));
          return;
        }
        setPending(saved);
      }
      const booking = await api.bookings.create(payload, {
        idempotencyKey: intentRef.current.key
      });
      if (api.promotions) clearPendingBooking(storageKey);
      setRequestStatus('success');
      navigate(`/booking/success/${booking.id}`, {
        replace: true,
        state: {
          booking
        }
      });
    } catch (submitError) {
      if (api.promotions && submitError.status >= 400 && submitError.status < 500 && ![401, 403].includes(submitError.status)) {
        clearPendingBooking(storageKey);
        setPending(null);
      }
      if (api.promotions && submitError.code === 'PRICE_CHANGED') {
        setRequestStatus('price-changed');
        setAcceptPolicy(false);
        void refreshQuote(offer.selection ?? (pending?.payload.voucherCode ? {
          voucherCode: pending.payload.voucherCode
        } : pending?.payload.promotionId ? {
          promotionId: pending.payload.promotionId
        } : null), true);
      } else {
        setRequestStatus(api.promotions && (submitError.status >= 500 || submitError.code === 'INVALID_RESPONSE') ? 'uncertain' : bookingSubmissionState(submitError));
      }
      setError(getErrorMessage(submitError));
    } finally {
      inFlightRef.current = false;
    }
  };
  if (status === 'loading') return <div className="page-state-wrap"><LoadingState label={commerceI18n.t("commerce:me4d63d52b2")} /></div>;
  if (status === 'error' && !room && pending) {
    return <section className="section"><div className="container promotions-page">
      <h1>{commerceI18n.t("commerce:mb17bb08479")}</h1>
      <p>{commerceI18n.t("commerce:m051637278d")}</p>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={submit}>
        <button className="button button--copper" disabled={requestStatus === 'submitting'}>{commerceI18n.t("commerce:m5ed44ed1c5")}</button>
      </form>
    </div></section>;
  }
  if (status === 'error' && !room) return <div className="page-state-wrap"><ErrorState message={error} onRetry={loadRoom} /></div>;
  const query = new URLSearchParams({
    ...stay,
    guests: String(stay.guests)
  }).toString();
  const quoted = pending?.quote ?? offer.quote;
  const estimatedTotal = quoted ? Number(quoted.pricing.finalAmount) : room.stay?.totalPrice ?? calculateStayPrice(room, stay.checkIn, stay.checkOut).total;
  const hasSubmissionError = ['error', 'unavailable', 'key-reused', 'uncertain', 'price-changed'].includes(requestStatus);
  const errorTitle = {
    get 'price-changed'() {
      return commerceI18n.t("commerce:m89a69a3758");
    },
    get unavailable() {
      return commerceI18n.t("commerce:m158cbf9f3b");
    },
    get 'key-reused'() {
      return commerceI18n.t("commerce:mc2388c25fa");
    },
    get uncertain() {
      return commerceI18n.t("commerce:mb99eca3414");
    },
    get error() {
      return commerceI18n.t("commerce:m1ee58a0ebb");
    }
  }[requestStatus];
  return <div className="page page--soft checkout-page">
      <div className="container checkout-page__header">
        <Link to={`/rooms/${room.id}?${query}`}><ArrowLeft size={17} />{" "}{commerceI18n.t("commerce:m50428cdb23")}</Link>
        <span><LockKeyhole size={16} />{" "}{commerceI18n.t("commerce:ma3f1c92734")}</span>
      </div>
      <div className="container checkout-layout">
        <section className="checkout-main">
          <span className="eyebrow">{commerceI18n.t("commerce:mc4d97efeb3")}</span>
          <h1>{commerceI18n.t("commerce:m3ee57a7356")}</h1>
          <p>{commerceI18n.t("commerce:m3f9e29f0f3")}</p>

          <div className="checkout-section">
            <div className="checkout-section__heading"><UserRound /><div><h2>{commerceI18n.t("commerce:m80992a1f0d")}</h2><p>{commerceI18n.t("commerce:mb72c622ec9")}</p></div></div>
            <div className="guest-summary">
              <span><small>{commerceI18n.t("commerce:mad9f299401")}</small><strong>{user?.fullName || commerceI18n.t("commerce:m443f1c4da0")}</strong></span>
              <span><small>Email</small><strong>{user?.email || commerceI18n.t("commerce:m443f1c4da0")}</strong></span>
              {isMockMode && <span><small>{commerceI18n.t("commerce:m58f52301a8")}</small><strong>{user?.phone || commerceI18n.t("commerce:m443f1c4da0")}</strong></span>}
            </div>
          </div>

          {api.promotions && <CheckoutOffers state={pending ? {
          ...offer,
          quote: quoted,
          loading: false
        } : offer} locked={Boolean(pending) || requestStatus === 'submitting'} apply={refreshQuote} />}
          <form onSubmit={submit} noValidate>
            <div className="checkout-section">
              <h2>{commerceI18n.t("commerce:m0f8e1eaafd")}</h2>
              {isMockMode ? <>
                  <label htmlFor="special-requests" className="input-label">{commerceI18n.t("commerce:mda070d1268")}{" "}<span>{commerceI18n.t("commerce:m556b043399")}</span></label>
                  <textarea id="special-requests" rows="4" maxLength="300" value={specialRequests} onChange={event => setSpecialRequests(event.target.value)} placeholder={commerceI18n.t("commerce:m77f6592774")} />
                  <small className="character-count">{specialRequests.length}/300</small>
                </> : <p className="inline-notice">{commerceI18n.t("commerce:m5d599d79ac")}</p>}
            </div>

            {hasSubmissionError && <div className={`booking-error${requestStatus === 'unavailable' ? ' booking-error--conflict' : ''}`} role="alert">
                <AlertTriangle />
                <div>
                  <strong>{errorTitle}</strong>
                  <p>{error}</p>
                  {requestStatus === 'unavailable' && <Link className="text-link" to={`/rooms?${query}`}>{commerceI18n.t("commerce:m06238c5350")}</Link>}
                  {requestStatus === 'key-reused' && <p className="booking-error__note">{commerceI18n.t("commerce:m5c1b30b789")}</p>}
                  {requestStatus === 'uncertain' && <p className="booking-error__note">{commerceI18n.t("commerce:m5b70ce0c61")}{" "}<Link className="text-link" to="/bookings">{commerceI18n.t("commerce:m3ae57eb17a")}</Link>{commerceI18n.t("commerce:mf90b632a10")}</p>}
                  {requestStatus === 'error' && <p className="booking-error__note">{commerceI18n.t("commerce:m92dd26ffdc")}</p>}
                </div>
              </div>}

            {fieldErrors.availability && <div className="form-alert form-alert--error" role="alert">{fieldErrors.availability}</div>}
            <label className="checkbox-field">
              <input type="checkbox" checked={acceptPolicy} onChange={event => {
              setAcceptPolicy(event.target.checked);
              setFieldErrors(current => ({
                ...current,
                policy: undefined
              }));
            }} />
              <span>{commerceI18n.t("commerce:m9a00fa7c06")}</span>
            </label>
            <FieldError>{fieldErrors.policy}</FieldError>

            <button className="button button--copper button--full checkout-submit" type="submit" disabled={requestStatus === 'submitting' || !pending && (room.stay?.available === false || api.promotions && (offer.loading || !offer.quote))}>
              {requestStatus === 'submitting' ? commerceI18n.t("commerce:mc34859b9c1") : pending ? commerceI18n.t("commerce:m5ed44ed1c5") : <>{commerceI18n.t("commerce:mef4b6b68f1")}{" "}{formatCurrency(estimatedTotal)}</>}
            </button>
            <p className="secure-note"><ShieldCheck size={16} />{" "}{commerceI18n.t("commerce:me4b512c952")}</p>
          </form>
        </section>

        <aside className="checkout-summary">
          <RoomVisual room={room} />
          <div className="checkout-summary__room">
            <span className="eyebrow">{commerceI18n.t("commerce:m736517a901")}{" "}{room.roomNumber || '—'}</span>
            <h2>{room.name}</h2>
            <p>{room.bed || commerceI18n.t("commerce:mfeaab283e7")} · {room.capacity}{" "}{commerceI18n.t("commerce:m5682784510")}</p>
          </div>
          <PriceSummary quote={quoted} room={room} checkIn={stay.checkIn} checkOut={stay.checkOut} />
        </aside>
      </div>
    </div>;
}

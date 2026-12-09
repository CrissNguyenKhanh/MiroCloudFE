import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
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
const afterOrderLookupErrors = new Set(["BOOKING_NOT_FOUND", "BOOKING_NOT_ELIGIBLE", "SERVICE_NOT_FOUND", "SERVICE_UNAVAILABLE", "IDEMPOTENCY_KEY_REUSED"]);
const preOrderErrors = new Set(["VALIDATION_ERROR", "FORBIDDEN", "ACCOUNT_LOCKED"]);
const storageError = () => commerceI18n.t("commerce:m8299a5892e");
function loadSavedIntent(slot, serviceId) {
  try {
    return {
      intent: readOrderIntent(slot, serviceId)
    };
  } catch {
    return {
      error: storageError()
    };
  }
}
function OrderRequest({
  serviceId,
  userId
}) {
  useCommerceTranslation("commerce");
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
    return () => {
      current.current = false;
    };
  }, []);
  const hasIntent = Boolean(saved.intent);
  useEffect(() => {
    if (hasIntent) return undefined;
    let active = true;
    const browseBookings = api.bookings.mine({
      status: "CONFIRMED",
      when: "upcoming",
      page,
      limit: pageSize
    });
    const lookupCatalog = page === 1 ? api.serviceCatalog.list() : Promise.resolve(null);
    Promise.all([lookupCatalog, browseBookings]).then(([items, result]) => {
      if (!active) return;
      if (items) setCatalog(items.find(item => item.id.toLowerCase() === serviceId) ?? false);
      setChoices(previous => {
        const next = eligibleBookings(result.data);
        return page === 1 ? next : [...previous, ...next.filter(option => !previous.some(({
          id
        }) => id === option.id))];
      });
      setMore(Number.isFinite(result.meta?.total) && page * pageSize < result.meta.total);
    }).catch(() => {
      if (active) setLoadError(commerceI18n.t("commerce:m60e22af4e5"));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [hasIntent, loadVersion, page, serviceId]);
  function prepareReview(event) {
    event.preventDefault();
    const count = Number(quantity);
    if (catalog?.availabilityStatus !== "AVAILABLE" || !choices.some(({
      id
    }) => id === bookingId) || !Number.isInteger(count) || count < 1 || count > 10) return;
    setError("");
    setReview({
      bookingId,
      serviceId,
      quantity: count,
      expectedTotal: catalog.priceAmount * count
    });
  }
  async function submitOrder() {
    if (busy.current || saved.error || !saved.intent && !review) return;
    const intent = saved.intent ?? {
      ...review,
      key: createIdempotencyKey()
    };
    try {
      writeOrderIntent(slot, intent);
    } catch {
      setError(storageError());
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError("");
    try {
      const order = await api.serviceOrders.create(intent);
      if (!current.current) return;
      try {
        writeOrderIntent(slot, null);
      } catch {/* The retained key can safely replay this order. */}
      navigate(`/services/orders/${order.id}`, {
        replace: true,
        state: {
          priceChanged: intent.expectedTotal !== order.totalAmount,
          userId,
          orderId: order.id
        }
      });
    } catch (failure) {
      if (!current.current) return;
      const confirmedFailure = afterOrderLookupErrors.has(failure?.code) || !saved.intent && preOrderErrors.has(failure?.code);
      if (confirmedFailure && failure.status >= 400 && failure.status < 500) {
        try {
          writeOrderIntent(slot, null);
          setSaved({
            intent: null
          });
        } catch {
          setSaved({
            intent,
            error: storageError()
          });
        }
        setReview(null);
        if (["BOOKING_NOT_FOUND", "BOOKING_NOT_ELIGIBLE", "SERVICE_NOT_FOUND", "SERVICE_UNAVAILABLE"].includes(failure.code)) {
          setPage(1);
          setBookingId("");
          setLoading(true);
          setLoadVersion(value => value + 1);
        }
        setError(getErrorMessage(failure));
      } else {
        setSaved({
          intent
        });
        setError(failure?.status === 401 || failure?.status === 403 ? getErrorMessage(failure) : commerceI18n.t("commerce:m42a2221cb0"));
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
    setLoadVersion(value => value + 1);
  }
  return <section className="section service-order">
      <div className="container">
        <Link className="text-link" to="/services">{commerceI18n.t("commerce:m6bfdffb4b3")}</Link>
        <h1>{catalog ? commerceI18n.t("commerce:m0d96d76698", {
          value0: catalog.name
        }) : commerceI18n.t("commerce:m01abc8f885")}</h1>
        {saved.error && <ErrorState message={saved.error} />}
        {error && <p role="alert" className="inline-notice inline-notice--warning">{error}</p>}
        {saved.intent && !saved.error && <div className="service-order__form">
            <p>{commerceI18n.t("commerce:mf23af615d5")}</p>
            <button className="button button--copper" type="button" onClick={submitOrder} disabled={submitting}>
              {submitting ? commerceI18n.t("commerce:mf04c8be337") : commerceI18n.t("commerce:m5ed44ed1c5")}
            </button>
          </div>}
        {!saved.intent && !saved.error && <>
            {loading && <LoadingState label={commerceI18n.t("commerce:mc04ea91f3b")} />}
            {loadError && <ErrorState message={loadError} onRetry={() => loadBookings(page)} />}
            {!loading && !loadError && catalog && catalog.availabilityStatus === "AVAILABLE" && (choices.length ? review ? <div className="service-order__form">
                    <h2>{commerceI18n.t("commerce:m63a4444706")}</h2>
                    <p>Booking {choices.find(({
              id
            }) => id === review.bookingId)?.code}{" "}{commerceI18n.t("commerce:m54bd670cc5")}{" "}{review.quantity}</p>
                    <p>{commerceI18n.t("commerce:m39b9415213")}{" "}<strong>{formatCurrency(review.expectedTotal)}</strong></p>
                    <p>{commerceI18n.t("commerce:m675d16d50a")}</p>
                    <div className="service-order__actions">
                      <button className="button button--outline" type="button" onClick={() => setReview(null)} disabled={submitting}>{commerceI18n.t("commerce:m8ea3a54ace")}</button>
                      <button className="button button--copper" type="button" onClick={submitOrder} disabled={submitting}>
                        {submitting ? commerceI18n.t("commerce:mf04c8be337") : commerceI18n.t("commerce:m612cf7a2c0")}
                      </button>
                    </div>
                  </div> : <form className="service-order__form" onSubmit={prepareReview}>
                    <label>Booking
                      <select value={bookingId} onChange={event => setBookingId(event.target.value)} required>
                        <option value="">{commerceI18n.t("commerce:m8c92ba9915")}</option>
                        {choices.map(booking => <option value={booking.id} key={booking.id}>{booking.code}{" "}{commerceI18n.t("commerce:mcad9fd3963")}{" "}{formatDateVN(booking.checkOutDate)}</option>)}
                      </select>
                    </label>
                    <label>{commerceI18n.t("commerce:m35d3f8b676")}{" "}<input type="number" min="1" max="10" step="1" required value={quantity} onChange={event => setQuantity(event.target.value)} />
                    </label>
                    <p>{commerceI18n.t("commerce:m59c7ad806b")}{" "}{formatCurrency(catalog.priceAmount)}</p>
                    {Number.isInteger(Number(quantity)) && Number(quantity) >= 1 && Number(quantity) <= 10 && <p>{commerceI18n.t("commerce:m39b9415213")}{" "}<strong>{formatCurrency(catalog.priceAmount * Number(quantity))}</strong></p>}
                    <button className="button button--navy" type="submit">{commerceI18n.t("commerce:m93d2d5026e")}</button>
                  </form> : <EmptyState title={commerceI18n.t("commerce:m30be5173b5")} />)}
            {!loading && !loadError && (catalog === false || catalog?.availabilityStatus === "UNAVAILABLE") && <EmptyState title={commerceI18n.t("commerce:mb260f74b47")} />}
            {more && !review && !loading && !loadError && catalog?.availabilityStatus === "AVAILABLE" && <button className="button button--outline" type="button" onClick={() => loadBookings(page + 1)}>{commerceI18n.t("commerce:m93446d89ae")}</button>}
          </>}
      </div>
    </section>;
}
export default function ServiceOrderPage() {
  useCommerceTranslation("commerce");
  const {
    serviceId
  } = useParams();
  const {
    user
  } = useAuth();
  if (!api.serviceOrders || !api.serviceCatalog || !user?.id) return <div className="page-state-wrap"><ErrorState message={commerceI18n.t("commerce:m7ef2f766e6")} /></div>;
  return <OrderRequest key={JSON.stringify([user.id, serviceId])} userId={user.id} serviceId={serviceId.toLowerCase()} />;
}

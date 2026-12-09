import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { CircleAlert, CreditCard, RefreshCcw, ShieldCheck } from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { createIdempotencyKey } from "../../utils/booking";
import { formatCurrency } from "../../utils/date";
import PaymentStatusBadge from "./PaymentStatusBadge";
import { paymentIntentSlot, readPaymentIntent, storePaymentIntent } from "./paymentIntentStorage";
const storageMessage = () => commerceI18n.t("commerce:mbe2352e8cd");
const uncertainMessage = () => commerceI18n.t("commerce:meb26ad081e");
export default function PaymentPanel({
  booking,
  onPaymentChange,
  onPaymentRecord,
  userId
}) {
  useCommerceTranslation("commerce");
  const slot = paymentIntentSlot(userId, booking.id);
  return <ScopedPaymentPanel key={slot ?? booking.id} booking={booking} slot={slot} onPaymentChange={onPaymentChange} onPaymentRecord={onPaymentRecord} />;
}
function ScopedPaymentPanel({
  booking,
  onPaymentChange,
  onPaymentRecord,
  slot
}) {
  useCommerceTranslation("commerce");
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [reconciled, setReconciled] = useState(false);
  const [hasIntent, setHasIntent] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const intent = useRef(null);
  const canSubmit = useRef(false);
  const busy = useRef(false);
  const generation = useRef(0);
  const succeeded = useRef(booking.paymentStatus === "succeeded");
  const onChange = useRef(onPaymentChange);
  onChange.current = onPaymentChange;
  const onRecord = useRef(onPaymentRecord);
  onRecord.current = onPaymentRecord;
  function setReady(value) {
    canSubmit.current = value;
    setReconciled(value);
  }
  function saveIntent(key) {
    storePaymentIntent(slot, key);
    intent.current = key;
    setHasIntent(key !== null);
  }
  function closeIntent() {
    if (!intent.current) return;
    try {
      saveIntent(null);
    } catch {
      setStorageFailed(true);
      setError(storageMessage());
    }
  }
  function showPayment(next, fromPost = false) {
    if (succeeded.current && next?.status !== "succeeded") return;
    if (next?.status === "succeeded") succeeded.current = true;
    setPayment(next);
    onRecord.current?.(next);
    const paymentStatus = next?.status ?? "unpaid";
    if (paymentStatus === "succeeded" || fromPost && paymentStatus === "failed") closeIntent();
    onChange.current?.({
      paymentStatus,
      canCancel: paymentStatus === "succeeded" ? false : booking.canCancel
    });
  }
  async function reconcile() {
    if (busy.current) return;
    busy.current = true;
    const request = ++generation.current;
    setLoading(true);
    setReady(false);
    setError("");
    try {
      const latest = await api.payments.getForBooking(booking.id);
      if (request !== generation.current) return;
      showPayment(latest);
      setReady(true);
    } catch (loadError) {
      if (request === generation.current) setError(getErrorMessage(loadError));
    } finally {
      if (request === generation.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    try {
      intent.current = readPaymentIntent(slot);
      setHasIntent(intent.current !== null);
    } catch {
      setStorageFailed(true);
    }
    reconcile();
    return () => {
      generation.current += 1;
      busy.current = false;
    };
  }, [slot, booking.id]);
  async function pay() {
    if (busy.current || !canSubmit.current || storageFailed || booking.status === "cancelled" || status === "succeeded" || status === "pending" && !intent.current) return;
    if (!intent.current) {
      try {
        saveIntent(createIdempotencyKey());
      } catch {
        setStorageFailed(true);
        setError(storageMessage());
        return;
      }
    }
    busy.current = true;
    const request = ++generation.current;
    setReady(false);
    setProcessing(true);
    setError("");
    try {
      const result = await api.payments.create(booking.id, {
        idempotencyKey: intent.current
      });
      if (request !== generation.current) return;
      showPayment(result, true);
      if (result.status === "failed") setReady(true);
    } catch (paymentError) {
      if (request !== generation.current) return;
      const unresolved = ["TIMEOUT", "NETWORK_ERROR", "INVALID_RESPONSE"].includes(paymentError?.code) || paymentError?.status >= 500;
      setError(unresolved ? uncertainMessage() : getErrorMessage(paymentError));
    } finally {
      if (request === generation.current) {
        busy.current = false;
        setProcessing(false);
      }
    }
  }
  const latestStatus = succeeded.current ? "succeeded" : payment?.status ?? booking.paymentStatus ?? "unpaid";
  const uncertain = hasIntent && (latestStatus === "failed" || latestStatus === "unpaid");
  const status = uncertain ? "uncertain" : latestStatus;
  const paid = status === "succeeded";
  const pending = status === "pending";
  const cancelled = booking.status === "cancelled";
  const amount = payment?.amount ?? booking.totalPrice;
  return <section className="payment-panel" aria-labelledby="payment-panel-title">
      <div className="payment-panel__heading">
        <span className="payment-panel__icon"><CreditCard /></span>
        <div>
          <span className="eyebrow">{commerceI18n.t("commerce:m8aafcb032a")}</span>
          <h2 id="payment-panel-title">{cancelled && paid ? commerceI18n.t("commerce:mc42e697b56") : commerceI18n.t("commerce:mbe28877e37")}</h2>
        </div>
        <PaymentStatusBadge status={status} />
      </div>
      <div className="payment-panel__summary">
        <span><small>{commerceI18n.t("commerce:m30d9139ded")}</small><strong>{formatCurrency(amount)}</strong></span>
        <span><small>{commerceI18n.t("commerce:mfbc6c0debf")}</small><strong>{payment?.provider ?? "MOCK"}</strong></span>
        <span><small>{commerceI18n.t("commerce:m3315e1da09")}</small><strong>{commerceI18n.t("commerce:mcd13dc8d5d")}</strong></span>
      </div>

      {loading && <p className="inline-notice">{commerceI18n.t("commerce:mcdf5e210d0")}</p>}
      {(error || storageFailed) && <p className="inline-notice inline-notice--warning" role="alert"><CircleAlert /> {error || storageMessage()}</p>}
      {paid && <p className="inline-notice inline-notice--success"><ShieldCheck /> {cancelled ? commerceI18n.t("commerce:m42ebe3b2a0") : commerceI18n.t("commerce:m41025d8704")}</p>}
      {status === "failed" && <p className="inline-notice inline-notice--warning">{commerceI18n.t("commerce:m01f8174d87")}{payment?.failureReason ? `: ${payment.failureReason}` : "."}{" "}{commerceI18n.t("commerce:m442c90a652")}</p>}
      {cancelled && <p className="inline-notice inline-notice--warning">{commerceI18n.t("commerce:m9c6ca6b925")}</p>}

      <div className="payment-panel__actions">
        {!paid && (!pending || hasIntent) && !cancelled && <button className="button button--copper" type="button" onClick={pay} disabled={processing || loading || !reconciled || storageFailed}>
            <CreditCard size={18} />
            {processing ? commerceI18n.t("commerce:ma85e73bea6") : hasIntent ? commerceI18n.t("commerce:m5ed44ed1c5") : status === "failed" ? commerceI18n.t("commerce:m57b8a6ce65") : commerceI18n.t("commerce:m8aafcb032a")}
          </button>}
        {!cancelled && <button className="button button--outline" type="button" onClick={() => reconcile()} disabled={processing || loading}>
            <RefreshCcw size={17} />{" "}{commerceI18n.t("commerce:mf9dc0bb3fa")}{" "}</button>}
      </div>
    </section>;
}

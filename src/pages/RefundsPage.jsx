import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { refundDate, refundMoney } from "../components/payments/RefundReceipt";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import "./refunds.css";
const roles = ["RECEPTIONIST", "MANAGER", "ADMIN"];
const blockers = {
  get PAYMENT_NOT_REFUNDABLE() {
    return commerceI18n.t("commerce:m17e6a944d2");
  },
  get BOOKING_NOT_CONFIRMED() {
    return commerceI18n.t("commerce:ma0472623f3");
  },
  get STAY_EXISTS() {
    return commerceI18n.t("commerce:ma12a48f0fc");
  },
  get CANCELLATION_WINDOW_PASSED() {
    return commerceI18n.t("commerce:me5f1511b50");
  },
  get SERVICE_ORDER_EXISTS() {
    return commerceI18n.t("commerce:mf16843d47e");
  }
};
const statusLabels = {
  get SUCCEEDED() {
    return commerceI18n.t("commerce:m83230affd7");
  },
  get PENDING() {
    return commerceI18n.t("commerce:m39fc933455");
  },
  get FAILED() {
    return commerceI18n.t("commerce:m471434ca39");
  }
};
function loadIntent(storageKey) {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey));
    return value?.key && value.paymentId && value.bookingId && value.reason ? value : null;
  } catch {
    return null;
  }
}
function ConfirmRefund({
  payment,
  onClose,
  onConfirm
}) {
  useCommerceTranslation("commerce");
  const [reason, setReason] = useState("");
  const dialog = useDialogAccessibility({
    onClose
  });
  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal admin-modal--small" role="dialog" aria-modal="true" aria-labelledby="refund-confirm-title">
      <h2 id="refund-confirm-title">{commerceI18n.t("commerce:m7e40c28518")}</h2>
      <p>{commerceI18n.t("commerce:m1059b302ac")}{" "}<strong>{refundMoney(payment.amount)}</strong>{" "}{commerceI18n.t("commerce:m9e46912b54")}{" "}{payment.bookingCode}.</p>
      <form onSubmit={event => {
        event.preventDefault();
        onConfirm(payment, reason.trim());
      }}>
        <label className="refund-field">{commerceI18n.t("commerce:m656ec1f53c")}{" "}<textarea aria-describedby="refund-reason-help" required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} />
        </label>
        <p id="refund-reason-help">{commerceI18n.t("commerce:m40a29b6c88")}</p>
        <div className="refund-actions">
          <button className="button button--outline" type="button" onClick={onClose}>{commerceI18n.t("commerce:m8a09e03d20")}</button>
          <button className="button button--copper" type="submit" disabled={!reason.trim()}>{commerceI18n.t("commerce:m67ecca6368")}</button>
        </div>
      </form>
    </section>
  </div>;
}
function RefundWorkspace({
  user,
  role,
  bookingId
}) {
  useCommerceTranslation("commerce");
  const storageKey = `cloudstay:refund-intent:${user.id}`;
  const [pending, setPending] = useState(() => loadIntent(storageKey));
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("ALL");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  const [busy, setBusy] = useState(false);
  const [operation, setOperation] = useState(null);
  const lock = useRef(false);
  const manage = ["MANAGER", "ADMIN"].includes(role);
  useEffect(() => {
    let active = true;
    setResult({
      loading: true
    });
    api.refunds.list({
      page,
      filter,
      booking_id: bookingId
    }).then(list => {
      if (active) setResult({
        list
      });
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [page, filter, bookingId, revision]);
  const refresh = () => setRevision(current => current + 1);
  const clearIntent = () => {
    sessionStorage.removeItem(storageKey);
    setPending(null);
  };
  async function resolveIntent(intent, reconcile = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setOperation(null);
    try {
      let refund;
      if (reconcile) {
        const {
          data
        } = await api.refunds.list({
          page: 1,
          filter: "REFUNDED",
          booking_id: intent.bookingId
        });
        refund = data.find(row => row.paymentId === intent.paymentId)?.refund;
        if (!refund) {
          setOperation({
            get error() {
              return commerceI18n.t("commerce:mde2582a667");
            }
          });
          return;
        }
      } else {
        refund = await api.refunds.create(intent.paymentId, intent);
      }
      clearIntent();
      setOperation({
        refund
      });
      refresh();
    } catch (error) {
      if (["REFUND_NOT_ELIGIBLE", "PAYMENT_NOT_FOUND", "IDEMPOTENCY_KEY_REUSED"].includes(error.code)) {
        clearIntent();
        refresh();
      }
      setOperation({
        error: getErrorMessage(error)
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function confirm(payment, reason) {
    if (!manage || pending || lock.current || !reason) return;
    const intent = {
      key: crypto.randomUUID(),
      paymentId: payment.paymentId,
      bookingId: payment.bookingId,
      reason
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(intent));
    } catch {
      setSelected(null);
      setOperation({
        get error() {
          return commerceI18n.t("commerce:md3a758ed74");
        }
      });
      return;
    }
    setPending(intent);
    setSelected(null);
    void resolveIntent(intent);
  }
  return <section className="section"><div className="container service-management refund-workspace">
    <h1>{commerceI18n.t("commerce:mad15b00839")}</h1>
    <p>{commerceI18n.t("commerce:mc20dc60c7b")}</p>
    {bookingId && <Link className="text-link" to="/payments/refunds">{commerceI18n.t("commerce:m3236e78036")}</Link>}
    {operation?.refund && <p role="status" className="inline-notice inline-notice--success">{commerceI18n.t("commerce:m31e5df12d0")}{" "}{refundMoney(operation.refund.amount)}.
    </p>}
    {operation?.error && <p role="alert" className="inline-notice inline-notice--warning">{operation.error}</p>}
    {manage && pending && <div className="inline-notice refund-actions">
      <p>{busy ? commerceI18n.t("commerce:m11aeb14fc2") : commerceI18n.t("commerce:m60575860cd")}</p>
      <button className="button button--outline" type="button" disabled={busy} onClick={() => resolveIntent(pending, true)}>{commerceI18n.t("commerce:m2c5d6dec09")}</button>
      <button className="button button--outline" type="button" disabled={busy} onClick={() => resolveIntent(pending)}>{commerceI18n.t("commerce:m5ed44ed1c5")}</button>
    </div>}
    <label className="refund-field">{commerceI18n.t("commerce:mf039bd8727")}{" "}<select value={filter} onChange={event => {
          setFilter(event.target.value);
          setPage(1);
        }}>
        <option value="ALL">{commerceI18n.t("commerce:mc62d2e6f39")}</option>
        <option value="ELIGIBLE">{commerceI18n.t("commerce:mabba2c6e85")}</option>
        <option value="REFUNDED">{commerceI18n.t("commerce:m772ecd8492")}</option>
      </select>
    </label>
    {result.loading && <LoadingState compact label={commerceI18n.t("commerce:md0e11f1ddc")} />}
    {result.error && <ErrorState title={commerceI18n.t("commerce:m9ec7564437")} message={result.error} onRetry={refresh} />}
    {result.list?.data.length === 0 && <EmptyState title={commerceI18n.t("commerce:m97cefa1fdd")} />}
    {result.list?.data.map(row => <article key={row.paymentId} className="service-management__card payment-panel">
      <h2>Booking {row.bookingCode}</h2>
      <dl className="refund-facts">
        <div><dt>{commerceI18n.t("commerce:mc42e697b56")}</dt><dd>{refundMoney(row.amount)} · {statusLabels[row.paymentStatus]}</dd></div>
        <div><dt>Booking</dt><dd>{row.bookingStatus === "CANCELLED" ? commerceI18n.t("commerce:mfe90dc3bca") : commerceI18n.t("commerce:m674870f600")}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m5e5204c507")}</dt><dd>{row.providerTransactionId ?? row.paymentId}</dd></div>
        <div><dt>{commerceI18n.t("commerce:mc5e5a57c59")}</dt><dd>{refundDate(row.paidAt ?? row.createdAt)}</dd></div>
      </dl>
      {row.refund ? <section className="refund-facts" aria-label={commerceI18n.t("commerce:me72a83bccb")}>
        <p><strong>{commerceI18n.t("commerce:m31e5df12d0")}</strong> · {refundMoney(row.refund.amount)} · {refundDate(row.refund.completedAt)}</p>
        {row.refund.reason && <p>{commerceI18n.t("commerce:mecdb468a6d")}{" "}{row.refund.reason}</p>}
        {row.refund.actorId && <p>{commerceI18n.t("commerce:m382efb78e2")}{" "}{row.refund.actorId}</p>}
        <p>{commerceI18n.t("commerce:mdadea634cb")}{" "}{row.refund.id}</p>
      </section> : <p>{row.eligibility.eligible ? commerceI18n.t("commerce:m2224cccbe9") : blockers[row.eligibility.blocker]}</p>}
      {manage && row.eligibility.eligible && <button className="button button--copper" type="button" disabled={Boolean(pending) || busy} onClick={() => setSelected(row)}>{commerceI18n.t("commerce:m18b3e190c7")}</button>}
      {api.invoices && <Link className="text-link" to={`/invoices/staff?q=${encodeURIComponent(row.paymentId)}`}>{commerceI18n.t("commerce:mbc1104068c")}</Link>}
      <Link className="text-link" to={`/services/manage/billing/${row.bookingId}`}>{commerceI18n.t("commerce:meaa7a09932")}</Link>
    </article>)}
    {result.list && (page > 1 || result.list.meta.hasMore) && <nav aria-label={commerceI18n.t("commerce:m0f4e22ff70")} className="pagination">
      <button className="button button--outline" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>{commerceI18n.t("commerce:md676ae2541")}</button>
      <span>{commerceI18n.t("commerce:pagination.page", { page: page })}</span>
      <button className="button button--outline" type="button" disabled={!result.list.meta.hasMore} onClick={() => setPage(page + 1)}>{commerceI18n.t("commerce:pagination.next")}</button>
    </nav>}
    {selected && <ConfirmRefund payment={selected} onClose={() => setSelected(null)} onConfirm={confirm} />}
  </div></section>;
}
export default function RefundsPage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  const [params] = useSearchParams();
  const bookingId = params.get("booking_id") ?? undefined;
  const role = String(user?.role ?? "").trim().toUpperCase();
  if (!roles.includes(role)) return <ErrorState title={commerceI18n.t("commerce:m31e41e086c")} />;
  if (!api.refunds) return <ErrorState message={commerceI18n.t("commerce:m14559e2b72")} />;
  return <RefundWorkspace key={JSON.stringify([user.id, bookingId])} user={user} role={role} bookingId={bookingId} />;
}

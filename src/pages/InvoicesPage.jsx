import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { canIssueInvoice, canReadOwnInvoices, canReadStaffInvoices, documentLabel, invoiceMoney, invoiceTime } from "../components/invoices/invoiceFormat";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { formatDateVN } from "../utils/date";
import "./invoices.css";
const statuses = {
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
export default function InvoicesPage({
  staff = false
}) {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  const [query] = useSearchParams();
  const booking = query.get("booking_id") ?? undefined;
  const initialSearch = staff ? (query.get("q") ?? "").slice(0, 120) : "";
  if (!(staff ? canReadStaffInvoices : canReadOwnInvoices)(user?.role)) return <ErrorState title={commerceI18n.t("commerce:m400400d611")} />;
  if (!api.invoices) return <ErrorState message={commerceI18n.t("commerce:mf3ca6c4e33")} />;
  return <InvoiceList key={JSON.stringify([user.id, staff, booking, initialSearch])} staff={staff} initialSearch={initialSearch} booking={booking} canIssue={staff && canIssueInvoice(user.role)} />;
}
function InvoiceList({
  staff,
  booking,
  canIssue,
  initialSearch
}) {
  useCommerceTranslation("commerce");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("ALL");
  const [input, setInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch.trim());
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  const [selected, setSelected] = useState(null);
  const [operation, setOperation] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    setResult({
      loading: true
    });
    const request = staff ? api.invoices.staffPayments({
      page,
      filter,
      q: search || undefined
    }) : api.invoices.ownList({
      page,
      booking_id: booking
    });
    request.then(list => {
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
  }, [staff, page, filter, search, booking, revision]);
  const refresh = () => setRevision(value => value + 1);
  async function issue(row, reconcile = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setSelected(null);
    setOperation(null);
    try {
      let invoice;
      if (reconcile) {
        const {
          data
        } = await api.invoices.staffPayments({
          page: 1,
          q: row.paymentId,
          filter: "ALL"
        });
        invoice = data.find(item => item.paymentId === row.paymentId)?.invoice;
        if (!invoice) {
          setOperation({
            row,
            get error() {
              return commerceI18n.t("commerce:m0bfc32be8b");
            }
          });
          return;
        }
      } else invoice = await api.invoices.issue(row.paymentId);
      setOperation({
        invoice
      });
      refresh();
    } catch (error) {
      const confirmed = error.status >= 400 && error.status < 500;
      setOperation({
        row: confirmed ? null : row,
        error: getErrorMessage(error)
      });
      if (confirmed) refresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <section className="section"><div className="container invoice-page">
    <h1>{staff ? commerceI18n.t("commerce:mb2233dc9dc") : commerceI18n.t("commerce:m99411e1cbb")}</h1>
    <p>{commerceI18n.t("commerce:m9d99c8d7ec")}</p>
    {booking && !staff && <Link className="text-link" to="/invoices">{commerceI18n.t("commerce:m512ee8e708")}</Link>}
    {staff && <form className="invoice-filter" onSubmit={event => {
        event.preventDefault();
        setSearch(input.trim());
        setPage(1);
        refresh();
      }}>
      <label>{commerceI18n.t("commerce:m54d9ee675b")}{" "}<input type="search" value={input} maxLength={120} onChange={event => setInput(event.target.value)} />
      </label>
      <label>{commerceI18n.t("commerce:mf039bd8727")}{" "}<select value={filter} onChange={event => {
            setFilter(event.target.value);
            setPage(1);
          }}>
          <option value="ALL">{commerceI18n.t("commerce:mc62d2e6f39")}</option><option value="ELIGIBLE">{commerceI18n.t("commerce:m5729979a75")}</option><option value="ISSUED">{commerceI18n.t("commerce:mcc7bee2a82")}</option>
        </select>
      </label>
      <button className="button button--outline" type="submit">{commerceI18n.t("commerce:m52341cc34c")}</button>
    </form>}
    {busy && <LoadingState compact label={commerceI18n.t("commerce:m48700f0671")} />}
    {operation?.invoice && <p role="status" className="inline-notice inline-notice--success">{commerceI18n.t("commerce:mcc7bee2a82")}{" "}{operation.invoice.invoiceNumber}.{" "}
      <Link to={`/invoices/staff/${operation.invoice.id}`}>{commerceI18n.t("commerce:m26feed254f")}</Link>
    </p>}
    {operation?.error && <div className="inline-notice inline-notice--warning" role="alert">
      <p>{operation.error}</p>
      {operation.row && <div className="invoice-actions">
        <button className="button button--outline" type="button" onClick={() => issue(operation.row, true)}>{commerceI18n.t("commerce:ma6d237c846")}</button>
        <button className="button button--outline" type="button" onClick={() => issue(operation.row)}>{commerceI18n.t("commerce:m5ed44ed1c5")}</button>
      </div>}
    </div>}
    {result.loading && <LoadingState compact label={commerceI18n.t("commerce:m8eae489fde")} />}
    {result.error && <ErrorState title={commerceI18n.t("commerce:m2ce2b8b783")} message={result.error} onRetry={refresh} />}
    {result.list?.data.length === 0 && <EmptyState title={staff ? commerceI18n.t("commerce:m97cefa1fdd") : commerceI18n.t("commerce:m824fc3b8f5")} />}
    {result.list?.data.map(row => staff ? <PaymentRecord key={row.paymentId} row={row} canIssue={canIssue} locked={busy || Boolean(operation?.row)} onSelect={() => setSelected(row)} /> : <InvoiceRecord key={row.id} row={row} />)}
    {result.list && (page > 1 || result.list.meta.hasMore) && <nav className="pagination" aria-label={commerceI18n.t("commerce:m013db72e3e")}>
      <button className="button button--outline" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>{commerceI18n.t("commerce:md676ae2541")}</button>
      <span>{commerceI18n.t("commerce:pagination.page", { page: page })}</span>
      <button className="button button--outline" type="button" disabled={!result.list.meta.hasMore} onClick={() => setPage(page + 1)}>{commerceI18n.t("commerce:pagination.next")}</button>
    </nav>}
    {selected && <ConfirmIssue row={selected} onClose={() => setSelected(null)} onIssue={() => issue(selected)} />}
  </div></section>;
}
function InvoiceRecord({
  row
}) {
  useCommerceTranslation("commerce");
  return <article className="invoice-record">
    <div><h2><Link className="text-link" to={`/invoices/${row.id}`}>{row.invoiceNumber}</Link></h2>
      <p>{documentLabel(row.documentType)} · Booking {row.bookingCode}</p></div>
    <dl className="invoice-facts">
      <div><dt>{row.documentType === "ROOM_PAYMENT" ? commerceI18n.t("commerce:m6a765d286a") : commerceI18n.t("commerce:m529fbadffd")}</dt><dd>{invoiceTime(row.transactionAt)}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m3ad6bb58ba")}</dt><dd>{invoiceTime(row.issuedAt)}</dd></div>
      <div><dt>{commerceI18n.t("commerce:mef70df3605")}</dt><dd>{invoiceMoney(row.amount)}</dd></div>
    </dl>
  </article>;
}
function PaymentRecord({
  row,
  canIssue,
  locked,
  onSelect
}) {
  useCommerceTranslation("commerce");
  return <article className="invoice-record">
    <h2>Booking {row.bookingCode}</h2>
    <dl className="invoice-facts">
      <div><dt>{commerceI18n.t("commerce:mc42e697b56")}</dt><dd>{invoiceMoney(row.amount)} · {statuses[row.status]}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m6a765d286a")}</dt><dd>{row.paidAt ? invoiceTime(row.paidAt) : commerceI18n.t("commerce:me751dd5f48")}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m772ecd8492")}</dt><dd>{invoiceMoney(row.refundedAmount)}</dd></div>
    </dl>
    <div className="invoice-actions">
      {row.invoice && <Link className="text-link" to={`/invoices/staff/${row.invoice.id}`}>{row.invoice.invoiceNumber}</Link>}
      {row.adjustment && <Link className="text-link" to={`/invoices/staff/${row.adjustment.id}`}>{commerceI18n.t("commerce:m37c5bf6bfd")}{" "}{row.adjustment.invoiceNumber}</Link>}
      {row.eligible && !row.invoice && canIssue && <button type="button" className="button button--copper" disabled={locked} onClick={onSelect}>{commerceI18n.t("commerce:m2cdeee1a2f")}</button>}
    </div>
  </article>;
}
function ConfirmIssue({
  row,
  onClose,
  onIssue
}) {
  useCommerceTranslation("commerce");
  const dialog = useDialogAccessibility({
    onClose
  });
  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal admin-modal--small" role="dialog" aria-modal="true" aria-labelledby="invoice-issue-title">
      <h2 id="invoice-issue-title">{commerceI18n.t("commerce:m0f02531923")}</h2>
      <p>{commerceI18n.t("commerce:m91a025114c")}{" "}{row.bookingCode}</p>
      <dl className="invoice-facts">
        <div><dt>{commerceI18n.t("commerce:m535f0adaf1")}</dt><dd>{invoiceMoney(row.amount)}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m6a765d286a")}</dt><dd>{invoiceTime(row.paidAt)}</dd></div>
        <div><dt>{commerceI18n.t("commerce:mf60b13b4be")}</dt><dd>{formatDateVN(row.checkInDate)} – {formatDateVN(row.checkOutDate)}</dd></div>
      </dl>
      {row.refundedAmount !== "0" && <p>{commerceI18n.t("commerce:m772ecd8492")}{" "}{invoiceMoney(row.refundedAmount)}{commerceI18n.t("commerce:mfda944e65d")}</p>}
      <div className="invoice-actions">
        <button className="button button--outline" type="button" onClick={onClose}>{commerceI18n.t("commerce:m8a09e03d20")}</button>
        <button className="button button--copper" type="button" onClick={onIssue}>{commerceI18n.t("commerce:mff0828c067")}</button>
      </div>
    </section>
  </div>;
}

import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { canIssueInvoice, canReadOwnInvoices, canReadStaffInvoices, documentLabel, invoiceMoney, invoiceTime } from "../components/invoices/invoiceFormat";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { formatDateVN } from "../utils/date";
import "./invoices.css";

const statuses = { SUCCEEDED: "Đã thanh toán", PENDING: "Đang xử lý", FAILED: "Thất bại" };

export default function InvoicesPage({ staff = false }) {
  const { user } = useAuth();
  const [query] = useSearchParams();
  const booking = query.get("booking_id") ?? undefined;
  const initialSearch = staff ? (query.get("q") ?? "").slice(0, 120) : "";
  if (!(staff ? canReadStaffInvoices : canReadOwnInvoices)(user?.role)) return <ErrorState title="Không có quyền xem chứng từ" />;
  if (!api.invoices) return <ErrorState message="Cần kết nối Booking Service để xem chứng từ." />;
  return <InvoiceList key={JSON.stringify([user.id, staff, booking, initialSearch])} staff={staff} initialSearch={initialSearch}
    booking={booking} canIssue={staff && canIssueInvoice(user.role)} />;
}

function InvoiceList({ staff, booking, canIssue, initialSearch }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("ALL");
  const [input, setInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch.trim());
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ loading: true });
  const [selected, setSelected] = useState(null);
  const [operation, setOperation] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    setResult({ loading: true });
    const request = staff
      ? api.invoices.staffPayments({ page, filter, q: search || undefined })
      : api.invoices.ownList({ page, booking_id: booking });
    request.then(
      (list) => { if (active) setResult({ list }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [staff, page, filter, search, booking, revision]);

  const refresh = () => setRevision((value) => value + 1);

  async function issue(row, reconcile = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setSelected(null);
    setOperation(null);
    try {
      let invoice;
      if (reconcile) {
        const { data } = await api.invoices.staffPayments({ page: 1, q: row.paymentId, filter: "ALL" });
        invoice = data.find((item) => item.paymentId === row.paymentId)?.invoice;
        if (!invoice) {
          setOperation({ row, error: "Chưa có chứng từ đã phát hành. Có thể gửi lại cùng yêu cầu." });
          return;
        }
      } else invoice = await api.invoices.issue(row.paymentId);
      setOperation({ invoice });
      refresh();
    } catch (error) {
      const confirmed = error.status >= 400 && error.status < 500;
      setOperation({ row: confirmed ? null : row, error: getErrorMessage(error) });
      if (confirmed) refresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <section className="section"><div className="container invoice-page">
    <h1>{staff ? "Phát hành chứng từ nội bộ" : "Chứng từ của tôi"}</h1>
    <p>Chứng từ thanh toán và hoàn tiền phòng MOCK của CloudStay.</p>
    {booking && !staff && <Link className="text-link" to="/invoices">Xem tất cả chứng từ</Link>}
    {staff && <form className="invoice-filter" onSubmit={(event) => {
      event.preventDefault(); setSearch(input.trim()); setPage(1); refresh();
    }}>
      <label>Mã booking, payment hoặc chứng từ
        <input type="search" value={input} maxLength={120} onChange={(event) => setInput(event.target.value)} />
      </label>
      <label>Lọc giao dịch
        <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
          <option value="ALL">Tất cả thanh toán</option><option value="ELIGIBLE">Chờ phát hành</option><option value="ISSUED">Đã phát hành</option>
        </select>
      </label>
      <button className="button button--outline" type="submit">Tìm giao dịch</button>
    </form>}
    {busy && <LoadingState compact label="Đang đối chiếu yêu cầu phát hành…" />}
    {operation?.invoice && <p role="status" className="inline-notice inline-notice--success">Đã phát hành {operation.invoice.invoiceNumber}.{" "}
      <Link to={`/invoices/staff/${operation.invoice.id}`}>Mở chứng từ vừa phát hành</Link>
    </p>}
    {operation?.error && <div className="inline-notice inline-notice--warning" role="alert">
      <p>{operation.error}</p>
      {operation.row && <div className="invoice-actions">
        <button className="button button--outline" type="button" onClick={() => issue(operation.row,true)}>Đối chiếu chứng từ</button>
        <button className="button button--outline" type="button" onClick={() => issue(operation.row)}>Gửi lại cùng yêu cầu</button>
      </div>}
    </div>}
    {result.loading && <LoadingState compact label="Đang tải danh sách…" />}
    {result.error && <ErrorState title="Không thể tải danh sách" message={result.error} onRetry={refresh} />}
    {result.list?.data.length === 0 && <EmptyState title={staff ? "Không có giao dịch phù hợp" : "Chưa có chứng từ đã phát hành"} />}
    {result.list?.data.map((row) => staff
      ? <PaymentRecord key={row.paymentId} row={row} canIssue={canIssue}
          locked={busy || Boolean(operation?.row)} onSelect={() => setSelected(row)} />
      : <InvoiceRecord key={row.id} row={row} />)}
    {result.list && (page > 1 || result.list.meta.hasMore) && <nav className="pagination" aria-label="Phân trang chứng từ">
      <button className="button button--outline" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page}</span>
      <button className="button button--outline" type="button" disabled={!result.list.meta.hasMore} onClick={() => setPage(page + 1)}>Trang sau</button>
    </nav>}
    {selected && <ConfirmIssue row={selected} onClose={() => setSelected(null)} onIssue={() => issue(selected)} />}
  </div></section>;
}

function InvoiceRecord({ row }) {
  return <article className="invoice-record">
    <div><h2><Link className="text-link" to={`/invoices/${row.id}`}>{row.invoiceNumber}</Link></h2>
      <p>{documentLabel(row.documentType)} · Booking {row.bookingCode}</p></div>
    <dl className="invoice-facts">
      <div><dt>{row.documentType === "ROOM_PAYMENT" ? "Ngày thanh toán" : "Ngày hoàn tiền"}</dt><dd>{invoiceTime(row.transactionAt)}</dd></div>
      <div><dt>Ngày phát hành</dt><dd>{invoiceTime(row.issuedAt)}</dd></div>
      <div><dt>Giá trị chứng từ</dt><dd>{invoiceMoney(row.amount)}</dd></div>
    </dl>
  </article>;
}

function PaymentRecord({ row, canIssue, locked, onSelect }) {
  return <article className="invoice-record">
    <h2>Booking {row.bookingCode}</h2>
    <dl className="invoice-facts">
      <div><dt>Thanh toán gốc</dt><dd>{invoiceMoney(row.amount)} · {statuses[row.status]}</dd></div>
      <div><dt>Ngày thanh toán</dt><dd>{row.paidAt ? invoiceTime(row.paidAt) : "Chưa thanh toán"}</dd></div>
      <div><dt>Đã hoàn</dt><dd>{invoiceMoney(row.refundedAmount)}</dd></div>
    </dl>
    <div className="invoice-actions">
      {row.invoice && <Link className="text-link" to={`/invoices/staff/${row.invoice.id}`}>{row.invoice.invoiceNumber}</Link>}
      {row.adjustment && <Link className="text-link" to={`/invoices/staff/${row.adjustment.id}`}>Điều chỉnh {row.adjustment.invoiceNumber}</Link>}
      {row.eligible && !row.invoice && canIssue && <button type="button" className="button button--copper"
        disabled={locked} onClick={onSelect}>Xem trước và phát hành</button>}
    </div>
  </article>;
}

function ConfirmIssue({ row, onClose, onIssue }) {
  const dialog = useDialogAccessibility({ onClose });
  return <div className="modal-backdrop" role="presentation">
    <section ref={dialog} tabIndex={-1} className="admin-modal admin-modal--small"
      role="dialog" aria-modal="true" aria-labelledby="invoice-issue-title">
      <h2 id="invoice-issue-title">Xác nhận phát hành</h2>
      <p>Chứng từ tiền phòng MOCK · Booking {row.bookingCode}</p>
      <dl className="invoice-facts">
        <div><dt>Số tiền gốc</dt><dd>{invoiceMoney(row.amount)}</dd></div>
        <div><dt>Ngày thanh toán</dt><dd>{invoiceTime(row.paidAt)}</dd></div>
        <div><dt>Lịch ở</dt><dd>{formatDateVN(row.checkInDate)} – {formatDateVN(row.checkOutDate)}</dd></div>
      </dl>
      {row.refundedAmount !== "0" && <p>Đã hoàn {invoiceMoney(row.refundedAmount)}. Hệ thống phát hành bản gốc và chứng từ điều chỉnh cùng lúc.</p>}
      <div className="invoice-actions">
        <button className="button button--outline" type="button" onClick={onClose}>Quay lại</button>
        <button className="button button--copper" type="button" onClick={onIssue}>Phát hành chứng từ</button>
      </div>
    </section>
  </div>;
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import { canReadOwnInvoices, canReadStaffInvoices, documentLabel, invoiceMoney, invoiceTime } from "../components/invoices/invoiceFormat";
import { useAuth } from "../contexts/AuthContext";
import { formatDateVN } from "../utils/date";
import "./invoices.css";

export default function InvoiceDetailPage({ staff = false }) {
  const { id } = useParams();
  const { user } = useAuth();
  if (!api.invoices) return <ErrorState message="Cần kết nối Booking Service để xem chứng từ." />;
  if (!(staff ? canReadStaffInvoices : canReadOwnInvoices)(user?.role)) {
    return <ErrorState title="Không có quyền xem chứng từ" />;
  }
  return <InvoiceDetail key={JSON.stringify([user.id, staff, id])} id={id} staff={staff} />;
}

function InvoiceDetail({ id, staff }) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    setResult({ loading: true });
    const read = staff ? api.invoices.staffDetail : api.invoices.ownDetail;
    read(id).then(
      (data) => { if (active) setResult({ data }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [id, staff, revision]);

  const base = staff ? "/invoices/staff" : "/invoices";
  return <section className="section"><div className="container invoice-page">
    <div className="invoice-actions invoice-screen-only">
      <Link className="text-link" to={base}>Về danh sách chứng từ</Link>
      {result.data && <button className="button button--outline" type="button" onClick={() => window.print()}>
        <Printer size={18} /> In / lưu PDF
      </button>}
    </div>
    {result.loading && <LoadingState label="Đang tải chứng từ…" />}
    {result.error && <ErrorState title="Không thể tải chứng từ" message={result.error}
      onRetry={() => setRevision((value) => value + 1)} />}
    {result.data && <InvoiceSheet {...result.data} base={base} staff={staff} />}
  </div></section>;
}

function InvoiceSheet({ document, related, reconciliation, base, staff }) {
  const adjustment = document.documentType === "REFUND_ADJUSTMENT";
  const refunded = reconciliation.refundedAmount !== "0";
  return <article className="invoice-print-sheet" aria-label="Chứng từ CloudStay">
    <header className="invoice-sheet-header">
      <div>
        <strong className="invoice-brand">CloudStay</strong>
        <h1>{documentLabel(document.documentType)}</h1>
        <p>Chứng từ nội bộ MOCK · Chỉ dùng cho giao dịch mô phỏng</p>
      </div>
      <div className="invoice-number"><span>Mã chứng từ</span><strong>{document.invoiceNumber}</strong></div>
    </header>
    <dl className="invoice-facts">
      <div><dt>Mã booking</dt><dd>{document.bookingCode}</dd></div>
      <div><dt>Ngày phát hành</dt><dd>{invoiceTime(document.issuedAt)}</dd></div>
      <div><dt>{adjustment ? "Ngày hoàn tiền" : "Ngày thanh toán"}</dt><dd>{invoiceTime(document.transactionAt)}</dd></div>
      <div><dt>Lịch ở lúc lập bản gốc</dt><dd>{formatDateVN(document.checkInDate)} – {formatDateVN(document.checkOutDate)}</dd></div>
      <div><dt>Trạng thái giao dịch</dt><dd>{adjustment ? "Đã hoàn tiền MOCK" : "Thanh toán MOCK đã thành công"}</dd></div>
      {adjustment && <div><dt>Mã giao dịch hoàn</dt><dd>{document.refundId}</dd></div>}
      {related && <div className={adjustment ? undefined : "invoice-screen-only"}><dt>{documentLabel(related.documentType)} liên quan</dt><dd>
        <span className="invoice-print-only">{related.invoiceNumber}</span>
        <Link className="text-link invoice-screen-only" to={`${base}/${related.id}`}>{related.invoiceNumber}</Link>
      </dd></div>}
    </dl>
    <table className="invoice-amounts">
      <thead><tr><th scope="col">Nội dung</th><th scope="col">Số tiền VND</th></tr></thead>
      <tbody><tr><th scope="row">{adjustment ? "Hoàn tiền phòng MOCK" : "Thanh toán tiền phòng MOCK"}</th>
        <td>{invoiceMoney(document.amount)}</td></tr></tbody>
      <tfoot><tr><th scope="row">Giá trị chứng từ</th><td>{invoiceMoney(document.amount)}</td></tr></tfoot>
    </table>
    {refunded && <section className="invoice-reconciliation invoice-screen-only" aria-label="Đối chiếu hiện tại">
      <h2>Đối chiếu hiện tại</h2>
      <dl className="invoice-facts">
        <div><dt>Đã thu ban đầu</dt><dd>{invoiceMoney(reconciliation.originalAmount)}</dd></div>
        <div><dt>Đã hoàn</dt><dd>{invoiceMoney(reconciliation.refundedAmount)}</dd></div>
        <div><dt>Thực thu</dt><dd>{invoiceMoney(reconciliation.netCollectedAmount)}</dd></div>
      </dl>
    </section>}
    <p className="invoice-note">Chứng từ ghi riêng tiền phòng MOCK. Phí dịch vụ xem tại tổng kết chi phí booking.</p>
    <Link className="text-link invoice-screen-only" to={staff
      ? `/services/manage/billing/${document.bookingId}` : `/booking/success/${document.bookingId}`}>Xem booking và tổng kết chi phí</Link>
  </article>;
}

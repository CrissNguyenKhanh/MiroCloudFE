import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import { canReadOwnInvoices, canReadStaffInvoices, documentLabel, invoiceMoney, invoiceTime } from "../components/invoices/invoiceFormat";
import { useAuth } from "../contexts/AuthContext";
import { formatDateVN } from "../utils/date";
import "./invoices.css";
export default function InvoiceDetailPage({
  staff = false
}) {
  useCommerceTranslation("commerce");
  const {
    id
  } = useParams();
  const {
    user
  } = useAuth();
  if (!api.invoices) return <ErrorState message={commerceI18n.t("commerce:mf3ca6c4e33")} />;
  if (!(staff ? canReadStaffInvoices : canReadOwnInvoices)(user?.role)) {
    return <ErrorState title={commerceI18n.t("commerce:m400400d611")} />;
  }
  return <InvoiceDetail key={JSON.stringify([user.id, staff, id])} id={id} staff={staff} />;
}
function InvoiceDetail({
  id,
  staff
}) {
  useCommerceTranslation("commerce");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  useEffect(() => {
    let active = true;
    setResult({
      loading: true
    });
    const read = staff ? api.invoices.staffDetail : api.invoices.ownDetail;
    read(id).then(data => {
      if (active) setResult({
        data
      });
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [id, staff, revision]);
  const base = staff ? "/invoices/staff" : "/invoices";
  return <section className="section"><div className="container invoice-page">
    <div className="invoice-actions invoice-screen-only">
      <Link className="text-link" to={base}>{commerceI18n.t("commerce:m97aea8e873")}</Link>
      {result.data && <button className="button button--outline" type="button" onClick={() => window.print()}>
        <Printer size={18} />{" "}{commerceI18n.t("commerce:md4073b7e54")}{" "}</button>}
    </div>
    {result.loading && <LoadingState label={commerceI18n.t("commerce:m6d0b79719c")} />}
    {result.error && <ErrorState title={commerceI18n.t("commerce:m830876e604")} message={result.error} onRetry={() => setRevision(value => value + 1)} />}
    {result.data && <InvoiceSheet {...result.data} base={base} staff={staff} />}
  </div></section>;
}
function InvoiceSheet({
  document,
  related,
  reconciliation,
  base,
  staff
}) {
  useCommerceTranslation("commerce");
  const adjustment = document.documentType === "REFUND_ADJUSTMENT";
  const refunded = reconciliation.refundedAmount !== "0";
  return <article className="invoice-print-sheet" aria-label={commerceI18n.t("commerce:mf7bd80736f")}>
    <header className="invoice-sheet-header">
      <div>
        <strong className="invoice-brand">CloudStay</strong>
        <h1>{documentLabel(document.documentType)}</h1>
        <p>{commerceI18n.t("commerce:m67eadee7b3")}</p>
      </div>
      <div className="invoice-number"><span>{commerceI18n.t("commerce:m3eecd20980")}</span><strong>{document.invoiceNumber}</strong></div>
    </header>
    <dl className="invoice-facts">
      <div><dt>{commerceI18n.t("commerce:m1d16a4e364")}</dt><dd>{document.bookingCode}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m3ad6bb58ba")}</dt><dd>{invoiceTime(document.issuedAt)}</dd></div>
      <div><dt>{adjustment ? commerceI18n.t("commerce:m529fbadffd") : commerceI18n.t("commerce:m6a765d286a")}</dt><dd>{invoiceTime(document.transactionAt)}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m5d58230b06")}</dt><dd>{formatDateVN(document.checkInDate)} – {formatDateVN(document.checkOutDate)}</dd></div>
      <div><dt>{commerceI18n.t("commerce:mdc51605519")}</dt><dd>{adjustment ? commerceI18n.t("commerce:m31e5df12d0") : commerceI18n.t("commerce:mf7d1183a86")}</dd></div>
      {adjustment && <div><dt>{commerceI18n.t("commerce:ma5bcd28b68")}</dt><dd>{document.refundId}</dd></div>}
      {related && <div className={adjustment ? undefined : "invoice-screen-only"}><dt>{documentLabel(related.documentType)}{" "}{commerceI18n.t("commerce:m0b34b32d17")}</dt><dd>
        <span className="invoice-print-only">{related.invoiceNumber}</span>
        <Link className="text-link invoice-screen-only" to={`${base}/${related.id}`}>{related.invoiceNumber}</Link>
      </dd></div>}
    </dl>
    <table className="invoice-amounts">
      <thead><tr><th scope="col">{commerceI18n.t("commerce:mabdf05335d")}</th><th scope="col">{commerceI18n.t("commerce:md5123f6f69")}</th></tr></thead>
      <tbody><tr><th scope="row">{adjustment ? commerceI18n.t("commerce:md1240713dc") : commerceI18n.t("commerce:mb102f702ad")}</th>
        <td>{invoiceMoney(document.amount)}</td></tr></tbody>
      <tfoot><tr><th scope="row">{commerceI18n.t("commerce:mef70df3605")}</th><td>{invoiceMoney(document.amount)}</td></tr></tfoot>
    </table>
    {refunded && <section className="invoice-reconciliation invoice-screen-only" aria-label={commerceI18n.t("commerce:m0f41bb5399")}>
      <h2>{commerceI18n.t("commerce:m0f41bb5399")}</h2>
      <dl className="invoice-facts">
        <div><dt>{commerceI18n.t("commerce:m7cfcf854fe")}</dt><dd>{invoiceMoney(reconciliation.originalAmount)}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m772ecd8492")}</dt><dd>{invoiceMoney(reconciliation.refundedAmount)}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m5d893fd2c7")}</dt><dd>{invoiceMoney(reconciliation.netCollectedAmount)}</dd></div>
      </dl>
    </section>}
    <p className="invoice-note">{commerceI18n.t("commerce:m2744514bda")}</p>
    <Link className="text-link invoice-screen-only" to={staff ? `/services/manage/billing/${document.bookingId}` : `/booking/success/${document.bookingId}`}>{commerceI18n.t("commerce:m92b00ff123")}</Link>
  </article>;
}

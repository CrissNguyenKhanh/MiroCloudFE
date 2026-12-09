import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../../api";
import { ErrorState, LoadingState } from "../common/States";
import { formatCurrency } from "../../utils/date";
import "./billingSummary.css";
const statusLabels = {
  get PAID() {
    return commerceI18n.t("commerce:m83230affd7");
  },
  get UNPAID() {
    return commerceI18n.t("commerce:m42b7834a44");
  },
  get NOT_DUE() {
    return commerceI18n.t("commerce:mb15656fe60");
  }
};
function MoneyRow({
  label,
  amount,
  field
}) {
  useCommerceTranslation("commerce");
  return <div className="billing-summary__amount"><dt>{label}</dt><dd data-billing={field}>{formatCurrency(amount)}</dd></div>;
}
export default function BillingSummary({
  bookingId,
  staff = false,
  revision
}) {
  useCommerceTranslation("commerce");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  useEffect(() => {
    if (!api.bookingBilling) return undefined;
    let active = true;
    const read = staff ? api.bookingBilling.getStaff : api.bookingBilling.getOwn;
    setResult({
      loading: true
    });
    read(bookingId).then(summary => {
      if (active) setResult({
        summary
      });
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [bookingId, staff, attempt, revision]);
  const retry = () => setAttempt(current => current + 1);
  if (!api.bookingBilling) return <ErrorState message={commerceI18n.t("commerce:m3a597dae58")} />;
  if (result.loading) return <LoadingState compact label={commerceI18n.t("commerce:m6c0ab05f70")} />;
  if (result.error) return <ErrorState title={commerceI18n.t("commerce:m5e46f14627")} message={result.error} onRetry={retry} />;
  const {
    room,
    services,
    totals
  } = result.summary;
  return <div className="billing-summary">
      <section aria-label={commerceI18n.t("commerce:m4305235b03")}>
        <h3>{commerceI18n.t("commerce:m4305235b03")}</h3>
        <p>{statusLabels[room.status]}</p>
        <dl>
          {room.discountAmount > 0 && <>
            <MoneyRow label={commerceI18n.t("commerce:m630a21b588")} amount={room.originalRoomAmount} field="room-original" />
            <MoneyRow label={commerceI18n.t("commerce:m82c37115b4")} amount={room.discountAmount} field="room-discount" />
          </>}
          <MoneyRow label={room.discountAmount > 0 ? commerceI18n.t("commerce:m6dab384c22") : commerceI18n.t("commerce:m6e1b237138")} amount={room.bookedAmount} field="room-booked" />
          <MoneyRow label={commerceI18n.t("commerce:m00cc4d400b")} amount={room.chargedAmount} />
          {room.refundedAmount > 0 ? <>
            <MoneyRow label={commerceI18n.t("commerce:m17bd0876b2")} amount={room.grossPaidAmount} field="room-gross" />
            <MoneyRow label={commerceI18n.t("commerce:ma74a26cb82")} amount={room.refundedAmount} field="room-refunded" />
            <MoneyRow label={commerceI18n.t("commerce:m6fbbd8f9a8")} amount={room.netPaidAmount} field="room-paid" />
          </> : <MoneyRow label={commerceI18n.t("commerce:m74e0483f0d")} amount={room.paidAmount} field="room-paid" />}
          <MoneyRow label={commerceI18n.t("commerce:m51e0723e86")} amount={room.dueAmount} />
        </dl>
      </section>
      <section aria-label={commerceI18n.t("commerce:md345bbc699")}>
        <h3>{commerceI18n.t("commerce:md345bbc699")}</h3>
        <p>{statusLabels[services.status]}</p>
        {services.items.length ? <ul className="billing-summary__items">
          {services.items.map(item => <li key={item.id}>
            <div><strong>{item.serviceName}</strong><span>{item.quantity}{" "}{commerceI18n.t("commerce:m67fba2f357")}{" "}{formatCurrency(item.unitPrice)}</span></div>
            <strong>{formatCurrency(item.totalAmount)}</strong>
          </li>)}
        </ul> : <p>{commerceI18n.t("commerce:m8038e7f278")}</p>}
        <dl>
          <MoneyRow label={commerceI18n.t("commerce:m17dc85e0e2")} amount={services.chargedAmount} field="service-charge" />
          <MoneyRow label={commerceI18n.t("commerce:me214ba25d4")} amount={services.dueAmount} field="service-due" />
        </dl>
        {services.dueAmount > 0 && <p>{commerceI18n.t("commerce:mb70cffb5fe")}</p>}
      </section>
      <section aria-label={commerceI18n.t("commerce:mddd4aecd52")}>
        <h3>{commerceI18n.t("commerce:mddd4aecd52")}</h3>
        <dl>
          <MoneyRow label={commerceI18n.t("commerce:m18fa67530d")} amount={totals.chargedAmount} field="total-charge" />
          <MoneyRow label={room.refundedAmount > 0 ? commerceI18n.t("commerce:m5d893fd2c7") : commerceI18n.t("commerce:m83230affd7")} amount={totals.paidAmount} field="total-paid" />
          <MoneyRow label={commerceI18n.t("commerce:m42b7834a44")} amount={totals.dueAmount} field="total-due" />
        </dl>
        <button className="button button--outline" type="button" onClick={retry}>{commerceI18n.t("commerce:mf7a7a57e07")}</button>
      </section>
    </div>;
}

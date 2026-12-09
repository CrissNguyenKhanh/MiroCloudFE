import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { formatCurrency, formatDateVN } from '../../utils/date';
import { calculateStayPrice } from '../../utils/booking';

export default function PriceSummary({
  room,
  checkIn,
  checkOut,
  quote
}) {
  useCommerceTranslation("commerce");
  const pricing = calculateStayPrice(room, checkIn, checkOut);
  const baseTotal = Number.isFinite(Number(room?.stay?.totalPrice))
    ? Number(room.stay.totalPrice)
    : pricing.total;
  return <div className="price-summary">
      <div>
        <span>{commerceI18n.t("commerce:mcb8ace7067")}</span>
        <strong>{formatDateVN(checkIn)}</strong>
      </div>
      <div>
        <span>{commerceI18n.t("commerce:m1a20055dec")}</span>
        <strong>{formatDateVN(checkOut)}</strong>
      </div>
      {!quote && <div>
        <span>{formatCurrency(pricing.nightlyRate)}{" "}{commerceI18n.t("commerce:m67fba2f357")}{" "}{pricing.nights}{" "}{commerceI18n.t("commerce:me681e5aefa")}</span>
        <strong>{formatCurrency(baseTotal)}</strong>
      </div>}
      {quote && <>
        <div><span>{commerceI18n.t("commerce:md7a295f81b")}</span><strong data-pricing="original">{formatCurrency(Number(quote.pricing.originalAmount))}</strong></div>
        <div><span>{commerceI18n.t("commerce:m1ec5af5ce2")}</span><strong data-pricing="discount">{formatCurrency(Number(quote.pricing.discountAmount))}</strong></div>
      </>}
      <div className="price-summary__total">
        <span>{quote ? commerceI18n.t("commerce:mc9f9b8b392") : commerceI18n.t("commerce:m39b9415213")}</span>
        <strong data-pricing="final">{quote ? formatCurrency(Number(quote.pricing.finalAmount)) : formatCurrency(baseTotal)}</strong>
      </div>
      {quote?.estimatedPoints != null && <p>{commerceI18n.t("commerce:m2e608f3c88")}{" "}{quote.estimatedPoints}{" "}{commerceI18n.t("commerce:mda6b0dc65b")}</p>}
      <p>{commerceI18n.t("commerce:m065237e082")}</p>
    </div>;
}

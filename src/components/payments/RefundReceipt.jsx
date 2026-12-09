import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../../api";
import { ErrorState, LoadingState } from "../common/States";
const vnd = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  style: "currency",
  currency: "VND"
});
export const refundMoney = amount => vnd().format(BigInt(amount));
export const refundDate = value => new Intl.DateTimeFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh"
}).format(new Date(value));
export default function RefundReceipt({
  bookingId,
  revision
}) {
  useCommerceTranslation("commerce");
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  useEffect(() => {
    let active = true;
    setResult({
      loading: true
    });
    api.refunds.getOwn(bookingId).then(refund => {
      if (active) setResult({
        refund
      });
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [bookingId, revision, retry]);
  if (result.loading) return <LoadingState compact label={commerceI18n.t("commerce:mef99fec777")} />;
  if (result.error) return <ErrorState title={commerceI18n.t("commerce:mc10c7fd28e")} message={result.error} onRetry={() => setRetry(attempt => attempt + 1)} />;
  if (!result.refund) return null;
  return <section aria-label={commerceI18n.t("commerce:mf1ce7f8a35")} className="payment-panel">
    <h2>{commerceI18n.t("commerce:m31e5df12d0")}</h2>
    <p>{commerceI18n.t("commerce:mcbd1571039")}{" "}{refundMoney(result.refund.amount)}{" "}{commerceI18n.t("commerce:ma149aa3cd4")}{" "}{refundDate(result.refund.completedAt)}{commerceI18n.t("commerce:m941c418cc8")}</p>
  </section>;
}

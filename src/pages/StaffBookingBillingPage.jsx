import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { Link, useParams } from "react-router-dom";
import BillingSummary from "../components/billing/BillingSummary";
import { ErrorState } from "../components/common/States";
import { canManageOrders } from "../components/services/orderManagement";
import { useAuth } from "../contexts/AuthContext";
export default function StaffBookingBillingPage() {
  useCommerceTranslation("commerce");
  const {
    bookingId
  } = useParams();
  const {
    user
  } = useAuth();
  return <section className="section"><div className="container service-management">
      {canManageOrders(user?.role) ? <>
        <Link className="text-link" to="/services/manage">{commerceI18n.t("commerce:m2878126e4a")}</Link>
        <h1>{commerceI18n.t("commerce:mfce84cf8e4")}</h1>
        <Link className="text-link" to={`/payments/refunds?booking_id=${encodeURIComponent(bookingId)}`}>{commerceI18n.t("commerce:m0ccc8d3482")}</Link>
        <BillingSummary key={JSON.stringify([user.id, bookingId])} bookingId={bookingId} staff />
      </> : <ErrorState title={commerceI18n.t("commerce:m1c6ba8de8b")} message={commerceI18n.t("commerce:m478d0a0080")} />}
    </div></section>;
}

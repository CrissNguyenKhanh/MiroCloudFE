import { Link, useParams } from "react-router-dom";
import BillingSummary from "../components/billing/BillingSummary";
import { ErrorState } from "../components/common/States";
import { canManageOrders } from "../components/services/orderManagement";
import { useAuth } from "../contexts/AuthContext";

export default function StaffBookingBillingPage() {
  const { bookingId } = useParams();
  const { user } = useAuth();
  return (
    <section className="section"><div className="container service-management">
      {canManageOrders(user?.role) ? <>
        <Link className="text-link" to="/services/manage">Về danh sách đơn</Link>
        <h1>Tổng kết chi phí booking</h1>
        <Link className="text-link" to={`/payments/refunds?booking_id=${encodeURIComponent(bookingId)}`}>Giao dịch và hoàn tiền</Link>
        <BillingSummary key={JSON.stringify([user.id, bookingId])} bookingId={bookingId} staff />
      </> : <ErrorState title="Không có quyền" message="Tài khoản này không có quyền xem chi phí booking." />}
    </div></section>
  );
}

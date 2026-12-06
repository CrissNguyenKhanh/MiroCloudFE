import { api } from "../api";
import { ErrorState } from "../components/common/States";
import { canViewOwnOrders } from "../components/services/orderManagement";
import ServiceOrderList from "../components/services/ServiceOrderList";
import { useAuth } from "../contexts/AuthContext";
import "./serviceOrderManagement.css";

export default function MyServiceOrdersPage() {
  const { user } = useAuth();
  return <section className="section"><div className="container">
    {api.serviceOrders && !canViewOwnOrders(user?.role)
      ? <ErrorState title="Không có quyền" message="Tài khoản này không có quyền xem đơn dịch vụ cá nhân." />
      : <ServiceOrderList key={user?.id} />}
  </div></section>;
}

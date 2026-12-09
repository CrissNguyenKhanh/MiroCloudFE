import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { api } from "../api";
import { ErrorState } from "../components/common/States";
import { canViewOwnOrders } from "../components/services/orderManagement";
import ServiceOrderList from "../components/services/ServiceOrderList";
import { useAuth } from "../contexts/AuthContext";
import "./serviceOrderManagement.css";
export default function MyServiceOrdersPage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  return <section className="section"><div className="container">
    {api.serviceOrders && !canViewOwnOrders(user?.role) ? <ErrorState title={commerceI18n.t("commerce:m1c6ba8de8b")} message={commerceI18n.t("commerce:m5c192f4598")} /> : <ServiceOrderList key={user?.id} />}
  </div></section>;
}

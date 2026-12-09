import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import { useAuth } from "../contexts/AuthContext";
import ServiceOrderStatus from "../components/services/ServiceOrderStatus";
import { formatCurrency } from "../utils/date";
import "./serviceOrdering.css";
function Receipt({
  orderId,
  userId
}) {
  useCommerceTranslation("commerce");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  const {
    state
  } = useLocation();
  useEffect(() => {
    let active = true;
    api.serviceOrders.getOwn(orderId).then(order => {
      if (active) setResult({
        order
      });
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [orderId, attempt]);
  if (result.loading) return <LoadingState label={commerceI18n.t("commerce:mcf8da5edfe")} />;
  if (result.error) return <ErrorState message={result.error} onRetry={() => {
    setResult({
      loading: true
    });
    setAttempt(value => value + 1);
  }} />;
  const {
    order
  } = result;
  return <div className="service-order__form">
      <h1>{commerceI18n.t("commerce:m74c73322be")}</h1>
      {order.status && <ServiceOrderStatus status={order.status} />}
      {state?.priceChanged && state.userId === userId && state.orderId === order.id && <p role="status" className="inline-notice">{commerceI18n.t("commerce:m75d6a48d72")}</p>}
      <dl className="service-order__receipt">
        <div><dt>{commerceI18n.t("commerce:m2c50939960")}</dt><dd>{order.serviceName}</dd></div>
        <div><dt>{commerceI18n.t("commerce:me67a0987de")}</dt><dd>{order.id}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m726b6774ae")}</dt><dd>{order.bookingId}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m35d3f8b676")}</dt><dd>{order.quantity}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m59c7ad806b")}</dt><dd>{formatCurrency(order.unitPrice)}</dd></div>
        <div><dt>{commerceI18n.t("commerce:mde995d8367")}</dt><dd>{formatCurrency(order.totalAmount)}</dd></div>
      </dl>
    </div>;
}
export default function ServiceOrderResultPage() {
  useCommerceTranslation("commerce");
  const {
    orderId
  } = useParams();
  const {
    user
  } = useAuth();
  return <section className="section service-order">
      <div className="container">
        <Link className="text-link" to="/services">{commerceI18n.t("commerce:m6bfdffb4b3")}</Link>
        {api.serviceOrders && user?.id ? <Receipt key={JSON.stringify([user.id, orderId])} orderId={orderId} userId={user.id} /> : <ErrorState message={commerceI18n.t("commerce:m0429a79272")} />}
      </div>
    </section>;
}

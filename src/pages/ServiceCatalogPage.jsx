import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import ServiceCatalogCard from "../components/services/ServiceCatalogCard";
function CatalogContent({
  catalog
}) {
  useCommerceTranslation("commerce");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    state: "loading"
  });
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const items = await catalog.list();
        if (active) setResult({
          state: "loaded",
          items
        });
      } catch {
        if (active) setResult({
          state: "error"
        });
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [attempt, catalog]);
  if (result.state === "loading") return <LoadingState label={commerceI18n.t("commerce:m45e473edfc")} />;
  if (result.state === "error") return <ErrorState title={commerceI18n.t("commerce:m480e8e97d7")} message={commerceI18n.t("commerce:m2f1d18ee9d")} onRetry={() => {
    setResult({
      state: "loading"
    });
    setAttempt(value => value + 1);
  }} />;
  if (result.items.length === 0) return <EmptyState title={commerceI18n.t("commerce:m6e08b3999a")} />;
  return <div className="room-grid service-catalog-grid">
      {result.items.map(service => <ServiceCatalogCard key={service.id} service={service} action={api.serviceOrders && <Link className="button button--outline" to={`/services/${service.id}/order`}>{commerceI18n.t("commerce:m01abc8f885")}</Link>} />)}
    </div>;
}
export default function ServiceCatalogPage() {
  useCommerceTranslation("commerce");
  return <section className="section service-catalog" aria-labelledby="service-catalog-title">
      <div className="container">
        <h1 id="service-catalog-title">{commerceI18n.t("commerce:mbc8f118e13")}</h1>
        {api.serviceCatalog ? <CatalogContent catalog={api.serviceCatalog} /> : <ErrorState title={commerceI18n.t("commerce:m480e8e97d7")} message={commerceI18n.t("commerce:m3af6111664")} />}
      </div>
    </section>;
}

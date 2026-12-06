import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import ServiceCatalogCard from "../components/services/ServiceCatalogCard";

function CatalogContent({ catalog }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ state: "loading" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const items = await catalog.list();
        if (active) setResult({ state: "loaded", items });
      } catch {
        if (active) setResult({ state: "error" });
      }
    }
    load();
    return () => { active = false; };
  }, [attempt, catalog]);

  if (result.state === "loading") return <LoadingState label="Đang tải danh mục dịch vụ…" />;
  if (result.state === "error") return (
    <ErrorState title="Không thể tải danh mục dịch vụ" message="Vui lòng thử lại."
      onRetry={() => { setResult({ state: "loading" }); setAttempt((value) => value + 1); }} />
  );
  if (result.items.length === 0) return <EmptyState title="Chưa có dịch vụ" />;
  return (
    <div className="room-grid service-catalog-grid">
      {result.items.map((service) => (
        <ServiceCatalogCard key={service.id} service={service} action={api.serviceOrders && (
          <Link className="button button--outline" to={`/services/${service.id}/order`}>Đặt dịch vụ</Link>
        )} />
      ))}
    </div>
  );
}

export default function ServiceCatalogPage() {
  return (
    <section className="section service-catalog" aria-labelledby="service-catalog-title">
      <div className="container">
        <h1 id="service-catalog-title">Dịch vụ khách sạn</h1>
        {api.serviceCatalog ? <CatalogContent catalog={api.serviceCatalog} /> : (
          <ErrorState title="Không thể tải danh mục dịch vụ" message="Danh mục cần kết nối tới Booking Service." />
        )}
      </div>
    </section>
  );
}

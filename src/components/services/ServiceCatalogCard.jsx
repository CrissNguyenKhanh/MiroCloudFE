import { useState } from "react";
import { ImageOff } from "lucide-react";
import { formatCurrency } from "../../utils/date";
import "../../pages/serviceCatalog.css";

export function ServiceImage({ url, name }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="room-card__image-link service-card__media">
      {url && !broken ? (
        <img src={url} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        <span className="service-card__placeholder"><ImageOff aria-hidden="true" /> Chưa có ảnh</span>
      )}
    </div>
  );
}

export default function ServiceCatalogCard({ service, action }) {
  const available = service.availabilityStatus === "AVAILABLE";
  return (
    <article className="room-card service-card">
      <ServiceImage key={service.imageUrl} url={service.imageUrl} name={service.name} />
      <div className="room-card__body">
        <h2>{service.name}</h2>
        <p>{service.description}</p>
        <div className="room-card__footer">
          <strong>{formatCurrency(service.priceAmount)}</strong>
          <span className={`status-badge status-badge--${available ? "confirmed" : "cancelled"}`}>
            {available ? "Đang khả dụng" : "Tạm không khả dụng"}
          </span>
        </div>
        {available && action}
      </div>
    </article>
  );
}

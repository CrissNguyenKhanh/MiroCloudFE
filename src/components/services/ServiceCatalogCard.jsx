import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { formatCurrency } from "../../utils/date";
import "../../pages/serviceCatalog.css";
export function ServiceImage({
  url,
  name
}) {
  useCommerceTranslation("commerce");
  const [broken, setBroken] = useState(false);
  return <div className="room-card__image-link service-card__media">
      {url && !broken ? <img src={url} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : <span className="service-card__placeholder"><ImageOff aria-hidden="true" />{" "}{commerceI18n.t("commerce:m5ca4e1c4e1")}</span>}
    </div>;
}
export default function ServiceCatalogCard({
  service,
  action
}) {
  useCommerceTranslation("commerce");
  const available = service.availabilityStatus === "AVAILABLE";
  return <article className="room-card service-card">
      <ServiceImage key={service.imageUrl} url={service.imageUrl} name={service.name} />
      <div className="room-card__body">
        <h2>{service.name}</h2>
        <p>{service.description}</p>
        <div className="room-card__footer">
          <strong>{formatCurrency(service.priceAmount)}</strong>
          <span className={`status-badge status-badge--${available ? "confirmed" : "cancelled"}`}>
            {available ? commerceI18n.t("commerce:m2bda15ec44") : commerceI18n.t("commerce:m3088d4f2be")}
          </span>
        </div>
        {available && action}
      </div>
    </article>;
}

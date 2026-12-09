import commerceI18n from "../../i18n";
import { ApiError } from "../errors";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function approvedImage(value, imageHosts) {
  if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port && !/[?#]/.test(url.href) && imageHosts.has(url.hostname)) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}
function invalidResponse() {
  return new ApiError(commerceI18n.t("commerce:me6a2141875"), {
    code: "INVALID_RESPONSE"
  });
}
export function mapService(item, imageHosts) {
  if (typeof item?.id !== "string" || !uuid.test(item.id) || typeof item.name !== "string" || !item.name.trim() || [...item.name].length > 120 || typeof item.description !== "string" || !item.description.trim() || [...item.description].length > 1000 || !Number.isInteger(item.price_amount) || item.price_amount < 0 || item.price_amount > 2_147_483_647 || item.currency !== "VND" || !["AVAILABLE", "UNAVAILABLE"].includes(item.availability_status)) {
    throw invalidResponse();
  }
  return {
    id: item.id,
    name: item.name,
    imageUrl: approvedImage(item.image_url, imageHosts),
    description: item.description,
    priceAmount: item.price_amount,
    currency: item.currency,
    availabilityStatus: item.availability_status
  };
}
export function createServiceCatalogHttpApi(request, approvedHosts = []) {
  const imageHosts = new Set(approvedHosts);
  return {
    async list() {
      const response = await request("/api/v1/services", {
        preserveEnvelope: true,
        anonymous: true
      });
      if (!Array.isArray(response?.data)) throw invalidResponse();
      return response.data.map(item => mapService(item, imageHosts));
    }
  };
}

import commerceI18n from "../i18n";
import { ApiError } from "./errors";
const raw = import.meta.env ?? {};
export const apiConfig = {
  useMock: raw.VITE_USE_MOCK_API !== "false",
  identityBaseUrl: raw.VITE_IDENTITY_API_URL?.replace(/\/$/, "") ?? "",
  bookingBaseUrl: raw.VITE_BOOKING_API_URL?.replace(/\/$/, "") ?? "",
  notificationBaseUrl: raw.VITE_NOTIFICATION_API_URL?.replace(/\/$/, "") ?? "",
  timeoutMs: Number(raw.VITE_API_TIMEOUT_MS) || 30_000,
  catalogImageHosts: (raw.VITE_SERVICE_CATALOG_IMAGE_HOSTS ?? "").split(",").map(host => host.trim().toLowerCase()).filter(Boolean)
};
export function assertRealApiConfig() {
  const missing = [];
  if (!apiConfig.identityBaseUrl) {
    missing.push("VITE_IDENTITY_API_URL");
  }
  if (!apiConfig.bookingBaseUrl) {
    missing.push("VITE_BOOKING_API_URL");
  }
  if (!apiConfig.notificationBaseUrl) {
    missing.push("VITE_NOTIFICATION_API_URL");
  }
  if (missing.length) {
    throw new ApiError(commerceI18n.t("commerce:m8ce1df75c0", {
      value0: missing.join(", ")
    }), {
      code: "MISSING_API_CONFIG"
    });
  }
}

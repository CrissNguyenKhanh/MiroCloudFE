import { createHttpClient } from "../client";
import { apiConfig } from "../config";
import { createBookingBillingHttpApi } from "./bookingBilling";
import { createBookingsHttpApi } from "./bookings";
import { createAmenitiesHttpApi } from "./amenities";
import { createContentHttpApi } from "./content";
import { createPromotionsHttpApi } from "./promotions";
import { createInvoicesHttpApi } from "./invoices";
import { createIdentityHttpApi } from "./identity";
import { createLoyaltyHttpApi } from "./loyalty";
import { createMembershipHttpApi } from "./membership";
import { createMediaHttpApi } from "./media";
import { createNotificationsHttpApi } from "./notifications";
import { createOperationsHttpApi } from "./operations";
import { createPaymentsHttpApi } from "./payments";
import { createRevenueHttpApi } from "./revenue";
import { createRefundHttpApi } from "./refunds";
import { createReviewsHttpApi } from "./reviews";
import { createRoomsHttpApi } from "./rooms";
import { createSupportHttpApi } from "./support";
import { createServiceCatalogHttpApi } from "./serviceCatalog";
import { createServiceCatalogAdminHttpApi } from "./serviceCatalogAdmin";
import { createServiceOrdersHttpApi } from "./serviceOrders";

export function createHttpApi(config = apiConfig) {
  const timeoutMs = config.timeoutMs ?? apiConfig.timeoutMs;
  const identityRequest = createHttpClient({
    baseUrl: config.identityBaseUrl ?? "",
    timeoutMs,
  });
  const bookingRequest = createHttpClient({
    baseUrl: config.bookingBaseUrl ?? "",
    timeoutMs,
  });
  const notificationRequest = createHttpClient({
    baseUrl: config.notificationBaseUrl ?? "",
    timeoutMs,
  });

  return {
    identity: createIdentityHttpApi(identityRequest),
    rooms: createRoomsHttpApi(bookingRequest),
    serviceCatalog: createServiceCatalogHttpApi(bookingRequest, config.catalogImageHosts),
    serviceCatalogAdmin: createServiceCatalogAdminHttpApi(bookingRequest, config.catalogImageHosts),
    serviceOrders: createServiceOrdersHttpApi(bookingRequest),
    amenities: createAmenitiesHttpApi(bookingRequest),
    bookings: createBookingsHttpApi(bookingRequest),
    bookingBilling: createBookingBillingHttpApi(bookingRequest),
    payments: createPaymentsHttpApi(bookingRequest),
    membership: createMembershipHttpApi(bookingRequest),
    promotions: createPromotionsHttpApi(bookingRequest),
    invoices: createInvoicesHttpApi(bookingRequest),
    refunds: createRefundHttpApi(bookingRequest),
    revenue: createRevenueHttpApi(bookingRequest),
    loyalty: createLoyaltyHttpApi(bookingRequest),
    media: createMediaHttpApi(bookingRequest),
    reviews: createReviewsHttpApi(bookingRequest),
    notifications: createNotificationsHttpApi(notificationRequest),
    support: createSupportHttpApi(identityRequest),
    content: createContentHttpApi(identityRequest),
    operations: createOperationsHttpApi(bookingRequest),
  };
}

export const httpApi = createHttpApi();

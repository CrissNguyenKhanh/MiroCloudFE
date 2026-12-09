import { createHttpClient } from "../client";
import { apiConfig } from "../config";
import { createBookingsHttpApi } from "./bookings";
import { createAmenitiesHttpApi } from "./amenities";
import { createContentHttpApi } from "./content";
import { createIdentityHttpApi } from "./identity";
import { createMediaHttpApi } from "./media";
import { createNotificationsHttpApi } from "./notifications";
import { createOperationsHttpApi } from "./operations";
import { createPaymentsHttpApi } from "./payments";
import { createReviewsHttpApi } from "./reviews";
import { createRoomsHttpApi } from "./rooms";
import { createSupportHttpApi } from "./support";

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
    amenities: createAmenitiesHttpApi(bookingRequest),
    bookings: createBookingsHttpApi(bookingRequest),
    payments: createPaymentsHttpApi(bookingRequest),
    media: createMediaHttpApi(bookingRequest),
    reviews: createReviewsHttpApi(bookingRequest),
    notifications: createNotificationsHttpApi(notificationRequest),
    support: createSupportHttpApi(identityRequest),
    content: createContentHttpApi(identityRequest),
    operations: createOperationsHttpApi(bookingRequest),
  };
}

export const httpApi = createHttpApi();

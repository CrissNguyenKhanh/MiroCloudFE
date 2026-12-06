import { expect, test } from "vitest";
import { paymentIntentSlot, readPaymentIntent, storePaymentIntent } from "./paymentIntentStorage";

test("keeps intents isolated by authenticated user, booking, and backend target", () => {
  sessionStorage.clear();
  const config = { useMock: false, bookingBaseUrl: "http://booking-a" };
  const slot = paymentIntentSlot("user-a", "booking-a", config);
  storePaymentIntent(slot, "persistent-key");
  expect(readPaymentIntent(paymentIntentSlot("user-a", "booking-a", config))).toBe("persistent-key");
  expect(readPaymentIntent(paymentIntentSlot("user-b", "booking-a", config))).toBeNull();
  expect(readPaymentIntent(paymentIntentSlot("user-a", "booking-b", config))).toBeNull();
  expect(readPaymentIntent(paymentIntentSlot("user-a", "booking-a", { ...config, useMock: true }))).toBeNull();
  expect(readPaymentIntent(paymentIntentSlot("user-a", "booking-a", {
    ...config, bookingBaseUrl: "http://booking-b",
  }))).toBeNull();
  storePaymentIntent(slot, null);
  expect(readPaymentIntent(slot)).toBeNull();
  expect(() => storePaymentIntent(null, "persistent-key")).toThrow();
});

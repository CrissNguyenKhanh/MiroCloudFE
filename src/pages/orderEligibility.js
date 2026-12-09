import { isFutureDate } from "../utils/date";

export function eligibleBookings(bookings) {
  return bookings.filter((booking) => booking.status === "confirmed" && isFutureDate(booking.checkOutDate));
}

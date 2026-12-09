const prefix = "cloudstay:booking-pending:";
export const pendingBookingKey = (userId,base) => prefix+JSON.stringify([userId,base]);

export function readPendingBooking(key) {
  try {
    const saved=JSON.parse(sessionStorage.getItem(key));
    return saved?.intent?.key && saved.payload?.priceConfirmation ? saved : null;
  } catch {
    return null;
  }
}

export function savePendingBooking(key,value) {
  sessionStorage.setItem(key,JSON.stringify(value));
}

export function clearPendingBooking(key) {
  try { sessionStorage.removeItem(key); } catch { /* Retrying uses the same committed intent. */ }
}

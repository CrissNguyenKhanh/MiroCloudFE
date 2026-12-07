import { addDays, HOTEL_TIME_ZONE, parseISODate, todayISO } from "../../utils/date";

export const businessTimezone = HOTEL_TIME_ZONE;
export { addDays as shiftRevenueDate };
export const earliestRevenueDate = "1900-01-01";
export const latestRevenueEndDate = "9998-12-30";
const dayMs = 86_400_000;

export const revenuePresets = [
  { id: "today", label: "Hôm nay", days: 1 },
  { id: "week", label: "7 ngày", days: 7 },
  { id: "recent", label: "30 ngày", days: 30 },
  { id: "month", label: "Tháng này" },
];

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const whole = new Intl.NumberFormat("vi-VN");
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

export function presetDates(preset, now = new Date()) {
  const end = todayISO(now);
  const from = preset.days ? addDays(end, 1 - preset.days) : end.slice(0, 7) + "-01";
  return { from, end };
}

export function validRevenueRange(from, end) {
  function validDate(value) {
    return value >= earliestRevenueDate && value <= latestRevenueEndDate && parseISODate(value) !== null;
  }
  return validDate(from) && validDate(end) && from <= end && Date.parse(end) - Date.parse(from) < 366 * dayMs;
}

export const revenueMoney = (amount) => vnd.format(BigInt(amount));
export const revenueCount = (amount) => whole.format(BigInt(amount));
export const revenueAxisAmount = (amount) => compact.format(amount);
export const shortRevenueDate = (date) => date.slice(8, 10) + "/" + date.slice(5, 7);
export const formatRevenueDate = (date) => shortRevenueDate(date) + "/" + date.slice(0, 4);

export function revenueRangeLabel({ from, to }) {
  const end = addDays(to, -1);
  return from === end ? formatRevenueDate(from) : formatRevenueDate(from) + " – " + formatRevenueDate(end);
}

export function revenueBucketLabel(row, granularity) {
  return granularity === "day" ? shortRevenueDate(row.from) : row.from.slice(5, 7) + "/" + row.from.slice(0, 4);
}

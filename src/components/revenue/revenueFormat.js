import commerceI18n from "../../i18n";
import { addDays, HOTEL_TIME_ZONE, parseISODate, todayISO } from "../../utils/date";
export const businessTimezone = HOTEL_TIME_ZONE;
export { addDays as shiftRevenueDate };
export const earliestRevenueDate = "1900-01-01";
export const latestRevenueEndDate = "9998-12-30";
const dayMs = 86_400_000;
export const revenuePresets = [{
  id: "today",
  get label() {
    return commerceI18n.t("commerce:m0048b6a408");
  },
  days: 1
}, {
  id: "week",
  get label() {
    return commerceI18n.t("commerce:me7c234caaa");
  },
  days: 7
}, {
  id: "recent",
  get label() {
    return commerceI18n.t("commerce:mc67759da28");
  },
  days: 30
}, {
  id: "month",
  get label() {
    return commerceI18n.t("commerce:mb58c3ed389");
  }
}];
const vnd = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  style: "currency",
  currency: "VND"
});
const whole = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN");
const compact = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  notation: "compact",
  maximumFractionDigits: 1
});
export function presetDates(preset, now = new Date()) {
  const end = todayISO(now);
  const from = preset.days ? addDays(end, 1 - preset.days) : end.slice(0, 7) + "-01";
  return {
    from,
    end
  };
}
export function validRevenueRange(from, end) {
  function validDate(value) {
    return value >= earliestRevenueDate && value <= latestRevenueEndDate && parseISODate(value) !== null;
  }
  return validDate(from) && validDate(end) && from <= end && Date.parse(end) - Date.parse(from) < 366 * dayMs;
}
export const revenueMoney = amount => vnd().format(BigInt(amount));
export const revenueCount = amount => whole().format(BigInt(amount));
export const revenueAxisAmount = amount => compact().format(amount);
const revenueDate = (date, withYear) => new Intl.DateTimeFormat(
  (commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN",
  { day: "2-digit", month: "2-digit", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }
).format(new Date(date + "T00:00:00Z"));
export const shortRevenueDate = date => revenueDate(date, false);
export const formatRevenueDate = date => revenueDate(date, true);
export function revenueRangeLabel({
  from,
  to
}) {
  const end = addDays(to, -1);
  return from === end ? formatRevenueDate(from) : formatRevenueDate(from) + " – " + formatRevenueDate(end);
}
export function revenueBucketLabel(row, granularity) {
  return granularity === "day" ? shortRevenueDate(row.from) : row.from.slice(5, 7) + "/" + row.from.slice(0, 4);
}

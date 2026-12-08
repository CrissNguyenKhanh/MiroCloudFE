import { getCurrentLanguage, normalizeLanguage } from "./index";

export function getLocaleTag(lang = getCurrentLanguage()) {
  return normalizeLanguage(lang) === "en" ? "en-US" : "vi-VN";
}

export function formatDateTime(value, lang = getCurrentLanguage()) {
  if (!value) return lang === "en" ? "No data" : "Chưa có dữ liệu";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return lang === "en" ? "No data" : "Chưa có dữ liệu";
    }
    return new Intl.DateTimeFormat(getLocaleTag(lang), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(date);
  } catch {
    return lang === "en" ? "No data" : "Chưa có dữ liệu";
  }
}

export function formatDateOnly(value, lang = getCurrentLanguage()) {
  if (!value) return lang === "en" ? "No data" : "Chưa có dữ liệu";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return lang === "en" ? "No data" : "Chưa có dữ liệu";
    }
    return new Intl.DateTimeFormat(getLocaleTag(lang), {
      dateStyle: "medium",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(date);
  } catch {
    return lang === "en" ? "No data" : "Chưa có dữ liệu";
  }
}

export function formatTimeOnly(value, lang = getCurrentLanguage()) {
  if (!value) return "";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(getLocaleTag(lang), {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(date);
  } catch {
    return "";
  }
}

export function formatNumber(value, lang = getCurrentLanguage()) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value ?? 0);
  return new Intl.NumberFormat(getLocaleTag(lang)).format(numeric);
}

export function formatCurrency(
  amount,
  currency = "VND",
  lang = getCurrentLanguage(),
) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return String(amount ?? "");
  return new Intl.NumberFormat(getLocaleTag(lang), {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "VND" ? 0 : 2,
  }).format(numeric);
}

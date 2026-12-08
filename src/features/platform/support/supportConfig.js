import { formatDateTime } from "../../../i18n/format";
import i18n, { getCurrentLanguage } from "../../../i18n";

export const TICKET_CATEGORY_META = Object.freeze({
  BOOKING: { value: "BOOKING", label: "Đặt phòng", enLabel: "Booking", tone: "navy" },
  PAYMENT: { value: "PAYMENT", label: "Thanh toán", enLabel: "Payment", tone: "info" },
  ACCOUNT: { value: "ACCOUNT", label: "Tài khoản", enLabel: "Account", tone: "teal" },
  SERVICE: { value: "SERVICE", label: "Dịch vụ", enLabel: "Services", tone: "sage" },
  COMPLAINT: { value: "COMPLAINT", label: "Khiếu nại", enLabel: "Complaint", tone: "danger" },
  OTHER: { value: "OTHER", label: "Vấn đề khác", enLabel: "Other", tone: "neutral" },
});

export function getTicketCategoryMeta(code, lang = getCurrentLanguage()) {
  const meta = TICKET_CATEGORY_META[code] ?? TICKET_CATEGORY_META.OTHER;
  return {
    ...meta,
    label: lang?.startsWith("en") ? meta.enLabel : meta.label,
  };
}

export const TICKET_CATEGORY_OPTIONS = Object.values(TICKET_CATEGORY_META).map(
  ({ value, label }) => ({ value, label }),
);

export function getTicketCategoryOptions(lang = getCurrentLanguage()) {
  return Object.values(TICKET_CATEGORY_META).map((m) => ({
    value: m.value,
    label: lang?.startsWith("en") ? m.enLabel : m.label,
  }));
}

export const TICKET_PRIORITY_META = Object.freeze({
  LOW: { value: "LOW", label: "Thấp", enLabel: "Low", tone: "neutral" },
  NORMAL: { value: "NORMAL", label: "Bình thường", enLabel: "Normal", tone: "info" },
  HIGH: { value: "HIGH", label: "Cao", enLabel: "High", tone: "warning" },
  URGENT: { value: "URGENT", label: "Khẩn cấp", enLabel: "Urgent", tone: "danger" },
});

export function getTicketPriorityMeta(code, lang = getCurrentLanguage()) {
  const meta = TICKET_PRIORITY_META[code] ?? TICKET_PRIORITY_META.NORMAL;
  return {
    ...meta,
    label: lang?.startsWith("en") ? meta.enLabel : meta.label,
  };
}

export const TICKET_PRIORITY_OPTIONS = Object.values(TICKET_PRIORITY_META).map(
  ({ value, label }) => ({ value, label }),
);

export function getTicketPriorityOptions(lang = getCurrentLanguage()) {
  return Object.values(TICKET_PRIORITY_META).map((m) => ({
    value: m.value,
    label: lang?.startsWith("en") ? m.enLabel : m.label,
  }));
}

export const TICKET_STATUS_META = Object.freeze({
  OPEN: { value: "OPEN", label: "Mở (OPEN)", enLabel: "Open (OPEN)", shortLabel: "Đang chờ", enShortLabel: "Open", tone: "warning" },
  IN_PROGRESS: { value: "IN_PROGRESS", label: "Đang xử lý (IN_PROGRESS)", enLabel: "In Progress (IN_PROGRESS)", shortLabel: "Đang xử lý", enShortLabel: "In Progress", tone: "info" },
  RESOLVED: { value: "RESOLVED", label: "Đã giải quyết (RESOLVED)", enLabel: "Resolved (RESOLVED)", shortLabel: "Đã giải quyết", enShortLabel: "Resolved", tone: "success" },
  CLOSED: { value: "CLOSED", label: "Đã đóng (CLOSED)", enLabel: "Closed (CLOSED)", shortLabel: "Đã đóng", enShortLabel: "Closed", tone: "neutral" },
});

export function getTicketStatusMeta(code, lang = getCurrentLanguage()) {
  const meta = TICKET_STATUS_META[code] ?? TICKET_STATUS_META.OPEN;
  const isEn = lang?.startsWith("en");
  return {
    ...meta,
    label: isEn ? meta.enLabel : meta.label,
    shortLabel: isEn ? meta.enShortLabel : meta.shortLabel,
  };
}

export const TICKET_STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "OPEN", label: "Chờ tiếp nhận" },
  { value: "IN_PROGRESS", label: "Đang xử lý" },
  { value: "RESOLVED", label: "Đã giải quyết" },
  { value: "CLOSED", label: "Đã đóng" },
];

export function getTicketStatusTabs(lang = getCurrentLanguage()) {
  const isEn = lang?.startsWith("en");
  return [
    { value: "all", label: isEn ? "All" : "Tất cả" },
    { value: "OPEN", label: isEn ? "Open" : "Chờ tiếp nhận" },
    { value: "IN_PROGRESS", label: isEn ? "In Progress" : "Đang xử lý" },
    { value: "RESOLVED", label: isEn ? "Resolved" : "Đã giải quyết" },
    { value: "CLOSED", label: isEn ? "Closed" : "Đã đóng" },
  ];
}

export const TICKET_CHANNEL_META = Object.freeze({
  TICKET: { value: "TICKET", label: "Ticket", enLabel: "Ticket", tone: "neutral" },
  LIVE_CHAT: { value: "LIVE_CHAT", label: "Live Chat", enLabel: "Live Chat", tone: "teal" },
});

export const FAQ_CATEGORY_META = Object.freeze({
  BOOKING: { value: "BOOKING", label: "Đặt phòng", enLabel: "Booking" },
  PAYMENT: { value: "PAYMENT", label: "Thanh toán", enLabel: "Payment" },
  CHECKIN: { value: "CHECKIN", label: "Nhận & Trả phòng", enLabel: "Check-in & Check-out" },
  POLICY: { value: "POLICY", label: "Chính sách", enLabel: "Policies" },
  ACCOUNT: { value: "ACCOUNT", label: "Tài khoản", enLabel: "Account" },
  GENERAL: { value: "GENERAL", label: "Thông tin chung", enLabel: "General" },
});

export function getFaqCategoryLabel(code, lang = getCurrentLanguage()) {
  const meta = FAQ_CATEGORY_META[code];
  if (!meta) return code;
  return lang?.startsWith("en") ? meta.enLabel : meta.label;
}

export const FAQ_CATEGORY_OPTIONS = Object.values(FAQ_CATEGORY_META);

export function formatSupportDateTime(value, lang = getCurrentLanguage()) {
  if (!value) return "—";
  return formatDateTime(value, lang);
}

export function historyActionLabel(entry = {}, lang = i18n.resolvedLanguage || "vi") {
  const isEn = String(lang).startsWith("en");
  switch (entry.action) {
    case "TICKET_CREATED":
      return isEn ? "Ticket created" : "Tạo yêu cầu hỗ trợ";
    case "TICKET_CLAIMED":
      return isEn ? "Claimed by staff" : "Nhân viên tiếp nhận";
    case "STAFF_REPLIED":
      return isEn ? "Staff replied" : "Nhân viên phản hồi";
    case "CUSTOMER_REPLIED":
      return isEn ? "Customer replied" : "Khách hàng phản hồi";
    case "STATUS_CHANGED":
      return isEn
        ? `Status ${entry.fromStatus ?? "—"} → ${entry.toStatus ?? "—"}`
        : `Chuyển trạng thái ${entry.fromStatus ?? "—"} → ${entry.toStatus ?? "—"}`;
    case "TICKET_UPDATED":
      return isEn ? "Category / priority updated" : "Cập nhật phân loại / mức độ";
    default:
      return entry.action || (isEn ? "Updated" : "Cập nhật");
  }
}

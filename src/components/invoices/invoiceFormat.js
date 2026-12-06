export const canReadOwnInvoices = (role) => ["CUSTOMER", "USER", "ADMIN"].includes(String(role).trim().toUpperCase());
export const canReadStaffInvoices = (role) => ["RECEPTIONIST", "MANAGER", "ADMIN"].includes(String(role).trim().toUpperCase());
export const canIssueInvoice = (role) => ["MANAGER", "ADMIN"].includes(String(role).trim().toUpperCase());

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
export const invoiceMoney = (value) => money.format(BigInt(value));
export const invoiceTime = (value) => date.format(new Date(value));
export const documentLabel = (type) => type === "REFUND_ADJUSTMENT" ? "Chứng từ điều chỉnh" : "Chứng từ tiền phòng";

export const orderStatusLabels = {
  PLACED: "Đã đặt", CONFIRMED: "Đã tiếp nhận", IN_PROGRESS: "Đang xử lý",
  COMPLETED: "Hoàn thành", CANCELLED: "Đã hủy",
};

const normalizeRole = (role) => typeof role === "string" ? role.trim().toUpperCase() : "";
export const canManageOrders = (role) => ["RECEPTIONIST", "MANAGER", "ADMIN"].includes(normalizeRole(role));
export const canViewOwnOrders = (role) => ["CUSTOMER", "USER", "ADMIN"].includes(normalizeRole(role));

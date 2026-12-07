export function canReadRevenue(role) {
  return role === "MANAGER" || role === "ADMIN";
}

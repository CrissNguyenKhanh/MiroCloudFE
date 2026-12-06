export function canAdministerCatalog(role) {
  return typeof role === "string" && ["MANAGER", "ADMIN"].includes(role.trim().toUpperCase());
}

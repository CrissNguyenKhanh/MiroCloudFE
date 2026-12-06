const canonicalRole = (role) => typeof role === "string" ? role.trim().toUpperCase() : "";

export const canEnrollMembership = (role) => ["CUSTOMER", "USER"].includes(canonicalRole(role));
export const canReadMembership = (role) => canEnrollMembership(role) || canonicalRole(role) === "ADMIN";
export const canManageMembership = (role) => ["MANAGER", "ADMIN"].includes(canonicalRole(role));

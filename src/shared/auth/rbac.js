export const ROLES = Object.freeze({
  GUEST: 'guest',
  CUSTOMER: 'customer',
  RECEPTIONIST: 'receptionist',
  HOUSEKEEPING: 'housekeeping',
  SUPPORT: 'support',
  MANAGER: 'manager',
  ADMIN: 'admin',
})

export const ACCOUNT_ROLES = Object.freeze([
  ROLES.CUSTOMER,
  ROLES.RECEPTIONIST,
  ROLES.HOUSEKEEPING,
  ROLES.SUPPORT,
  ROLES.MANAGER,
  ROLES.ADMIN,
])

export const STAFF_ROLES = Object.freeze([
  ROLES.RECEPTIONIST,
  ROLES.HOUSEKEEPING,
  ROLES.SUPPORT,
  ROLES.MANAGER,
])

export const PERMISSIONS = Object.freeze({
  PROFILE_READ: 'profile.read',
  PROFILE_UPDATE: 'profile.update',
  USERS_READ: 'users.read',
  USERS_MANAGE: 'users.manage',
  STAFF_CREATE: 'staff.create',
  STAFF_MANAGE: 'staff.manage',
  ROLES_MANAGE: 'roles.manage',
  ROOMS_READ: 'rooms.read',
  ROOMS_MANAGE: 'rooms.manage',
  BOOKINGS_CREATE: 'bookings.create',
  BOOKINGS_READ_OWN: 'bookings.read_own',
  BOOKINGS_READ: 'bookings.read',
  BOOKINGS_MANAGE: 'bookings.manage',
  PAYMENTS_CREATE: 'payments.create',
  PAYMENTS_READ: 'payments.read',
  PAYMENTS_MANAGE: 'payments.manage',
  PROMOTIONS_MANAGE: 'promotions.manage',
  MEMBERSHIP_READ_OWN: 'membership.read_own',
  MEMBERSHIP_MANAGE: 'membership.manage',
  SERVICES_ORDER_OWN: 'services.order_own',
  SERVICES_MANAGE: 'services.manage',
  OPERATIONS_READ: 'operations.read',
  OPERATIONS_CHECKIN: 'operations.checkin',
  OPERATIONS_CHECKOUT: 'operations.checkout',
  HOUSEKEEPING_READ: 'housekeeping.read',
  HOUSEKEEPING_UPDATE: 'housekeeping.update',
  HOUSEKEEPING_ASSIGN: 'housekeeping.assign',
  MAINTENANCE_READ: 'maintenance.read',
  MAINTENANCE_CREATE: 'maintenance.create',
  MAINTENANCE_MANAGE: 'maintenance.manage',
  REVIEWS_MANAGE: 'reviews.manage',
  SUPPORT_MANAGE: 'support.manage',
  NOTIFICATIONS_READ: 'notifications.read',
  NOTIFICATIONS_MANAGE: 'notifications.manage',
  REPORTS_READ: 'reports.read',
  SETTINGS_READ_PUBLIC: 'settings.read_public',
  SETTINGS_MANAGE: 'settings.manage',
  AUDIT_READ: 'audit.read',
  DASHBOARD_READ: 'dashboard.read',
})

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.GUEST]: Object.freeze([
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.SETTINGS_READ_PUBLIC,
  ]),
  [ROLES.CUSTOMER]: Object.freeze([
    PERMISSIONS.PROFILE_READ,
    PERMISSIONS.PROFILE_UPDATE,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.BOOKINGS_CREATE,
    PERMISSIONS.BOOKINGS_READ_OWN,
    PERMISSIONS.PAYMENTS_CREATE,
    PERMISSIONS.MEMBERSHIP_READ_OWN,
    PERMISSIONS.SERVICES_ORDER_OWN,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_MANAGE,
    PERMISSIONS.SETTINGS_READ_PUBLIC,
  ]),
  [ROLES.RECEPTIONIST]: Object.freeze([
    PERMISSIONS.PROFILE_READ,
    PERMISSIONS.PROFILE_UPDATE,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.BOOKINGS_MANAGE,
    PERMISSIONS.PAYMENTS_CREATE,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.SERVICES_MANAGE,
    PERMISSIONS.OPERATIONS_READ,
    PERMISSIONS.OPERATIONS_CHECKIN,
    PERMISSIONS.OPERATIONS_CHECKOUT,
    PERMISSIONS.HOUSEKEEPING_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_MANAGE,
    PERMISSIONS.SETTINGS_READ_PUBLIC,
  ]),
  [ROLES.HOUSEKEEPING]: Object.freeze([
    PERMISSIONS.PROFILE_READ,
    PERMISSIONS.PROFILE_UPDATE,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.HOUSEKEEPING_READ,
    PERMISSIONS.HOUSEKEEPING_UPDATE,
    PERMISSIONS.MAINTENANCE_READ,
    PERMISSIONS.MAINTENANCE_CREATE,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_MANAGE,
    PERMISSIONS.SETTINGS_READ_PUBLIC,
  ]),
  [ROLES.SUPPORT]: Object.freeze([
    PERMISSIONS.PROFILE_READ,
    PERMISSIONS.PROFILE_UPDATE,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.SUPPORT_MANAGE,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_MANAGE,
    PERMISSIONS.SETTINGS_READ_PUBLIC,
  ]),
  [ROLES.MANAGER]: Object.freeze([
    PERMISSIONS.PROFILE_READ,
    PERMISSIONS.PROFILE_UPDATE,
    PERMISSIONS.USERS_READ,
    PERMISSIONS.ROOMS_READ,
    PERMISSIONS.ROOMS_MANAGE,
    PERMISSIONS.BOOKINGS_READ,
    PERMISSIONS.BOOKINGS_MANAGE,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.PAYMENTS_MANAGE,
    PERMISSIONS.PROMOTIONS_MANAGE,
    PERMISSIONS.MEMBERSHIP_MANAGE,
    PERMISSIONS.SERVICES_MANAGE,
    PERMISSIONS.OPERATIONS_READ,
    PERMISSIONS.OPERATIONS_CHECKIN,
    PERMISSIONS.OPERATIONS_CHECKOUT,
    PERMISSIONS.HOUSEKEEPING_READ,
    PERMISSIONS.HOUSEKEEPING_UPDATE,
    PERMISSIONS.HOUSEKEEPING_ASSIGN,
    PERMISSIONS.MAINTENANCE_READ,
    PERMISSIONS.MAINTENANCE_MANAGE,
    PERMISSIONS.REVIEWS_MANAGE,
    PERMISSIONS.SUPPORT_MANAGE,
    PERMISSIONS.REPORTS_READ,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_MANAGE,
    PERMISSIONS.SETTINGS_READ_PUBLIC,
  ]),
  [ROLES.ADMIN]: Object.freeze(Object.values(PERMISSIONS)),
})

const ROLE_PERMISSION_SETS = Object.freeze(
  Object.fromEntries(
    Object.entries(ROLE_PERMISSIONS).map(([role, permissions]) => [role, new Set(permissions)]),
  ),
)

export const ROLE_META = Object.freeze({
  [ROLES.GUEST]: {
    key: ROLES.GUEST,
    apiValue: 'GUEST',
    label: 'Khách vãng lai',
    shortLabel: 'Guest',
    tone: 'neutral',
    homeRoute: '/',
    scope: 'Công khai — chưa đăng nhập',
    description: 'Khách truy cập công khai xem danh sách phòng, đánh giá hiển thị và thông tin khách sạn.',
  },
  [ROLES.CUSTOMER]: {
    key: ROLES.CUSTOMER,
    apiValue: 'CUSTOMER',
    label: 'Khách hàng',
    shortLabel: 'Customer',
    tone: 'info',
    homeRoute: '/',
    scope: 'Tài khoản cá nhân & Đặt phòng',
    description: 'Khách đã đăng ký (tương thích role USER cũ): đặt phòng, thanh toán MOCK, đánh giá và quản lý hồ sơ.',
  },
  [ROLES.RECEPTIONIST]: {
    key: ROLES.RECEPTIONIST,
    apiValue: 'RECEPTIONIST',
    label: 'Lễ tân',
    shortLabel: 'Receptionist',
    tone: 'teal',
    homeRoute: '/operations',
    scope: 'Quầy lễ tân & Lưu trú',
    description: 'Nhân viên quầy lễ tân: thực hiện check-in, check-out, quản lý lưu trú và hỗ trợ đặt phòng tại quầy.',
  },
  [ROLES.HOUSEKEEPING]: {
    key: ROLES.HOUSEKEEPING,
    apiValue: 'HOUSEKEEPING',
    label: 'Buồng phòng',
    shortLabel: 'Housekeeping',
    tone: 'sage',
    homeRoute: '/operations/housekeeping',
    scope: 'Vệ sinh phòng & Bảo trì',
    description: 'Nhân viên buồng phòng: cập nhật trạng thái dọn phòng và tạo báo cáo sự cố bảo trì.',
  },
  [ROLES.SUPPORT]: {
    key: ROLES.SUPPORT,
    apiValue: 'SUPPORT',
    label: 'Hỗ trợ',
    shortLabel: 'Support',
    tone: 'gold',
    homeRoute: '/support',
    scope: 'Chăm sóc khách hàng',
    description: 'Chuyên viên hỗ trợ khách hàng: tra cứu ngữ cảnh tài khoản/đặt phòng ở chế độ chỉ đọc và xử lý hỗ trợ.',
  },
  [ROLES.MANAGER]: {
    key: ROLES.MANAGER,
    apiValue: 'MANAGER',
    label: 'Quản lý khách sạn',
    shortLabel: 'Manager',
    tone: 'navy',
    homeRoute: '/operations',
    scope: 'Vận hành & Kinh doanh khách sạn',
    description: 'Quản lý vận hành khách sạn, phòng, đặt phòng, khuyến mãi, dịch vụ và báo cáo. Không quản trị cấu hình nền tảng ADMIN.',
  },
  [ROLES.ADMIN]: {
    key: ROLES.ADMIN,
    apiValue: 'ADMIN',
    label: 'Quản trị hệ thống',
    shortLabel: 'Super Admin',
    tone: 'purple',
    homeRoute: '/admin',
    scope: 'Toàn quyền Platform & Administration',
    description: 'Super Admin quản trị nền tảng: tài khoản, nhân sự, phân quyền, nhật ký kiểm toán và cấu hình hệ thống.',
  },
})

/**
 * Normalizes backend/legacy role strings (`USER` -> `customer`) into canonical lowercase role keys.
 * Returns `null` when the value does not map to a valid account role (default-deny).
 */
export function normalizeRole(role) {
  if (typeof role !== 'string') return null
  const normalized = role.trim().toLowerCase()
  if (normalized === 'user') return ROLES.CUSTOMER
  return ACCOUNT_ROLES.includes(normalized) ? normalized : null
}

export function toApiRole(role) {
  const normalized = normalizeRole(role)
  return normalized ? normalized.toUpperCase() : null
}

export function isStaffRole(role) {
  const normalized = normalizeRole(role)
  return normalized !== null && STAFF_ROLES.includes(normalized)
}

export function isAdminRole(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function hasAnyRole(role, allowedRoles = []) {
  const normalized = normalizeRole(role)
  if (!normalized) return false
  const allowed = allowedRoles.map((item) => normalizeRole(item)).filter(Boolean)
  return allowed.includes(normalized)
}

export function hasPermission(role, permission) {
  const normalized = normalizeRole(role)
  if (!normalized) return false
  return ROLE_PERMISSION_SETS[normalized]?.has(permission) ?? false
}

export function getPermissionsForRole(role) {
  if (typeof role === 'string' && role.trim().toLowerCase() === ROLES.GUEST) {
    return [...ROLE_PERMISSIONS[ROLES.GUEST]]
  }
  const normalized = normalizeRole(role)
  if (!normalized) return []
  return [...ROLE_PERMISSIONS[normalized]]
}

export function getRoleMeta(role) {
  if (typeof role === 'string' && role.trim().toLowerCase() === ROLES.GUEST) {
    return ROLE_META[ROLES.GUEST]
  }
  const normalized = normalizeRole(role)
  return normalized ? ROLE_META[normalized] : null
}

export function getDefaultRouteForRole(role) {
  const normalized = normalizeRole(role)
  return normalized ? ROLE_META[normalized].homeRoute : '/'
}

/**
 * Validates that an internal return path is safe (relative path starting with `/`,
 * no protocol-relative `//`, no external schemes, no auth loop).
 */
export function isSafeInternalReturnUrl(path) {
  if (typeof path !== 'string') return false
  const trimmed = path.trim()
  if (!trimmed.startsWith('/')) return false
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return false
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false
  const pathname = trimmed.split('?')[0].split('#')[0]
  if (pathname === '/login' || pathname === '/register' || pathname === '/forbidden') {
    return false
  }
  return true
}

export function canRoleAccessPath(role, path) {
  const normalized = normalizeRole(role)
  if (!normalized || !isSafeInternalReturnUrl(path)) return false
  const pathname = path.trim().split('?')[0].split('#')[0]

  if (pathname === '/admin/rooms' || pathname.startsWith('/admin/rooms/')) {
    return hasAnyRole(normalized, [ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return normalized === ROLES.ADMIN
  }
  if (pathname === '/management' || pathname.startsWith('/management/')) {
    return hasAnyRole(normalized, [ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/operations/logs' || pathname.startsWith('/operations/logs/')) {
    return hasAnyRole(normalized, [ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/operations/housekeeping' || pathname.startsWith('/operations/housekeeping/')) {
    return hasAnyRole(normalized, [ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN])
  }
  if (
    pathname === '/operations/rooms' || pathname.startsWith('/operations/rooms/') ||
    pathname === '/operations/maintenance' || pathname.startsWith('/operations/maintenance/') ||
    pathname === '/operations/requests' || pathname.startsWith('/operations/requests/')
  ) {
    return hasAnyRole(normalized, [ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN])
  }
  if (
    pathname === '/operations/reception' || pathname.startsWith('/operations/reception/') ||
    pathname === '/operations/calendar' || pathname.startsWith('/operations/calendar/') ||
    pathname === '/operations/front-desk' || pathname.startsWith('/operations/front-desk/') ||
    pathname === '/operations/stays' || pathname.startsWith('/operations/stays/') ||
    pathname === '/operations/analytics' || pathname.startsWith('/operations/analytics/')
  ) {
    return hasAnyRole(normalized, [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/operations' || pathname.startsWith('/operations/')) {
    return hasAnyRole(normalized, [ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/support' || pathname.startsWith('/support/')) {
    return hasAnyRole(normalized, [ROLES.SUPPORT, ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/services/admin' || pathname.startsWith('/services/admin/') ||
      pathname === '/promotions/manage' || pathname.startsWith('/promotions/manage/') ||
      pathname === '/membership/manage' || pathname.startsWith('/membership/manage/') ||
      pathname === '/reports/revenue' || pathname.startsWith('/reports/revenue/')) {
    return hasAnyRole(normalized, [ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/services/manage' || pathname.startsWith('/services/manage/') ||
      pathname === '/invoices/staff' || pathname.startsWith('/invoices/staff/') ||
      pathname === '/payments/refunds' || pathname.startsWith('/payments/refunds/')) {
    return hasAnyRole(normalized, [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN])
  }
  if (pathname === '/membership' || pathname.startsWith('/membership/')) {
    return hasPermission(normalized, PERMISSIONS.MEMBERSHIP_READ_OWN)
  }
  if (pathname === '/services/orders' || pathname.startsWith('/services/orders/') || /^\/services\/[^/]+\/order(?:\/|$)/.test(pathname)) {
    return hasPermission(normalized, PERMISSIONS.SERVICES_ORDER_OWN)
  }
  if (pathname === '/invoices' || pathname.startsWith('/invoices/')) {
    return hasPermission(normalized, PERMISSIONS.BOOKINGS_READ_OWN)
  }
  return true
}

export function resolvePostLoginDestination(role, intended) {
  if (isSafeInternalReturnUrl(intended)) return intended
  return getDefaultRouteForRole(role)
}

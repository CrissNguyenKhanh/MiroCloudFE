import {
  Award,
  BadgePercent,
  BedDouble,
  Bell,
  BookOpenCheck,
  CalendarDays,
  ChartColumnIncreasing,
  ClipboardCheck,
  ClipboardList,
  ConciergeBell,
  Crown,
  FileText,
  Headset,
  History,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Receipt,
  RotateCcw,
  ScrollText,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  UserCog,
  UserRound,
  UsersRound,
  Wrench,
} from "lucide-react";
import { hasAnyRole, hasPermission, PERMISSIONS, ROLES } from "../auth/rbac";

/**
 * Extensible dashboard navigation registry.
 * Module owners (Khánh, Thạch, Hiền, Nam) register routes/items here without
 * rewriting the shared DashboardLayout shell.
 */
export const DASHBOARD_NAV_GROUPS = [
  {
    id: "platform",
    label: "Nền tảng & Quản trị",
    items: [
      {
        to: "/admin",
        end: true,
        label: "Tổng quan",
        icon: LayoutDashboard,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.DASHBOARD_READ,
      },
      {
        to: "/admin/users",
        label: "Tài khoản",
        icon: UsersRound,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.USERS_READ,
      },
      {
        to: "/admin/staff",
        label: "Nhân sự",
        icon: UserCog,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.STAFF_MANAGE,
      },
      {
        to: "/admin/roles",
        label: "Vai trò & Quyền",
        icon: ShieldCheck,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.ROLES_MANAGE,
      },
      {
        to: "/admin/notifications",
        label: "Thông báo",
        icon: Bell,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.NOTIFICATIONS_READ,
        badgeKey: "unreadNotifications",
      },
      {
        to: "/admin/audit-logs",
        label: "Nhật ký hệ thống",
        icon: ScrollText,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.AUDIT_READ,
      },
      {
        to: "/admin/settings",
        label: "Cài đặt hệ thống",
        icon: Settings,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.SETTINGS_MANAGE,
      },
      {
        to: "/admin/support",
        label: "Hỗ trợ & Khiếu nại",
        icon: Headset,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.SUPPORT_MANAGE,
      },
      {
        to: "/admin/faq",
        label: "FAQ & Nội dung",
        icon: FileText,
        roles: [ROLES.ADMIN],
        permission: PERMISSIONS.SETTINGS_MANAGE,
      },
    ],
  },
  {
    id: "booking-ops",
    label: "Phòng & Đặt chỗ",
    items: [
      {
        to: "/admin/rooms",
        label: "Phòng",
        icon: BedDouble,
        roles: [ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/admin/bookings",
        label: "Booking",
        icon: BookOpenCheck,
        roles: [ROLES.ADMIN],
      },
      {
        to: "/admin/reviews",
        label: "Đánh giá",
        icon: Star,
        roles: [ROLES.ADMIN],
      },
      {
        to: "/admin/outbox",
        label: "Outbox",
        icon: Send,
        roles: [ROLES.ADMIN],
      },
    ],
  },
  {
    id: "operations",
    label: "Vận hành khách sạn",
    items: [
      {
        to: "/operations/rooms",
        label: "Sơ đồ phòng",
        icon: LayoutGrid,
        roles: [ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations",
        end: true,
        label: "Tổng quan lễ tân",
        icon: BookOpenCheck,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/calendar",
        label: "Lịch đặt phòng",
        icon: CalendarDays,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/front-desk",
        label: "Khách đến & trả phòng",
        icon: ClipboardList,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/stays",
        label: "Khách đang lưu trú",
        icon: UsersRound,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/housekeeping",
        label: "Nhiệm vụ buồng phòng",
        icon: Sparkles,
        roles: [ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/maintenance",
        label: "Bảo trì phòng",
        icon: Wrench,
        roles: [ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/requests",
        label: "Yêu cầu lưu trú",
        icon: ClipboardCheck,
        roles: [ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/analytics",
        label: "Thống kê sử dụng",
        icon: ChartColumnIncreasing,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
      },
      {
        to: "/operations/logs",
        label: "Lịch sử vận hành",
        icon: History,
        roles: [ROLES.MANAGER, ROLES.ADMIN],
      },
    ],
  },
  {
    id: "commerce-ops",
    label: "Kinh doanh & Dịch vụ",
    items: [
      {
        to: "/services/manage",
        label: "Xử lý đơn dịch vụ",
        icon: ConciergeBell,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.SERVICES_MANAGE,
      },
      {
        to: "/services/admin",
        label: "Danh mục dịch vụ",
        icon: ClipboardList,
        roles: [ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.SERVICES_MANAGE,
      },
      {
        to: "/promotions/manage",
        label: "Ưu đãi & Voucher",
        icon: BadgePercent,
        roles: [ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.PROMOTIONS_MANAGE,
      },
      {
        to: "/membership/manage",
        label: "Quản lý hội viên",
        icon: Crown,
        roles: [ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.MEMBERSHIP_MANAGE,
      },
      {
        to: "/invoices/staff",
        label: "Quản lý chứng từ",
        icon: Receipt,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.PAYMENTS_READ,
      },
      {
        to: "/payments/refunds",
        label: "Hoàn tiền",
        icon: RotateCcw,
        roles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.PAYMENTS_READ,
      },
      {
        to: "/reports/revenue",
        label: "Thống kê doanh thu",
        icon: ChartColumnIncreasing,
        roles: [ROLES.MANAGER, ROLES.ADMIN],
        permission: PERMISSIONS.REPORTS_READ,
      },
    ],
  },
  {
    id: "staff-workspace",
    label: "Hỗ trợ & Thông báo",
    items: [
      {
        to: "/support",
        end: true,
        label: "Hỗ trợ khách",
        icon: Headset,
        roles: [ROLES.SUPPORT, ROLES.MANAGER],
      },
      {
        to: "/notifications",
        label: "Thông báo",
        icon: Bell,
        roles: [ROLES.MANAGER, ROLES.RECEPTIONIST, ROLES.HOUSEKEEPING, ROLES.SUPPORT],
        badgeKey: "unreadNotifications",
      },
    ],
  },
  {
    id: "personal",
    label: "Cá nhân",
    items: [
      {
        to: "/account",
        end: true,
        label: "Hồ sơ cá nhân",
        icon: UserRound,
        roles: [
          ROLES.ADMIN,
          ROLES.MANAGER,
          ROLES.RECEPTIONIST,
          ROLES.HOUSEKEEPING,
          ROLES.SUPPORT,
        ],
      },
      {
        to: "/account/security",
        label: "Bảo mật tài khoản",
        icon: KeyRound,
        roles: [
          ROLES.ADMIN,
          ROLES.MANAGER,
          ROLES.RECEPTIONIST,
          ROLES.HOUSEKEEPING,
          ROLES.SUPPORT,
        ],
      },
    ],
  },
];

export const ACCOUNT_NAV_ITEMS = [
  { to: "/account", end: true, label: "Tổng quan & Hồ sơ", icon: UserRound },
  { to: "/account/security", label: "Bảo mật & Mật khẩu", icon: KeyRound },
  { to: "/notifications", label: "Trung tâm thông báo", icon: Bell },
  { to: "/bookings", label: "Đơn đặt phòng", icon: ClipboardCheck, customerOnly: true },
  { to: "/services/orders", label: "Đơn dịch vụ", icon: ConciergeBell, permission: PERMISSIONS.SERVICES_ORDER_OWN },
  { to: "/membership", label: "Hội viên & Điểm thưởng", icon: Award, permission: PERMISSIONS.MEMBERSHIP_READ_OWN },
  { to: "/invoices", label: "Chứng từ của tôi", icon: Receipt, permission: PERMISSIONS.BOOKINGS_READ_OWN },
  { to: "/reviews", label: "Đánh giá của tôi", icon: Star, customerOnly: true },
  { to: "/account/support", label: "Yêu cầu hỗ trợ", icon: Headset, customerOnly: true },
];

export function getDashboardNavGroups(role) {
  return DASHBOARD_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.roles && !hasAnyRole(role, item.roles)) return false;
      if (item.permission && !hasPermission(role, item.permission)) return false;
      return true;
    }),
  })).filter((group) => group.items.length > 0);
}

export function resolveDashboardMeta(pathname) {
  const flat = DASHBOARD_NAV_GROUPS.flatMap((group) => group.items);
  const exact = flat.find((item) => item.to === pathname);
  if (exact) return exact;
  return flat
    .filter((item) => item.to !== "/" && pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0] ?? null;
}

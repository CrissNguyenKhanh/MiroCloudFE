import PortalWorkspacePage from "../features/platform/portal/PortalWorkspacePage";
import SupportPortalPage from "../features/platform/support/SupportPortalPage";
import { ROLES } from "../shared/auth/rbac";

/**
 * Extensible Staff & Domain Portal Registry.
 * Nam (Hotel Operations) and Hien (Commerce & Membership) can replace these
 * shell components with their domain portals without modifying DashboardLayout or AuthContext.
 */
export const STAFF_PORTAL_ROUTES = [
  {
    path: "/management",
    allowedRoles: [ROLES.MANAGER, ROLES.ADMIN],
    element: (
      <PortalWorkspacePage
        eyebrow="Hotel Management Portal"
        title="Cổng Quản lý Khách sạn"
        ownerName="Hiền & Nam (Commerce / Operations)"
        description="Không gian điều hành dành cho Hotel Manager: giám sát lưu trú, khuyến mãi, doanh thu, dịch vụ và phân công buồng phòng."
        plannedModules={[
          "Quản lý phòng & lưu trú",
          "Khuyến mãi & Voucher",
          "Hội viên & Loyalty",
          "Báo cáo doanh thu",
        ]}
      />
    ),
  },
  {
    path: "/operations/reception",
    allowedRoles: [ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN],
    element: (
      <PortalWorkspacePage
        eyebrow="Front Desk Operations"
        title="Cổng Quầy Lễ tân"
        ownerName="Nam (Hotel Operations)"
        description="Không gian nghiệp vụ Lễ tân: check-in, check-out, quản lý khách đang lưu trú và thanh toán tại quầy."
        plannedModules={[
          "Check-in / Check-out",
          "Quản lý lưu trú (Stays)",
          "Đặt phòng tại quầy",
        ]}
      />
    ),
  },
  {
    path: "/operations/housekeeping",
    allowedRoles: [ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN],
    element: (
      <PortalWorkspacePage
        eyebrow="Housekeeping Operations"
        title="Cổng Buồng phòng"
        ownerName="Nam (Hotel Operations)"
        description="Không gian dành cho nhân viên Buồng phòng: cập nhật trạng thái vệ sinh phòng và báo cáo sự cố bảo trì."
        plannedModules={[
          "Trạng thái vệ sinh phòng",
          "Nhiệm vụ dọn phòng",
          "Báo cáo bảo trì",
        ]}
      />
    ),
  },
  {
    path: "/support",
    allowedRoles: [ROLES.SUPPORT, ROLES.MANAGER, ROLES.ADMIN],
    element: <SupportPortalPage />,
  },
];

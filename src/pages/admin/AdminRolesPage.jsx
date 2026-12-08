import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, Info, Minus, RefreshCcw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api";
import {
  ACCOUNT_ROLES,
  getRoleMeta,
  hasPermission,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  ROLES,
} from "../../shared/auth/rbac";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  PageHeader,
  RoleBadge,
  StatCard,
} from "../../shared/ui";

const ALL_MATRIX_ROLES = [ROLES.GUEST, ...ACCOUNT_ROLES];

const PERMISSION_GROUPS = [
  {
    group: "Hồ sơ & Thông báo",
    items: [
      { key: PERMISSIONS.PROFILE_READ, label: "Xem hồ sơ cá nhân" },
      { key: PERMISSIONS.PROFILE_UPDATE, label: "Cập nhật hồ sơ & đổi mật khẩu" },
      { key: PERMISSIONS.NOTIFICATIONS_READ, label: "Xem thông báo" },
      { key: PERMISSIONS.NOTIFICATIONS_MANAGE, label: "Đánh dấu đã đọc thông báo" },
      { key: PERMISSIONS.SETTINGS_READ_PUBLIC, label: "Đọc cấu hình công khai" },
    ],
  },
  {
    group: "Quản trị Nền tảng (Platform)",
    items: [
      { key: PERMISSIONS.DASHBOARD_READ, label: "Xem Super Admin Dashboard" },
      { key: PERMISSIONS.USERS_READ, label: "Xem danh sách người dùng" },
      { key: PERMISSIONS.USERS_MANAGE, label: "Khóa / mở khóa tài khoản" },
      { key: PERMISSIONS.STAFF_CREATE, label: "Tạo tài khoản nhân viên" },
      { key: PERMISSIONS.STAFF_MANAGE, label: "Cập nhật thông tin nhân viên" },
      { key: PERMISSIONS.ROLES_MANAGE, label: "Gán vai trò tài khoản" },
      { key: PERMISSIONS.AUDIT_READ, label: "Xem nhật ký kiểm toán (Audit)" },
      { key: PERMISSIONS.SETTINGS_MANAGE, label: "Cấu hình hệ thống" },
    ],
  },
  {
    group: "Phòng & Đặt phòng (Customer / Booking)",
    items: [
      { key: PERMISSIONS.ROOMS_READ, label: "Xem phòng công khai" },
      { key: PERMISSIONS.ROOMS_MANAGE, label: "Quản lý phòng & media" },
      { key: PERMISSIONS.BOOKINGS_CREATE, label: "Tạo đơn đặt phòng" },
      { key: PERMISSIONS.BOOKINGS_READ_OWN, label: "Xem/hủy/đánh giá đơn của mình" },
      { key: PERMISSIONS.BOOKINGS_READ, label: "Xem toàn bộ booking khách sạn" },
      { key: PERMISSIONS.BOOKINGS_MANAGE, label: "Quản lý & hủy booking" },
      { key: PERMISSIONS.REVIEWS_MANAGE, label: "Kiểm duyệt đánh giá" },
    ],
  },
  {
    group: "Thương mại & Hội viên (Contract)",
    items: [
      { key: PERMISSIONS.PAYMENTS_CREATE, label: "Thanh toán đặt phòng" },
      { key: PERMISSIONS.PAYMENTS_READ, label: "Xem giao dịch & hóa đơn" },
      { key: PERMISSIONS.PAYMENTS_MANAGE, label: "Quản lý thanh toán / hoàn tiền" },
      { key: PERMISSIONS.PROMOTIONS_MANAGE, label: "Quản lý voucher & khuyến mãi" },
      { key: PERMISSIONS.MEMBERSHIP_READ_OWN, label: "Xem hạng hội viên cá nhân" },
      { key: PERMISSIONS.MEMBERSHIP_MANAGE, label: "Quản lý chương trình hội viên" },
      { key: PERMISSIONS.SERVICES_ORDER_OWN, label: "Đặt dịch vụ phòng" },
      { key: PERMISSIONS.SERVICES_MANAGE, label: "Quản lý dịch vụ khách sạn" },
      { key: PERMISSIONS.REPORTS_READ, label: "Xem báo cáo doanh thu" },
    ],
  },
  {
    group: "Vận hành Khách sạn (Contract)",
    items: [
      { key: PERMISSIONS.OPERATIONS_READ, label: "Xem bảng điều hành lưu trú" },
      { key: PERMISSIONS.OPERATIONS_CHECKIN, label: "Thực hiện check-in" },
      { key: PERMISSIONS.OPERATIONS_CHECKOUT, label: "Thực hiện check-out" },
      { key: PERMISSIONS.HOUSEKEEPING_READ, label: "Xem trạng thái buồng phòng" },
      { key: PERMISSIONS.HOUSEKEEPING_UPDATE, label: "Cập nhật dọn phòng" },
      { key: PERMISSIONS.HOUSEKEEPING_ASSIGN, label: "Phân công buồng phòng" },
      { key: PERMISSIONS.MAINTENANCE_READ, label: "Xem sự cố bảo trì" },
      { key: PERMISSIONS.MAINTENANCE_CREATE, label: "Báo cáo sự cố bảo trì" },
      { key: PERMISSIONS.MAINTENANCE_MANAGE, label: "Điều phối & xử lý bảo trì" },
      { key: PERMISSIONS.SUPPORT_MANAGE, label: "Xử lý yêu cầu hỗ trợ" },
    ],
  },
];

export default function AdminRolesPage() {
  const [roleCounts, setRoleCounts] = useState(null);
  const [loadingCounts, setLoadingCounts] = useState(true);

  const loadCounts = useCallback(async () => {
    setLoadingCounts(true);
    try {
      const dash = await api.identity.getDashboard({ days: 30 });
      setRoleCounts(dash?.roleBreakdown ?? null);
    } catch {
      setRoleCounts(null);
    } finally {
      setLoadingCounts(false);
    }
  }, []);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow="RBAC Governance"
        title="Vai trò & Ma trận phân quyền"
        description="Phân quyền của CloudStay được Backend ánh xạ tĩnh theo ROLE_PERMISSIONS. Trang này hiển thị chế độ chỉ đọc theo contract chính thức."
        actions={(
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={loadCounts}
              leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
            >
              Cập nhật số lượng
            </Button>
            <Button
              variant="primary"
              size="sm"
              to="/admin/users"
              rightIcon={<ArrowRight size={15} aria-hidden="true" />}
            >
              Gán vai trò người dùng
            </Button>
          </>
        )}
      />

      <Card surface="ivory">
        <CardBody>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <Info size={20} style={{ color: "var(--cs-navy-800)", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div style={{ display: "grid", gap: 6, fontSize: "0.86rem", color: "var(--cs-text-secondary)" }}>
              <strong style={{ color: "var(--cs-navy-950)" }}>
                Phân biệt khái niệm trong CloudStay 2.0
              </strong>
              <div>
                <strong>Guest:</strong> Trạng thái chưa đăng nhập (không có bản ghi tài khoản DB).{" "}
                <strong>Account Role:</strong> 6 vai trò tài khoản trong <code>identity.users</code> (role cũ <code>USER</code> tự động chuẩn hóa thành <code>CUSTOMER</code>).{" "}
                <strong>Notification Audience:</strong> Kênh phân phối realtime <code>USER</code> / <code>ADMIN</code> không phải role tài khoản.
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <section className="platform-grid-3" aria-label="Chi tiết 6 vai trò tài khoản và Guest">
        {ALL_MATRIX_ROLES.map((roleKey) => {
          const meta = getRoleMeta(roleKey);
          const permCount = ROLE_PERMISSIONS[roleKey]?.length ?? 0;
          const userCount =
            roleKey === ROLES.GUEST
              ? "Chưa đăng nhập"
              : loadingCounts
                ? "…"
                : roleCounts && typeof roleCounts[roleKey] === "number"
                  ? `${roleCounts[roleKey]} tài khoản`
                  : "Chưa khả dụng";

          return (
            <Card key={roleKey}>
              <CardBody>
                <div className="platform-stack" style={{ gap: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <RoleBadge role={roleKey} showApiCode />
                    <Badge tone="neutral">{permCount} quyền</Badge>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--cs-text-secondary)", lineHeight: 1.5 }}>
                    {meta?.description}
                  </p>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", borderTop: "1px solid var(--cs-border-subtle)", paddingTop: 10 }}>
                    <span style={{ color: "var(--cs-text-muted)" }}>Trang đích: <code>{meta?.homeRoute}</code></span>
                    <strong>{userCount}</strong>
                  </div>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </section>

      <Card padding="none">
        <div style={{ padding: "20px 24px 0" }}>
          <CardHeader
            eyebrow="Permission Matrix (Read-only)"
            title="So sánh quyền giữa các vai trò"
            subtitle="Khớp trực tiếp với ROLE_PERMISSIONS trong Identity, Booking và Notification Service."
            actions={<Badge tone="navy"><ShieldCheck size={13} /> Static Contract</Badge>}
          />
        </div>
        <div className="ui-table-scroll">
          <table className="ui-table matrix-table">
            <thead>
              <tr>
                <th>Quyền hạn (Permission)</th>
                {ALL_MATRIX_ROLES.map((roleKey) => (
                  <th key={roleKey} className="ui-table__align-center">
                    {getRoleMeta(roleKey).apiValue}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_GROUPS.map((group) => (
                <FragmentGroup key={group.group} group={group} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <span style={{ fontSize: "0.84rem", color: "var(--cs-text-secondary)" }}>
          Cần thay đổi vai trò cho người dùng? Thực hiện qua API gán vai trò tại màn hình Quản lý tài khoản.
        </span>
        <Link className="text-link" to="/admin/users">
          Mở Quản lý tài khoản <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}

function FragmentGroup({ group }) {
  return (
    <>
      <tr style={{ background: "var(--cs-ivory-100)" }}>
        <td colSpan={ALL_MATRIX_ROLES.length + 1} style={{ fontWeight: 750, fontSize: "0.78rem", color: "var(--cs-navy-900)", letterSpacing: "0.04em", textTransform: "uppercase" }}>
          {group.group}
        </td>
      </tr>
      {group.items.map((item) => (
        <tr key={item.key}>
          <td>
            <div style={{ display: "grid", gap: 2 }}>
              <strong style={{ fontSize: "0.84rem" }}>{item.label}</strong>
              <code style={{ fontSize: "0.73rem", color: "var(--cs-text-secondary)" }}>{item.key}</code>
            </div>
          </td>
          {ALL_MATRIX_ROLES.map((roleKey) => {
            const granted =
              roleKey === ROLES.GUEST
                ? ROLE_PERMISSIONS[ROLES.GUEST].includes(item.key)
                : hasPermission(roleKey, item.key);
            return (
              <td key={roleKey} className="ui-table__align-center">
                {granted ? (
                  <span className="matrix-cell-yes" aria-label="Có quyền">
                    <Check size={14} aria-hidden="true" />
                  </span>
                ) : (
                  <span className="matrix-cell-no" aria-label="Không có quyền">
                    <Minus size={14} aria-hidden="true" />
                  </span>
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

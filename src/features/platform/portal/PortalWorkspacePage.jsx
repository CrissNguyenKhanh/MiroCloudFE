import { Bell, Construction, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../../../contexts/AuthContext";
import { getRoleMeta } from "../../../shared/auth/rbac";
import { Badge, Button, Card, CardBody, CardHeader, PageHeader, RoleBadge } from "../../../shared/ui";

export default function PortalWorkspacePage({
  title,
  eyebrow,
  ownerName,
  description,
  plannedModules = [],
}) {
  const { user, role, permissions } = useAuth();
  const roleMeta = getRoleMeta(role);

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        meta={<RoleBadge role={role} showApiCode />}
      />

      <Card surface="ivory">
        <CardBody>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: 42,
                height: 42,
                borderRadius: 12,
                background: "var(--cs-gold-100)",
                color: "var(--cs-gold-600)",
                flexShrink: 0,
              }}
              aria-hidden="true"
            >
              <Construction size={20} />
            </span>
            <div className="portal-shell-card" style={{ gap: 8 }}>
              <strong style={{ fontSize: "1rem", color: "var(--cs-navy-950)" }}>
                Module nghiệp vụ đang sẵn sàng tích hợp
              </strong>
              <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--cs-text-secondary)", lineHeight: 1.55 }}>
                Tài khoản của bạn đã đăng nhập hợp lệ với vai trò{" "}
                <strong>{roleMeta?.label}</strong> ({roleMeta?.apiValue}). Cổng làm việc này thuộc phạm vi phát triển của{" "}
                <strong>{ownerName}</strong> — nền tảng Foundation, Layout, RBAC và Tài khoản cá nhân đã được kết nối sẵn sàng.
              </p>
              {plannedModules.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                  {plannedModules.map((mod) => (
                    <Badge key={mod} tone="neutral">
                      {mod} (chờ backend & UI nghiệp vụ)
                    </Badge>
                  ))}
                </div>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                <Button size="sm" variant="primary" to="/account" leftIcon={<UserRound size={15} />}>
                  Hồ sơ cá nhân
                </Button>
                <Button size="sm" variant="outline" to="/account/security" leftIcon={<KeyRound size={15} />}>
                  Đổi mật khẩu
                </Button>
                <Button size="sm" variant="outline" to="/notifications" leftIcon={<Bell size={15} />}>
                  Thông báo
                </Button>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          eyebrow="Active Session & Permissions"
          title={`Quyền hạn được cấp cho ${user?.fullName || user?.email}`}
          subtitle="Danh sách permission thực tế từ ma trận ROLE_PERMISSIONS của hệ thống."
          actions={<ShieldCheck size={18} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />}
        />
        <CardBody>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {permissions.map((perm) => (
              <Badge key={perm} tone="navy">
                <code>{perm}</code>
              </Badge>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
